import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AlertCircle, ArrowLeft, MessageCircle, Phone, Send, X } from 'lucide-react-native';
import { Button } from '../ui/Button';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  fetchCarpoolMessages,
  fetchRideMessages,
  openAuthenticatedWebSocket,
  sendCarpoolMessage,
  sendRideMessage,
} from '../../services/api';
import { RideChatMessage, RideCounterpart } from '../../types';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';

const isRideChatMessage = (value: unknown): value is RideChatMessage => {
  if (typeof value !== 'object' || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    typeof message.id === 'string' &&
    typeof message.sender_id === 'string' &&
    typeof message.message_text === 'string' &&
    typeof message.created_at === 'string'
  );
};

interface RideInteractionModalProps {
  visible: boolean;
  rideId: string;
  role: 'passenger' | 'driver';
  contextType?: 'ride' | 'carpool';
  counterpart: RideCounterpart | null | undefined;
  pickupAddress: string;
  dropoffAddress: string;
  onClose: () => void;
  onRequestCancel?: () => void;
}

export const RideInteractionModal: React.FC<RideInteractionModalProps> = ({
  visible,
  rideId,
  role,
  contextType = 'ride',
  counterpart,
  pickupAddress,
  dropoffAddress,
  onClose,
  onRequestCancel,
}) => {
  const { user } = useAuthStore();
  const [chatOpen, setChatOpen] = React.useState(false);
  const [messages, setMessages] = React.useState<RideChatMessage[]>([]);
  const [draft, setDraft] = React.useState('');
  const [chatError, setChatError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const messageList = React.useRef<FlatList<RideChatMessage>>(null);
  const liveMessageVersion = React.useRef(0);
  const liveMessages = React.useRef(
    new Map<string, { version: number; message: RideChatMessage }>()
  );

  const appendMessage = React.useCallback((message: RideChatMessage) => {
    liveMessageVersion.current += 1;
    liveMessages.current.set(message.id, {
      version: liveMessageVersion.current,
      message,
    });
    setMessages((current) =>
      current.some((item) => item.id === message.id)
        ? current
        : [...current, message].sort(
            (left, right) => Date.parse(left.created_at) - Date.parse(right.created_at)
          )
    );
  }, []);

  React.useEffect(() => {
    if (!visible || !chatOpen) return undefined;
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let retryCount = 0;
    let socket: WebSocket | null = null;
    let reconnecting = false;
    let latestMessageRequest = 0;

    const loadMessages = async () => {
      const requestId = ++latestMessageRequest;
      const requestVersion = liveMessageVersion.current;
      try {
        const latest =
          contextType === 'carpool'
            ? await fetchCarpoolMessages(rideId)
            : await fetchRideMessages(rideId);
        if (active && requestId === latestMessageRequest) {
          const merged = new Map(latest.map((message) => [message.id, message]));
          for (const [id, update] of liveMessages.current) {
            if (update.version > requestVersion) merged.set(id, update.message);
          }
          setMessages(
            Array.from(merged.values()).sort(
              (left, right) => Date.parse(left.created_at) - Date.parse(right.created_at)
            )
          );
          setChatError(null);
        }
      } catch (error: unknown) {
        if (active && requestId === latestMessageRequest) {
          setChatError(error instanceof Error ? error.message : 'Unable to load ride messages.');
        }
      }
    };

    const scheduleReconnect = () => {
      const delay = Math.min(1000 * 2 ** retryCount, 15000);
      retryCount += 1;
      reconnectTimer = setTimeout(connect, delay);
    };

    const connect = () => {
      if (!active) return;
      try {
        const chatPath =
          contextType === 'carpool'
            ? `/ws/carpools/bookings/${encodeURIComponent(rideId)}`
            : `/ws/rides/${encodeURIComponent(rideId)}`;
        socket = openAuthenticatedWebSocket(chatPath);
      } catch (error: unknown) {
        reconnecting = true;
        setChatError(error instanceof Error ? error.message : 'Unable to connect to ride chat.');
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        retryCount = 0;
        setChatError(null);
        if (reconnecting) {
          reconnecting = false;
          void loadMessages();
        }
      };
      socket.onmessage = (event) => {
        let message: { type?: unknown; message?: unknown };
        try {
          message = JSON.parse(String(event.data)) as { type?: unknown; message?: unknown };
        } catch {
          setChatError('Received an invalid chat update.');
          return;
        }
        if (message.type === 'new_message' && isRideChatMessage(message.message)) {
          appendMessage(message.message);
        } else if (message.type === 'new_message') {
          void loadMessages();
        }
      };
      socket.onclose = () => {
        if (active) {
          reconnecting = true;
          setChatError('Connection lost. Reconnecting to ride chat...');
          scheduleReconnect();
        }
      };
    };

    void loadMessages();
    connect();
    return () => {
      active = false;
      clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [appendMessage, chatOpen, contextType, rideId, visible]);

  React.useEffect(() => {
    if (messages.length) {
      messageList.current?.scrollToEnd({ animated: true });
    }
  }, [messages]);

  const sendMessage = async (text = draft) => {
    const messageText = text.trim();
    if (!messageText || sending) return;
    setSending(true);
    setChatError(null);
    try {
      const sent =
        contextType === 'carpool'
          ? await sendCarpoolMessage(rideId, messageText)
          : await sendRideMessage(rideId, messageText);
      appendMessage(sent);
      setDraft('');
    } catch (error: unknown) {
      setChatError(error instanceof Error ? error.message : 'Unable to send this message.');
    } finally {
      setSending(false);
    }
  };

  const callCounterpart = async () => {
    if (!counterpart?.phone) return;
    setActionError(null);
    try {
      await Linking.openURL(`tel:${counterpart.phone}`);
    } catch {
      setActionError('Calling is not available on this device.');
    }
  };

  const openChat = () => {
    setActionError(null);
    setChatError(null);
    setChatOpen(true);
  };

  const closeModal = () => {
    setChatOpen(false);
    onClose();
  };

  const initials = counterpart?.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || '?';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={closeModal}
    >
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardWrap}
        >
          <View style={styles.sheet}>
            <View style={styles.header}>
              {chatOpen ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Back to ride details"
                  onPress={() => setChatOpen(false)}
                  style={styles.headerButton}
                >
                  <ArrowLeft size={20} color={COLORS.slate[700]} />
                </TouchableOpacity>
              ) : (
                <View style={styles.headerSpacer} />
              )}
              <Text style={styles.headerTitle}>
                {chatOpen
                  ? counterpart?.name || 'Ride chat'
                  : contextType === 'carpool'
                    ? 'Intercity booking'
                    : 'Ride confirmed'}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close ride details"
                onPress={closeModal}
                style={styles.headerButton}
              >
                <X size={20} color={COLORS.slate[700]} />
              </TouchableOpacity>
            </View>

            {chatOpen ? (
              <>
                <View style={styles.chatRoute}>
                  <Text style={styles.chatRouteLabel}>PICKUP</Text>
                  <Text style={styles.chatRouteText} numberOfLines={1}>{pickupAddress}</Text>
                </View>
                <FlatList
                  ref={messageList}
                  data={messages}
                  keyExtractor={(message) => message.id}
                  contentContainerStyle={styles.messageList}
                  style={styles.messageScroller}
                  ListEmptyComponent={
                    <Text style={styles.emptyChat}>No messages yet. Send your pickup details.</Text>
                  }
                  renderItem={({ item }) => {
                    const isOwnMessage = item.sender_id === user?.id;
                    return (
                      <View
                        style={[
                          styles.messageRow,
                          isOwnMessage ? styles.ownMessageRow : styles.otherMessageRow,
                        ]}
                      >
                        <Text
                          style={[
                            styles.messageBubble,
                            isOwnMessage ? styles.ownMessage : styles.otherMessage,
                          ]}
                        >
                          {item.message_text}
                        </Text>
                      </View>
                    );
                  }}
                />
                {chatError ? <Text style={styles.errorText}>{chatError}</Text> : null}
                <View style={styles.chatActions}>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={sending || !pickupAddress}
                    onPress={() => sendMessage(`I'm waiting at ${pickupAddress}.`)}
                  >
                    Share pickup point
                  </Button>
                  <View style={styles.composer}>
                    <TextInput
                      value={draft}
                      onChangeText={setDraft}
                      placeholder="Message"
                      placeholderTextColor={COLORS.slate[400]}
                      editable={!sending}
                      maxLength={1000}
                      multiline
                      style={styles.composerInput}
                    />
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Send message"
                      disabled={sending || !draft.trim()}
                      onPress={() => sendMessage()}
                      style={[styles.sendButton, (!draft.trim() || sending) && styles.disabled]}
                    >
                      {sending ? (
                        <ActivityIndicator size="small" color={COLORS.white} />
                      ) : (
                        <Send size={17} color={COLORS.white} />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </>
            ) : (
              <ScrollView
                style={styles.confirmationScroller}
                contentContainerStyle={styles.confirmationContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.confirmedBanner}>
                  <Text style={styles.confirmedText}>
                    {contextType === 'carpool'
                      ? role === 'passenger'
                        ? 'Your intercity seats are confirmed'
                        : 'Passenger seats are confirmed'
                      : role === 'passenger'
                        ? 'A driver accepted your ride'
                        : 'You accepted this passenger ride'}
                  </Text>
                </View>
                <View style={styles.profile}>
                  {counterpart?.avatar_url ? (
                    <Image source={{ uri: counterpart.avatar_url }} style={styles.avatar} />
                  ) : (
                    <View style={styles.avatarFallback}>
                      <Text style={styles.avatarInitials}>{initials}</Text>
                    </View>
                  )}
                  <Text style={styles.name}>{counterpart?.name || 'Ride participant'}</Text>
                  <Text style={styles.rating}>
                    ★ {counterpart?.rating.toFixed(1) ?? '5.0'} · {counterpart?.total_trips ?? 0}{' '}
                    rides
                  </Text>
                  {counterpart?.phone ? (
                    <Text style={styles.phone}>{counterpart.phone}</Text>
                  ) : (
                    <Text style={styles.phone}>Phone number unavailable</Text>
                  )}
                  {counterpart?.vehicle_model ? (
                    <Text style={styles.vehicle}>
                      {counterpart.vehicle_model}
                      {counterpart.vehicle_plate ? ` · ${counterpart.vehicle_plate}` : ''}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.route}>
                  <Text style={styles.routeLabel}>PICKUP</Text>
                  <Text style={styles.routeText}>{pickupAddress}</Text>
                  <Text style={[styles.routeLabel, styles.dropoffLabel]}>DROP-OFF</Text>
                  <Text style={styles.routeText}>{dropoffAddress}</Text>
                </View>
                {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}
                <View style={styles.contactActions}>
                  <Button
                    variant="secondary"
                    size="md"
                    disabled={!counterpart?.phone}
                    onPress={callCounterpart}
                    leftIcon={
                      <View style={styles.actionIcon}>
                        <Phone size={18} color={COLORS.brand.navy} />
                      </View>
                    }
                    style={styles.actionButton}
                    textStyle={styles.actionButtonText}
                  >
                    Call
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    onPress={openChat}
                    leftIcon={
                      <View style={styles.actionIcon}>
                        <MessageCircle size={18} color={COLORS.white} />
                      </View>
                    }
                    style={styles.actionButton}
                    textStyle={styles.actionButtonText}
                  >
                    Message
                  </Button>
                </View>
                {role === 'passenger' && onRequestCancel ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    fullWidth
                    leftIcon={<AlertCircle size={16} color={COLORS.white} />}
                    style={styles.cancelRideButton}
                    onPress={onRequestCancel}
                  >
                    Cancel ride
                  </Button>
                ) : null}
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(2, 6, 23, 0.62)',
  },
  keyboardWrap: { width: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '96%',
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 18,
    paddingBottom: 32,
    ...SHADOWS.premium,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 36,
    marginBottom: 12,
  },
  headerButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 36 },
  headerTitle: { color: COLORS.slate[900], fontSize: 17, fontWeight: '800' },
  confirmedBanner: {
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.semantic.emerald50,
    padding: 11,
    alignItems: 'center',
    marginBottom: 14,
  },
  confirmedText: { color: COLORS.brand.greenDark, fontSize: 13, fontWeight: '800' },
  profile: { alignItems: 'center', gap: 5, paddingVertical: 6 },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.slate[100] },
  avatarFallback: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: { color: COLORS.white, fontSize: 23, fontWeight: '800' },
  name: { color: COLORS.slate[900], fontSize: 19, fontWeight: '800', marginTop: 4 },
  rating: { color: COLORS.slate[600], fontSize: 12, fontWeight: '700' },
  phone: { color: COLORS.slate[700], fontSize: 14, fontWeight: '700', marginTop: 2 },
  vehicle: { color: COLORS.slate[500], fontSize: 12, fontWeight: '600', textAlign: 'center' },
  route: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.slate[200],
    marginTop: 14,
    paddingVertical: 12,
  },
  routeLabel: { color: COLORS.brand.greenDark, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  dropoffLabel: { color: COLORS.brand.yellowDark, marginTop: 9 },
  routeText: { color: COLORS.slate[800], fontSize: 13, fontWeight: '600', marginTop: 3 },
  confirmationScroller: { flexShrink: 1 },
  confirmationContent: { paddingBottom: 4 },
  contactActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  actionButton: { flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 8 },
  actionIcon: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  actionButtonText: { flexShrink: 1, textAlign: 'center' },
  cancelRideButton: { marginTop: 12 },
  errorText: { color: COLORS.semantic.destructiveDark, fontSize: 12, marginTop: 8 },
  chatRoute: { paddingVertical: 8, borderBottomWidth: 1, borderColor: COLORS.slate[200] },
  chatRouteLabel: { color: COLORS.brand.greenDark, fontSize: 9, fontWeight: '800' },
  chatRouteText: { color: COLORS.slate[700], fontSize: 12, marginTop: 3 },
  messageScroller: { maxHeight: 320, minHeight: 160 },
  messageList: { gap: 8, paddingVertical: 12, flexGrow: 1, justifyContent: 'flex-end' },
  emptyChat: { color: COLORS.slate[500], fontSize: 12, textAlign: 'center', marginVertical: 24 },
  messageRow: { width: '100%', flexDirection: 'row' },
  ownMessageRow: { justifyContent: 'flex-end' },
  otherMessageRow: { justifyContent: 'flex-start' },
  messageBubble: {
    maxWidth: '82%',
    overflow: 'hidden',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  ownMessage: { backgroundColor: COLORS.brand.navy, color: COLORS.white, borderBottomRightRadius: 4 },
  otherMessage: { backgroundColor: COLORS.slate[100], color: COLORS.slate[900], borderBottomLeftRadius: 4 },
  chatActions: { gap: 9 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADIUS.lg,
    padding: 6,
    gap: 8,
  },
  composerInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 90,
    paddingHorizontal: 8,
    paddingVertical: 8,
    color: COLORS.slate[900],
    fontSize: 14,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.5 },
});
