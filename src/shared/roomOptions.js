export const AVATAR_COUNT = 30;
export const ACCESSORIES = ['Nessuno', 'Stella', 'Fulmine', 'Ciak', 'Cuore', 'Corona', 'Nota', 'Luna'];
export const PINS = ['', '⭐', '⚡', '🎬', '❤️', '👑', '🎵', '🌙'];
export const validAvatar = id => Number.isInteger(id) && id >= 0 && id < AVATAR_COUNT;
export const validPin = id => Number.isInteger(id) && id >= 0 && id < ACCESSORIES.length;

export function availableAvatar(players, preferred, bot = false) {
  const taken = new Set(players.map(p => p.avatarId));
  if (validAvatar(preferred) && !taken.has(preferred)) return preferred;
  for (let i = 0; i < AVATAR_COUNT; i++) {
    const id = bot ? AVATAR_COUNT - i - 1 : i;
    if (!taken.has(id)) return id;
  }
  throw new Error('Nessun avatar disponibile');
}

export function inviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), n => alphabet[n % 32]).join('');
}
export const validCode = code => /^(?:[A-Z0-9]{4}|[A-Z2-9]{12})$/.test(code);
export const isPrivate = code => code?.length === 12;

// The array stays in join order even when the tournament shuffles seats.
export const successors = (players, host) =>
  players.filter(p => !p.isBot && p.connected !== false && p.sessionId !== host);
