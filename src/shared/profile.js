import { validAvatar, validPin } from './roomOptions.js';

const LOOK = 'editparty.look.v1';
export function loadLook() {
  try {
    const { avatarId, pin } = JSON.parse(localStorage.getItem(LOOK)) || {};
    if (validAvatar(avatarId) && validPin(pin)) return { avatarId, pin };
  } catch { /* Optional local preferences */ }
  return {};
}
export function saveLook({ avatarId, pin }) {
  try { localStorage.setItem(LOOK, JSON.stringify({ avatarId, pin })); } catch { /* private browsing */ }
}

export function monday(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return d.getTime();
}

export const milestones = [
  ['games', 1, 'Primo ciak'], ['wins', 1, 'Miglior regia'],
  ['answers', 25, '25 tagli riusciti'], ['wow', 5, 'Maestro 8K'],
  ['best', 2500, 'Montaggio da Oscar'], ['wins', 10, 'Dieci vittorie'],
];

const key = practice => 'editparty.stats.v1.' + (practice ? 'practice' : 'online');
export function readStats(practice, now = Date.now()) {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key(practice))); } catch { /* first visit */ }
  const valid = Array.isArray(saved?.recent) && Array.isArray(saved?.ranking) &&
    ['games', 'wins', 'answers', 'wow', 'points', 'best'].every(k => Number.isFinite(saved[k]));
  const stats = valid ? saved : { games: 0, wins: 0, answers: 0, wow: 0, points: 0, best: 0, recent: [] };
  if (stats.week !== monday(now)) {
    stats.week = monday(now);
    stats.ranking = [];
  }
  return stats;
}

// A Firestore listener can deliver the same podium more than once.
export function recordResult(room, now = Date.now()) {
  if (!room?.matchId || !room.podium || room.phase !== 'podium') return;
  const { practice, podium, matchId, meId } = room;
  const mine = podium.leaderboard.find(p => p.id === meId);
  if (!mine) return;
  const s = readStats(practice, now);
  if (s.recent.includes(matchId)) return s;
  s.recent = [matchId, ...s.recent.slice(0, 499)];
  s.games++;
  s.wins += Number(mine.isChampion);
  s.answers += mine.acceptedCount;
  s.wow += mine.wowCount;
  s.points += mine.score;
  s.best = Math.max(s.best, mine.score);
  if (monday(podium.finishedAt || now) === s.week) {
    for (const p of podium.leaderboard) {
      if (!room.players.some(player => player.id === p.id && !player.isBot)) continue;
      const name = p.id === meId ? 'Tu' : p.name;
      const id = p.id === meId ? 'me' : 'guest:' + name.toLowerCase();
      let row = s.ranking.find(r => r.id === id);
      if (!row) {
        row = { id, name, points: 0, wins: 0, games: 0 };
        s.ranking.push(row);
      }
      row.points += p.score;
      row.wins += Number(p.isChampion);
      row.games++;
    }
    s.ranking.sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name));
  }
  try { localStorage.setItem(key(practice), JSON.stringify(s)); } catch { s.unsaved = true; }
  return s;
}
