// Pack format. Each line: "difficulty | question | right answer | wrong | wrong | wrong".
// Movie lines (Guess the Movie): "difficulty | emoji clue | right title | wrong | wrong | wrong".
// Difficulty: 1 very easy · 2 easy · 3 medium · 4 hard · 5 very hard.
const crypto = require('crypto');
// The id hashes the question and its answer, so formats that reuse a prompt (“Which came out first?”) stay unique.
const qid = (packId, text, right) => packId + ':' + crypto.createHash('sha1').update(text + '|' + right).digest('hex').slice(0, 8);

function parse(packId, block, kind) {
  return String(block || '').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => {
    const parts = l.split('|').map((x) => x.trim());
    const d = Number(parts[0]);
    if (!(d >= 1 && d <= 5) || parts.length !== 6) throw new Error(`Bad line in pack ${packId}: ${l}`);
    const [, text, right, ...wrong] = parts;
    if (new Set([right, ...wrong].map((x) => x.toLowerCase())).size !== 4) throw new Error(`Duplicate option in pack ${packId}: ${l}`);
    return kind === 'movie'
      ? { id: qid(packId, 'movie:' + text, right), pack: packId, kind, d, q: 'Guess the movie!', clue: text, right, wrong }
      : { id: qid(packId, text, right), pack: packId, kind, d, q: text, right, wrong };
  });
}

function pack(meta, questions, movies) {
  const p = { ...meta, questions: parse(meta.id, questions, 'q'), movies: parse(meta.id, movies, 'movie') };
  const ids = new Set();
  for (const x of [...p.questions, ...p.movies]) { if (ids.has(x.id)) throw new Error(`Duplicate question in ${meta.id}: ${x.q} ${x.clue || ''}`); ids.add(x.id); }
  return p;
}

// Each row supplies a clue and its answer. Distractors come from the same category.
// The row order is fixed so question IDs and the exported deck are reproducible.
function deck(id,name,emoji,lead,rows,group='everyone') {
  const entries = rows.trim().split('\n').map(row=>row.split('~'));
  const lines = entries.map(([clue,answer],i)=>{
    const wrong = [3,7,13].map(offset=>entries[(i+offset)%entries.length][1]);
    const difficulty = 1+Math.floor(5*i/entries.length);
    return [difficulty,lead+clue,answer,...wrong].join('|');
  });
  return pack({id,name,emoji,group},lines.join('\n'));
}
module.exports = { pack, deck };
