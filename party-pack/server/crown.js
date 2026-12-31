// The room owns its learning history. Raw profile answers never enter this log.
const S = require('./state');
const B = require('./bank');
const moves = ['Split', 'Steal', 'Shield'];

function start(room) {
  room.purses = {};
  room.dealRecap = [];
  for (const p of Object.values(room.players)) room.purses[p.id] = 2;
  room.crownMemory ||= {hits:0, attempts:0, topics:{}, matches:0};
  room.crownMemory.matches++;
}

function feedback(room, player, action) {
  const live = room.live;
  if (room.flow.preset !== 'crown' || room.flow.stage !== 'game' || live?.gameId !== 'g4' ||
      live.phase !== 'reveal' || live.qIndex !== action.index || !live.answers[player.id] ||
      ![1,-1].includes(action.vote)) return;
  live.votes ||= {};
  if (live.votes[player.id]) return;
  const q = live.content.questions[live.qIndex];
  if (!B.BY_ID[q.pack]) return;
  live.votes[player.id] = action.vote;
  const scores = room.crownMemory.topics;
  scores[q.pack] = Math.max(-8,Math.min(8,(scores[q.pack] || 0) + action.vote));
}

function learn(room,live,q) {
  if (room.flow.preset !== 'crown') return;
  const mem = room.crownMemory;
  for (const [id,a] of Object.entries(live.answers)) {
    if (live.result.majority.includes(a.choice) && live.gameId !== 'rewind')
      room.purses[id] = Math.min(6,(room.purses[id] ?? 2)+1);
    if (q.pack && !room.players[id]?.bot) {
      mem.attempts++;
      if (a.choice === q.answer) mem.hits++;
    }
  }
}

// Respect explicit picks and host difficulty. Decay older performance between quizzes.
function deck(room, players, options) {
  const mem = room.crownMemory;
  let level = options.difficulty;
  if (!room.settings.levels?.g4 && mem.attempts >= 6) {
    const rate = mem.hits/mem.attempts;
    level = rate < .4 ? 'easy' : rate > .8 ? 'hard' : 'medium';
    mem.hits *= .5;
    mem.attempts *= .5;
  }
  const available = options.enabled.filter(id=>B.BY_ID[id].questions.length);
  if (!available.length) return B.buildContent('quiz',players,options);
  const picked = S.shuffle(players.filter(p=>!p.bot)).flatMap(p=>
    S.shuffle((p.profile?.interests || []).filter(id=>available.includes(id))).slice(0,1));
  const order = S.shuffle(available).sort((a,b)=>(mem.topics[b]||0)-(mem.topics[a]||0));
  const varied = [...new Set([...picked,...order])];
  // Reserve the last slot for discovery, even after repeated positive ratings.
  const slate = varied.slice(0,7);
  if (varied.length > 7) {
    const fresh = varied.slice(7).filter(id=>!(mem.topics[id]<0));
    slate.push(S.shuffle(fresh.length ? fresh : varied.slice(7))[0]);
  }
  const result = B.buildContent('quiz',[],{...options,difficulty:level,enabled:slate,rotate:true,sizes:{quiz:8}});
  for (const q of result.questions) {
    const p = B.BY_ID[q.pack];
    q.topic = p.emoji+' '+p.name+' · '+B.DIFFICULTIES[level].label;
  }
  return result;
}

function deals(room) {
  const ids = S.shuffle(Object.keys(room.players));
  room.purses ||= {};
  for (const id of ids) room.purses[id] ??= 3;
  return ['The handshake','New terms','Double stakes'].map((q,i)=>{
    const groups = [];
    for (let j=0;j<ids.length;) {
      const size = ids.length-j===3 ? 3 : 2;
      groups.push(ids.slice(j,j+size));
      j+=size;
    }
    if (ids.length>2) ids.splice(1,0,ids.pop());
    return {kind:'deal',q,options:moves,groups,time:24,mult:i===2?2:1};
  });
}

function resolve(choices) {
  const thieves = choices.filter(c=>c===1).length;
  const blocked = choices.includes(2);
  const solo = choices.filter(c=>c!=null).length < 2;
  return choices.map(c=>c==null ? 0 : solo ? 100 :
    c===2 ? (thieves ? 250 : 100) :
    c===1 ? (thieves===1 && !blocked ? 300 : 0) :
    thieves===1 && !blocked ? 0 : 180);
}

function reveal(room, live, q) {
  const paid = {}, rows = [];
  for (const group of q.groups) {
    const choices = group.map(id=>live.answers[id]?.choice);
    const amounts = resolve(choices);
    const row = group.map((id,i)=>{
      const choice = choices[i];
      if (choice===2 && choices.filter(c=>c!=null).length>1) room.purses[id]-=3;
      const cash = q.mult===2 ? room.purses[id]*20 : 0;
      if (q.mult===2) room.purses[id]=0;
      const total = amounts[i]*q.mult+cash;
      paid[id]=S.award(id,total,'Trust Issues · '+(moves[choice]||'Pass'),live.gameId,{noDouble:true});
      return {id,choice:choice??null,points:paid[id],cash};
    });
    rows.push(row);
  }
  // A fresh, verifiable question from a move everyone just saw.
  if (room.flow.preset==='crown') {
    const candidates = rows.flat().filter(p=>p.choice!=null && room.players[p.id]);
    const pick = S.shuffle(candidates)[0];
    if (pick) {
      const who = room.players[pick.id].name;
      const unique = Object.values(room.players).filter(p=>p.name===who).length===1;
      if (unique) room.dealRecap.push({
        kind:'rewind', q:'Deal '+(live.qIndex+1)+' · What did '+who+' choose?',
        options:moves, answer:pick.choice, time:14,
        explanation:who+' chose '+moves[pick.choice]+' and earned '+(pick.points-pick.cash)+' before cashing out.'
      });
    }
  }
  const blocked = rows.find(row=>row.some(p=>p.choice===1)&&row.some(p=>p.choice===2));
  const thief = rows.flat().find(p=>p.choice===1 && p.points-p.cash>=300);
  const name = id=>room.players[id]?.name || 'A player';
  const commentary = blocked ? name(blocked.find(p=>p.choice===2).id)+' caught a thief!' :
    thief ? name(thief.id)+' walked away with the vault.' :
    rows.some(row=>row.filter(p=>p.choice===1).length>1) ? 'Two thieves. One empty vault.' : 'The dust settles. Count your coins.';
  if (room.flow.preset==='crown' && (thief || blocked || !room.crownMemory.lastDeal)) room.crownMemory.lastDeal=commentary;
  live.result={rows,commentary,perPlayer:paid,paid,majority:[],counts:[],fastest:[],encore:true};
  live.phase='reveal';
}

module.exports={start, feedback, learn, deck, deals, resolve, reveal};
