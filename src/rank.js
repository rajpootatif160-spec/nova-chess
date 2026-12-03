// Local rankings (Elo-style). `remote` is an optional adapter for a global backend.
const KEY = 'novachess.profiles.v1';
export const AI_RATING = { Easy: 700, Medium: 1100, Hard: 1600, Master: 2200 };
const blank = (name) => ({ name, rating: 1200, peak: 1200, games: 0, wins: 0, losses: 0, draws: 0, history: [] });
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.profiles && d.current) return d; } catch { }
  const n = 'Player' + Math.floor(100 + Math.random() * 900); const d = { current: n, profiles: { [n]: blank(n) } }; save(d); return d;
}
const save = (d) => localStorage.setItem(KEY, JSON.stringify(d));
export const getProfile = () => { const d = load(); return d.profiles[d.current]; };
export function switchProfile(name) {
  name = (name || '').trim().slice(0, 20); if (!name) return getProfile();
  const d = load(); if (!d.profiles[name]) d.profiles[name] = blank(name); d.current = name; save(d); return d.profiles[name];
}
export const expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
export function record({ vs, oppRating, score, mode }) {
  const d = load(), p = d.profiles[d.current], before = p.rating;
  const k = p.games < 20 ? 40 : 24, delta = Math.round(k * (score - expected(before, oppRating)));
  p.rating = Math.max(100, before + delta); p.peak = Math.max(p.peak, p.rating); p.games++;
  if (score === 1) p.wins++; else if (score === 0) p.losses++; else p.draws++;
  p.history.unshift({ vs, mode, score, delta, rating: p.rating, at: Date.now() }); p.history = p.history.slice(0, 50);
  save(d); remote?.submit?.(p); return { before, after: p.rating, delta: p.rating - before };
}
export const leaderboard = () => Object.values(load().profiles).sort((a, b) => b.rating - a.rating);
// ---- optional global backend (Supabase REST). Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY at build time.
// Table: players(name text primary key, rating int, games int, wins int, losses int, draws int, updated_at timestamptz default now())
const U = import.meta.env?.VITE_SUPABASE_URL, K = import.meta.env?.VITE_SUPABASE_ANON_KEY;
export const remote = U && K ? {
  async submit(p) {
    try { await fetch(`${U}/rest/v1/players?on_conflict=name`, { method: 'POST', headers: { apikey: K, Authorization: `Bearer ${K}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ name: p.name, rating: p.rating, games: p.games, wins: p.wins, losses: p.losses, draws: p.draws }) }); } catch { }
  },
  async top(n = 20) { const r = await fetch(`${U}/rest/v1/players?select=*&order=rating.desc&limit=${n}`, { headers: { apikey: K, Authorization: `Bearer ${K}` } }); return r.json(); },
} : null;
