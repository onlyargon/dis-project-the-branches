export const contactTimeoutMs = 6000;

export function recentlyConnected(lastContact, now = Date.now()) {
  return lastContact != null && now - new Date(lastContact).getTime() <= contactTimeoutMs;
}
