// Question packs for Party Pack.
// The host turns packs on in the lobby; each player picks the packs they like in their profile.
// Every question is ranked 1 (very easy) – 5 (very hard). Each game has a difficulty
// (easy / medium / hard / ramp) and questions are drawn so that:
//   • players take turns "owning" a question slot, so everyone gets questions from their own picks;
//   • within a player's picks, packs more of the room picked come up more (the majority wins ties);
//   • questions nobody in the room has seen come first, then the ones seen longest ago.

const S = require('./state');

const GROUPS = [
  { id: 'everyone', label: 'For everyone' },
  { id: 'culture', label: 'Culture Mix' },
  { id: 'bolly', label: 'Bollywood' },
  { id: 'styles', label: 'Fun formats' },
  { id: 'indian', label: 'Indian' },
  { id: 'regional', label: 'Indian regions' },
  { id: 'canada', label: 'Canadian' },
  { id: 'newcomer', label: 'New to Canada' },
];
const FILES = ['general', 'afterhours', 'culture', 'fandom', 'bollywood', 'styles', 'indian', 'regional', 'canada', 'newcomer'];
const PACKS = FILES.flatMap((f) => require(`./packs/${f}`));
const BY_ID = Object.fromEntries(PACKS.map((p) => [p.id, p]));
const PACK_LIST = PACKS.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, group: p.group, count: p.questions.length + p.movies.length }));
const ALL_IDS = PACKS.map((p) => p.id);

const DIFFICULTIES = {
  easy: { label: 'Easy', lo: 1, hi: 2 },
  medium: { label: 'Medium', lo: 2, hi: 4 },
  hard: { label: 'Hard', lo: 4, hi: 5 },
  ramp: { label: 'Easy → hard', lo: 1, hi: 5 },
};

const AGE_BANDS = ['Under 13', '13–19', '20–29', '30–44', '45–59', '60+'];

// Slot targets, rising through the difficulty window.
const targets = (n, diff) => {
  const { lo, hi } = DIFFICULTIES[diff] || DIFFICULTIES.ramp;
  return Array.from({ length: n }, (_, i) => (n === 1 ? (lo + hi) / 2 : lo + ((hi - lo) * i) / (n - 1)));
};

function weighted(list, w, rand) {
  const total = list.reduce((a, x) => a + w(x), 0);
  let r = rand() * total;
  for (const x of list) { r -= w(x); if (r <= 0) return x; }
  return list[list.length - 1];
}

// Who gets a say, and how many players picked each pack.
function voices(players, enabled) {
  const on = new Set(enabled);
  const votes = {};
  const people = players.map((p) => {
    const picks = ((p.profile && p.profile.interests) || []).filter((id) => on.has(id));
    picks.forEach((id) => { votes[id] = (votes[id] || 0) + 1; });
    return picks;
  });
  return { people, votes };
}

// Lower is better: unseen first, then seen by fewer players, then longest ago; then closest to the target difficulty.
function score(item, target, hist, rand) {
  const h = hist[item.id];
  const seen = h ? h[0] : 0;
  const age = h ? Math.min(1, (Date.now() - h[1]) / (180 * 24 * 3600e3)) : 1;
  return seen * 10 + (h ? 3 - 3 * age : 0) + Math.abs(item.d - target) * 1.5 + rand() * 0.8;
}

function choosePack(person, avail, votes, rand) {
  const mine = person.filter((id) => avail.includes(id));
  const popular = avail.filter((id) => votes[id]);
  // Your own picks first; no picks (or none left) → follow the room's majority; nobody picked → anything on.
  const from = mine.length ? mine : popular.length ? popular : avail;
  return weighted(from, (id) => 1 + (votes[id] || 0) * 2, rand);
}

// A pass is an abstention. A specialist pack needs a real majority, never a bot vote.
function consensus(players, enabled) {
  const allowed = [...new Set(enabled.filter(id => Object.hasOwn(BY_ID,id)))];
  const ballots = players.filter(p=>!p.bot).map(p=>new Set((p.profile?.interests || []).filter(id=>allowed.includes(id)))).filter(b=>b.size);
  const packs = ballots.length ? allowed.filter(id=>ballots.filter(b=>b.has(id)).length > ballots.length/2) : allowed;
  return {packs, voters:ballots.length};
}

