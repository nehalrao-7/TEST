const S = require('./state');
const M = require('./minis');

const presets = {
  crown: ['m2','spotlight','g4','deal','rush'],
  show: ['m2','spotlight','m1','g4','m3','rush'],
  social: ['m2','pitch','spotlight','m3','rush'],
  family: ['m1','m2','m4','warp','rush'],
  culture: ['m2','g4','warp','rush'],
  gta: ['m2','g4','pitch','m3','rush'],
  quick: ['m2', 'm3', 'm1'],
  classic: ['g1', 'g4', 'g3', 'g5', 'g2'],
};

const themedPolls = {
  culture: [
    ['Your table gets one more order', 'Dumplings', 'Fries for everyone'],
    ['You get the aux at a wedding', 'Childhood throwbacks', 'This year’s hits'],
    ['Pick a reality show role', 'Secret villain', 'Confessional comedian'],
    ['Best ending to a night out?', 'Karaoke', 'Late-night noodles'],
    ['You’re at a night market', 'Longest line', 'Hidden gem'],
    ['Your show drops tonight', 'One episode a week', 'Whole season at once'],
    ['At a potluck you bring…', 'A family recipe', 'Bakery box'],
    ['The group trip needs one activity', 'Street food tour', 'Live concert'],
    ['Your drink gets one topping', 'Tapioca pearls', 'Mango jelly'],
    ['Last slice left', 'Cut it in half', 'First hand wins'],
    ['Pick your dance floor moment', 'Group choreography', 'Freestyle circle'],
    ['Movie night abroad', 'Original with subtitles', 'Dubbed'],
  ],
  gta: [
    ['One free ticket in Toronto', 'Courtside at the Raptors', 'Front row at a stadium show'],
    ['Choose your summer day', 'Toronto Islands', 'Wonderland'],
    ['One GTA inconvenience disappears', '401 traffic', 'Weekend subway closures'],
    ['Pick your food court order', 'Shawarma plate', 'Bourbon chicken'],
    ['Best part of the CNE?', 'Tiny Tom donuts', 'Midway rides'],
    ['You can relive one moment', 'Bautista bat flip', 'Kawhi buzzer-beater'],
    ['City skyline photo', 'From the ferry', 'From Polson Pier'],
    ['You missed the last GO train', 'Split a ride home', 'Stay the night'],
    ['Pick a winter hangout', 'Skating at City Hall', 'Hot pot in Markham'],
    ['Your annual group photo', 'High Park blossoms', 'Distillery lights'],
    ['Late night snack run', 'Patty in coco bread', 'Poutine'],
    ['The group chat says downtown', 'Meet at Union', 'See you next time'],
  ],
};

// Cycle through the whole deck before repeating a poll in this room.
function polls(room, n) {
  const used = new Set(room.usedPolls || []);
  const themed = themedPolls[room.flow?.preset];
  const deck = S.shuffle(themed || M.POLLS);
  const other = (room.usedPolls || []).filter(q => !deck.some(row => row[0] === q));
  const fresh = deck.filter(([q]) => !used.has(q));
  const picked = fresh.slice(0, n);
  if (picked.length < n) {
    const refill = deck.filter(([q]) => used.has(q)).slice(0, n - picked.length);
    picked.push(...refill);
    room.usedPolls = [...other, ...refill.map(([q]) => q)];
  } else room.usedPolls = [...used, ...picked.map(([q]) => q)];
  return picked.map(([q, a, b]) => ({ kind: 'poll', q, options: [a,b], time: 12 }));
}

// One turn per author before anyone gets a second. Omit ambiguous answers.
function spotlight(room, prompts) {
  const questions = [];
  const players = Object.values(room.players);
  const featured = new Set();
  const order = S.shuffle(players);
  for (const prompt of S.shuffle(prompts)) {
    if (questions.length===4) break;
    const p = order.find(player=>{
      const value=player.answers?.[prompt.id]?.trim();
      return !featured.has(player.id) && value && !players.some(other=>other!==player &&
        (other.name===player.name || other.answers?.[prompt.id]?.trim().toLowerCase()===value.toLowerCase()));
    });
    if (!p) continue;
    const options=S.shuffle([p,...S.shuffle(players.filter(x=>x!==p)).slice(0,3)]).map(x=>x.name);
    if (options.length<2) continue;
    questions.push({q:prompt.text+' — “'+p.answers[prompt.id].trim()+'”',options,answer:options.indexOf(p.name),personal:true,time:12});
    featured.add(p.id);
  }
  return questions;
}

function commentary(q, result) {
  if (q.explanation) return q.explanation;
  if (q.pitch && result.answer >= 0) return 'Sold! ' + q.options[result.answer] + ' takes the deal.';
  if (q.kind === 'poll') {
    const [a,b] = result.counts;
    if (!a && !b) return 'The room has taken a vow of silence.';
    if (a === b) return 'Dead heat! Both sides score. Who can break the tie?';
    if (!a || !b) return 'Unanimous! Did you all rehearse this?';
    return 'Team ' + q.options[a < b ? 0 : 1] + ', you have eight seconds to make your case!';
  }
  if (q.personal) return q.options[q.answer] + ', want to tell us the story?';
  if (!result.fastest.length) return 'That one stumped the whole room.';
  const first = S.state.players[result.fastest[0].id];
  return first ? first.name + ' got there first in ' + (result.fastest[0].ms / 1000).toFixed(1) + 's!' : '';
}

module.exports = { presets, spotlight, polls, commentary };
