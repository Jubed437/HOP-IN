import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { config } from 'dotenv';
import { createRealtime, rawSql } from '@neon/realtime/server';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
config({ path: resolve(projectRoot, '.env.local') });

const requiredVariables = ['DATABASE_URL', 'NEON_REALTIME_URL', 'NEON_REALTIME_SECRET'];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);
if (missingVariables.length) {
  throw new Error(`Missing Neon configuration: ${missingVariables.join(', ')}`);
}

const realtime = createRealtime({
  url: process.env.NEON_REALTIME_URL,
  secret: process.env.NEON_REALTIME_SECRET,
  db: new URL(process.env.DATABASE_URL).pathname.slice(1),
});

let subscription;
try {
  const query = rawSql(
    'SELECT id, available_seats FROM carpool_rides WHERE status = $1',
    ['published'],
  );
  subscription = await realtime.subscribe(query);
  const snapshot = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Realtime subscription timed out')), 20000);
    subscription.onChange((value) => {
      if (value.status === 'live') {
        clearTimeout(timeout);
        resolve(value);
      } else if (value.status === 'error') {
        clearTimeout(timeout);
        reject(value.error);
      }
    });
    subscription.onStateChange((state) => {
      if (state.status === 'error') {
        clearTimeout(timeout);
        reject(state.error);
      }
    });
  });
  console.log(`Neon Realtime subscription: live (${snapshot.data?.length ?? 0} rows)`);
} finally {
  subscription?.unsubscribe();
  await realtime.close();
}
