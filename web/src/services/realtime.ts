import { createRealtimeClient } from '@neon/realtime/client';
import { fetchCarpoolLiveQuery } from './api';

const realtimeUrl = import.meta.env.VITE_NEON_REALTIME_URL;
let client: ReturnType<typeof createRealtimeClient> | undefined;

const getClient = () => {
  if (!realtimeUrl) {
    throw new Error('VITE_NEON_REALTIME_URL is not configured');
  }
  client ??= createRealtimeClient({ url: realtimeUrl });
  return client;
};

export const subscribeToCarpoolSearch = async (
  params: { from_city?: string; to_city?: string },
  onChange: () => void,
  onError: (error: Error) => void,
): Promise<() => void> => {
  const sealedQuery = await fetchCarpoolLiveQuery(params);
  const subscription = getClient().subscribe(sealedQuery);
  const unsubscribeListener = subscription.onChange((snapshot) => {
    if (snapshot.status === 'error') {
      onError(snapshot.error);
    } else if (snapshot.status === 'live') {
      onChange();
    }
  });

  return () => {
    unsubscribeListener();
    subscription.unsubscribe();
  };
};