// A repeated clue with a different question ID still feels like a repeat.
const fingerprint = x => (x.clue || x.q).toLowerCase().replace(/[^\p{L}\p{N}\p{So}]+/gu,' ').trim()+'|'+x.right.toLowerCase();
const byQuestion = new Map(PACKS.flatMap(p=>[...p.movies,...p.questions].map(q=>[q.id,fingerprint(q)])));
function draw(kind, n, { players, enabled, difficulty, hist, rand, used, rotate }) {
  const key = kind === 'movie' ? 'movies' : 'questions';
  const {people,votes} = voices(players, enabled);
  const order = S.shuffle(people.map((_,i)=>i));
  const out = [], cycle = new Set();
  const pools = new Map(enabled.map(id=>[id,BY_ID[id][key].filter(q=>!used.has(fingerprint(q)))]));
  for (const target of targets(n,difficulty)) {
    const avail = enabled.filter(id=>pools.get(id).some(x=>!used.has(fingerprint(x))));
    if (!avail.length) break;
    const fresh = avail.filter(id=>!cycle.has(id));
    if (!fresh.length) cycle.clear();
    const person = order.length ? people[order[out.length%order.length]] : [];
    const id = choosePack(person,rotate && fresh.length ? fresh : avail,votes,rand);
    const best = pools.get(id).filter(x=>!used.has(fingerprint(x))).map(x=>[x,score(x,target,hist,rand)]).sort((a,b)=>a[1]-b[1])[0][0];
    cycle.add(id);
    used.add(fingerprint(best));
    out.push(best);
  }
  return out.sort((a,b)=>a.d-b.d);
}

// Turn a stored question into what the game engines expect, options shuffled.
function render(x, time = 20) {
  const options = S.shuffle([x.right, ...x.wrong]);
  const out = { qid: x.id, pack: x.pack, d: x.d, q: x.q, options, answer: options.indexOf(x.right), time };
  if (x.clue) out.clue = x.clue;
  return out;
}

// Builds one game's content. opts: { enabled, difficulty, hist, rand, sizes }.
function buildContent(type, players, opts = {}) {
  const rand = opts.rand || Math.random;
  const enabled = [...new Set((opts.enabled ?? PACK_LIST.filter(p=>p.group==='everyone').map(p=>p.id)).filter(id=>Object.hasOwn(BY_ID,id)))];
  const used = new Set(Object.keys(opts.hist || {}).map(id=>byQuestion.get(id)).filter(Boolean));
  const ctx = { players, enabled, difficulty: opts.difficulty || 'ramp', hist: opts.hist || {}, rand, used, rotate: opts.rotate };
  const sizes = opts.sizes || {};
  if (type === 'movie') return { questions: draw('movie', sizes.movie || 6, ctx).map((x) => render(x)) };
  if (type === 'quiz') return { questions: draw('q', sizes.quiz || 10, ctx).map((x) => render(x)) };
  if (type === 'kbc') {
    const ladder = [100, 150, 200, 250, 300, 400, 500, 600, 800, 1000];
    return { ladder: draw('q', sizes.kbc || 10, ctx).map((x, i) => ({ points: ladder[Math.min(i, ladder.length - 1)], questions: [render(x)] })) };
  }
  if (type === 'jeopardy') {
    // Category Clash: each category is a pack. Players take turns choosing which pack becomes a category.
    const per = sizes.clues || 3;
    const avail = enabled.filter(id=>BY_ID[id].questions.filter(x=>!used.has(fingerprint(x))).length>=per);
    const { people, votes } = voices(players, avail);
    const order = S.shuffle(people.map((_, i) => i));
    const cats = [];
    for (let i = 0; cats.length < Math.min(sizes.cats || 4, avail.length) && i < 50; i++) {
      const left = avail.filter((id) => !cats.includes(id));
      const person = order.length ? people[order[i % order.length]] : [];
      cats.push(choosePack(person, left, votes, rand));
    }
    return {
      categories: cats.map((id) => {
        const pk = BY_ID[id];
        const clues = draw('q',per,{...ctx,enabled:[id]});
        return { name: `${pk.emoji} ${pk.name}`, clues: clues.map((x, n) => ({ ...render(x), value: (n + 1) * 100 })) };
      }).filter(c=>c.clues.length===per),
    };
  }
  return null;
}

// Every stock question id in a built game (for the seen-history).
function questionIds(content) {
  if (!content) return [];
  const all = [...(content.questions || []), ...(content.ladder || []).flatMap((r) => r.questions || []), ...(content.categories || []).flatMap((c) => c.clues || [])];
  return all.map((x) => x.qid).filter(Boolean);
}

module.exports = { consensus, GROUPS, PACKS, PACK_LIST, ALL_IDS, DIFFICULTIES, AGE_BANDS, buildContent, questionIds, BY_ID };
