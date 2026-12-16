import { recentlyConnected } from './freshness.js';

export function pendingEvents(db) {
  return db.prepare('SELECT count(*) AS pending FROM outbox WHERE sent_at IS NULL').get().pending;
}

export function syncHealth(db) {
  const health = db.prepare('SELECT * FROM sync_health WHERE singleton = 1').get();
  return {
    connected: !health.last_error && recentlyConnected(health.last_contact_at),
    lastContactAt: health.last_contact_at,
    lastSyncAt: health.last_successful_sync_at,
    pending: pendingEvents(db),
  };
}
