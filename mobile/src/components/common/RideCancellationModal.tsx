import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { Button } from '../ui/Button';
import { cancelRideApi } from '../../services/api';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';

const CANCELLATION_REASONS = [
  'Plans changed',
  'Driver is taking too long',
  'Pickup or destination is incorrect',
  'Booked by mistake',
  'Other',
];

interface RideCancellationModalProps {
  visible: boolean;
  rideId: string;
  onClose: () => void;
  onCancelled: () => void;
}

export const RideCancellationModal: React.FC<RideCancellationModalProps> = ({
  visible,
  rideId,
  onClose,
  onCancelled,
}) => {
  const [selectedReason, setSelectedReason] = React.useState<string | null>(null);
  const [cancelling, setCancelling] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (visible) {
      setSelectedReason(null);
      setError(null);
    }
  }, [visible, rideId]);

  const confirmCancellation = async () => {
    if (!selectedReason || cancelling) return;
    setCancelling(true);
    setError(null);
    try {
      await cancelRideApi(rideId, selectedReason);
      onCancelled();
    } catch (cancelError: unknown) {
      setError(
        cancelError instanceof Error ? cancelError.message : 'Unable to cancel this ride.'
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerSpacer} />
            <Text style={styles.title}>Cancel ride?</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Close cancellation reasons"
              onPress={onClose}
              disabled={cancelling}
              style={styles.closeButton}
            >
              <X size={20} color={COLORS.slate[700]} />
            </TouchableOpacity>
          </View>
          <Text style={styles.subtitle}>Please choose a reason for cancelling.</Text>
          <View style={styles.reasonList}>
            {CANCELLATION_REASONS.map((reason) => {
              const selected = selectedReason === reason;
              return (
                <TouchableOpacity
                  key={reason}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  disabled={cancelling}
                  onPress={() => setSelectedReason(reason)}
                  style={[styles.reason, selected && styles.reasonSelected]}
                >
                  <View style={[styles.radio, selected && styles.radioSelected]}>
                    {selected ? <View style={styles.radioDot} /> : null}
                  </View>
                  <Text style={[styles.reasonText, selected && styles.reasonTextSelected]}>
                    {reason}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button
            variant="destructive"
            size="md"
            fullWidth
            loading={cancelling}
            disabled={!selectedReason}
            onPress={() => void confirmCancellation()}
          >
            Cancel ride
          </Button>
          <Button
            variant="ghost"
            size="md"
            fullWidth
            disabled={cancelling}
            onPress={onClose}
          >
            Keep ride
          </Button>
        </View>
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
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: COLORS.white,
    padding: 20,
    paddingBottom: 28,
    gap: 12,
    ...SHADOWS.premium,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSpacer: { width: 36 },
  closeButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { color: COLORS.slate[900], fontSize: 18, fontWeight: '800' },
  subtitle: { color: COLORS.slate[600], fontSize: 13, textAlign: 'center' },
  reasonList: { gap: 8, marginVertical: 4 },
  reason: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  reasonSelected: {
    borderColor: COLORS.brand.navy,
    backgroundColor: COLORS.slate[50],
  },
  radio: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.slate[400],
  },
  radioSelected: { borderColor: COLORS.brand.navy },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.brand.navy },
  reasonText: { flex: 1, color: COLORS.slate[700], fontSize: 14, fontWeight: '600' },
  reasonTextSelected: { color: COLORS.brand.navy, fontWeight: '800' },
  error: { color: COLORS.semantic.destructiveDark, fontSize: 12 },
});
