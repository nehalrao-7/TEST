const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Show = require('../server/show');

test('poll deck survives rematches without immediate repeats', () => {
  const room = {};
  const seen = Array.from({ length: 5 }, () => Show.polls(room, 7)).flat();
  assert.equal(new Set(seen.map(q => q.q)).size, 35);
});

test('spotlight excludes blanks and ambiguous clues', () => {
  const players = ['Pasta', 'pasta', '', 'Soup'].map((food, i) =>
    ({ name: 'P' + i, answers: { food } }));
  const qs = Show.spotlight({players}, [{id:'food', text:'Dish'}]);
  assert.equal(qs.length, 1);
  assert.equal(qs[0].options[qs[0].answer], 'P3');
});

test('guest room, passed profiles, pause, rematch and Quick Chaos', async t => {
  delete process.env.DATABASE_URL;
  delete process.env.ROOM_KEY;
  delete process.env.ROOM_PREVIEW_KEY;
  delete process.env.VERCEL;
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'party-test-'));
  t.after(() => fs.rmSync(process.env.DATA_DIR, {recursive:true, force:true}));
  const store = require('../server/stores').getStore();
  const {handle} = require('../server/core');
  async function post(route, payload) {
    const out = await handle(store,'POST',route,payload);
    assert.ok(!out.json.error, out.json.error);
    return out.json;
  }
  const {code:room,token:host} = await post('room/create',{name:'Test host'});
  const {token:guest} = await post('join',{room,name:'Guest'});
  const act = async (token,type,data={}) => (await post('act',{room,token,action:{type,...data}})).view;
  const view = () => post('view',{role:'player',room,token:host});
  const initial = (await view()).flow.packs;
  const mix = await act(host,'preset',{id:'culture'});
  assert.equal(mix.flow.packs.length,10);
  assert.ok(mix.flow.packs.every(id=>Bank.BY_ID[id].group==='culture'));
  const gta = await act(host,'preset',{id:'gta'});
  assert.ok(gta.flow.packs.includes('homeCrowd'));
  assert.ok(gta.flow.packs.every(id=>Bank.BY_ID[id]));
  assert.deepEqual((await act(host,'preset',{id:'show'})).flow.packs,initial);
  await act(guest,'ready');
  assert.equal((await act(host,'start')).flow.stage,'profile');
  await act(host,'profile');
  await act(guest,'profile');
  const first = await view();
  assert.equal(first.live.gen,'poll');
  assert.ok(!first.flow.order.includes('spotlight'));
  assert.ok((await act(host,'pause')).flow.paused);
  await act(host,'resume');
  for(let i=0;i<first.flow.order.length;i++) {
    await act(host,'skip');
    await act(host,'skip');
  }
  assert.equal((await view()).flow.stage,'awards');
  const blocked = await handle(store,'POST','act',{room,token:guest,action:{type:'rematch'}});
  assert.equal(blocked.status,403);
  const lobby = await act(host,'rematch');
  assert.equal(lobby.flow.stage,'lobby');
  assert.ok(lobby.flow.order.includes('spotlight'));
  assert.ok(lobby.players.every(p => !p.score));
  await act(host,'preset',{id:'quick'});
  await act(guest,'ready');
  const quick = await act(host,'start');
  assert.equal(quick.live.total,3);
  assert.equal(quick.flow.stage,'game');
});

test('storage outage fails readiness and hides database identifiers', async () => {
  const {handle} = require('../server/core');
  const fail = async () => { throw new Error('(ENOTFOUND) tenant/user private-login not found'); };
  const store = {checkReady: fail, loadBook: fail};
  assert.equal((await handle(store,'GET','healthz')).status,503);
  const result = await handle(store,'POST','room/create',{name:'Test'});
  assert.equal(result.status,503);
  assert.ok(!result.json.error.includes('private-login'));
  store.checkReady = async () => {};
  assert.equal((await handle(store,'GET','healthz')).text,'ok');
});

const Encore = require('../server/encore');
const Bank = require('../server/bank');
const Director = require('../server/director');

test('each preset points to distinct, playable games', () => {
  const games = new Set(Director.CATALOG.map(g=>g.id));
  assert.equal(games.size,15);
  for (const order of Object.values(Show.presets)) {
    assert.equal(new Set(order).size,order.length);
    assert.ok(order.every(id=>games.has(id)));
    if (order.includes('rewind')) assert.ok(order.indexOf('m2') < order.indexOf('rewind'));
  }
});

test('90 packs, distinct added questions and four complete choices each', () => {
  const added = require('../server/packs/afterhours');
  assert.equal(Object.keys(Bank.BY_ID).length,90);
  assert.equal(Bank.PACK_LIST.reduce((n,p)=>n+p.count,0),2557);
  assert.equal(new Set(added.flatMap(p=>p.questions.map(q=>q.q))).size,200);
  for (const p of added) for (const q of p.questions) {
    assert.ok([q.right,...q.wrong].every(x=>x && x.trim()));
    assert.equal(new Set([q.right,...q.wrong]).size,4);
  }
});

test('replay deck exhausts all event pairs and pitch topics before repeating',()=>{
  const room = {};
  const questions = Encore.warp(room,Encore.pairs.length);
  assert.equal(new Set(questions.map(x=>[...x.options].sort().join('/'))).size,631);
  for (const q of questions) {
    const [a,b] = q.explanation.match(/\d{4}/g).map(Number);
    assert.ok(a < b && b-a <= 18);
    assert.ok(q.options[q.answer]);
  }
  const topics = Array.from({length:8},()=>Encore.pitch(room)).flat();
  assert.equal(new Set(topics.map(q=>q.q)).size,24);
});

test('rewind uses the actual winning option, captures ties and ignores empty polls',()=>{
  const room = {};
  const q = {kind:'poll',q:'Which?',options:['Left','Right']};
  Encore.remember(room,q,{answer:-1,counts:[0,0]});
  assert.equal(Encore.highlight(room),null);
  Encore.remember(room,q,{answer:1,counts:[2,3]});
  Encore.remember(room,q,{answer:-1,counts:[2,2]});
  assert.deepEqual(room.rewind.map(x=>x.options[x.answer]),['Right','Tie']);
  assert.deepEqual(Encore.highlight(room).options.map(o=>o.votes),[2,2]);
});

test('personal clue rotation is fresh for five games',()=>{
  const room = {questionnaire: ['karaoke','everyday','dreamJob'].map(id=>({id}))};
  const prompts = new Set();
  for (let i=0;i<5;i++) {
    Encore.shuffleClues(room);
    room.questionnaire.forEach(q=>prompts.add(q.text));
  }
  assert.equal(prompts.size,15);
});

test('Culture Mix covers ten topics with fresh questions on rematches',()=>{
  const packs = require('../server/packs/culture');
  const enabled = packs.map(p=>p.id);
  const fresh = new Set();
  const hist = {};
  for (const p of packs) {
    assert.equal(p.questions.length,20);
    for (const q of p.questions) {
      assert.ok(!fresh.has(q.q));
      fresh.add(q.q);
      assert.ok([q.right,...q.wrong].every(x=>x.trim()));
    }
  }
  for(let round=0;round<20;round++) {
    const {questions} = Bank.buildContent('quiz',[],{enabled,rotate:true,hist});
    assert.equal(new Set(questions.map(q=>q.pack)).size,10);
    for(const q of questions) {
      assert.ok(!hist[q.qid]);
      hist[q.qid]=[1,Date.now()];
      const row = Bank.BY_ID[q.pack].questions.find(x=>x.id===q.qid);
      assert.equal(q.options[q.answer],row.right);
    }
  }
  assert.equal(Object.keys(hist).length,200);
});

test('themed votes cover three rematches per show without repeating',()=>{
  const room = {};
  const seen = new Set();
  for(const preset of ['culture','gta']) {
    room.flow={preset};
    for(let i=0;i<3;i++) for(const {q} of Show.polls(room,4)) seen.add(q);
  }
  assert.equal(seen.size,24);
});

const Crown = require('../server/crown');
const State = require('../server/state');
const {quiz} = require('../server/games').engines;

function crownRoom(n) {
  const room = State.freshState();
  State.setState(room);
  room.flow={stage:'game',preset:'crown'};
  for(let i=0;i<n;i++) State.createPlayer({name:'Player '+i});
  Crown.start(room);
  return room;
}

test('Crown deals cover odd tables, shields, double theft and timeouts',()=>{
  for(const n of [2,3,4,5,15,16,40]){
    const room=crownRoom(n);
    for(const q of Crown.deals(room)){
      assert.deepEqual(q.groups.flat().sort(),Object.keys(room.players).sort());
      assert.ok(q.groups.every(g=>[2,3].includes(g.length)));
    }
  }
  assert.deepEqual(Crown.resolve([0,0]),[180,180]);
  assert.deepEqual(Crown.resolve([0,1]),[0,300]);
  assert.deepEqual(Crown.resolve([1,1]),[0,0]);
  assert.deepEqual(Crown.resolve([1,2,0]),[0,250,180]);
  assert.deepEqual(Crown.resolve([1,undefined]),[100,0]);
});

test('Trust Issues keeps moves secret, charges once and pays once',()=>{
  const room=crownRoom(2);
  const [a,b]=Object.values(room.players);
  const game={id:'deal',mode:'individual',content:{questions:Crown.deals(room)}};
  const ctx={online:new Set([a.id,b.id])};
  const live={...quiz.init(),gameId:'deal',phase:'question',qIndex:2,opensAt:Date.now()-500,deadline:Date.now()+5000};
  const submit=(p,choice)=>quiz.player(live,game,p,{type:'answer',choice},ctx);
  assert.throws(()=>submit(a,2),/coins/);
  room.purses[a.id]=4;
  submit(a,2);
  assert.throws(()=>submit(a,0),/locked/);
  assert.equal(quiz.view(live,game,{}).result,null);
  assert.equal(quiz.view(live,game,{player:b}).mine.choice,null);
  assert.equal(quiz.view(live,game,{player:a}).mine.choice,2);
  submit(b,1);
  quiz.reveal(live,game);
  assert.equal(room.purses[a.id],0);
  assert.equal(State.scores()[a.id],520);
  assert.equal(State.scores()[b.id],40);
  assert.equal(room.dealRecap.length,1);
  const recap=room.dealRecap[0];
  assert.equal(recap.options[recap.answer],recap.q.includes(a.name)?"Shield":"Steal");
});

test('Crown quiz uses picks, one vote per person, history and host level',()=>{
  const room=crownRoom(2);
  const players=Object.values(room.players);
  const enabled=Bank.PACK_LIST.filter(x=>x.group==='culture').map(x=>x.id);
  const opts={enabled,hist:{},difficulty:'ramp'};
  players[0].profile={interests:['pinoy']};
  room.crownMemory.attempts=10;
  const first=Crown.deck(room,players,opts);
  assert.equal(first.questions.length,8);
  assert.ok(first.questions.some(x=>x.pack==='pinoy'));
  assert.ok(first.questions.every(x=>x.d<=2));
  for(const q of first.questions) opts.hist[q.qid]=[1,Date.now()];
  const player=players[0];
  room.live={gameId:'g4',phase:'reveal',qIndex:0,content:first,answers:{[player.id]:{choice:0}}};
  for(const vote of [1,1,-1]) Crown.feedback(room,player,{index:0,vote});
  assert.equal(room.crownMemory.topics[first.questions[0].pack],1);
  room.settings.levels={g4:'hard'};
  opts.difficulty='hard';
  const second=Crown.deck(room,players,opts);
  assert.ok(second.questions.every(x=>x.d>=4&&!opts.hist[x.qid]));
});

test('final wager adjusts the ledger and never applies outside the Crown',()=>{
  for(const [preset,choice,expected] of [['crown',0,550],['crown',1,-100],['show',1,0]]){
    const room=crownRoom(2);
    room.flow.preset=preset;
    const player=Object.values(room.players)[0];
    const game={id:'rewind',title:'Finale',mode:'individual',content:{questions:[{options:['A','B'],answer:0,kind:'rewind'}]}};
    const live={...quiz.init(),gameId:game.id,phase:'question',qIndex:0,opensAt:Date.now(),deadline:Date.now()+60000};
    quiz.player(live,game,player,{type:'answer',choice,wager:true},{online:new Set([player.id])});
    assert.equal(State.scores()[player.id],expected);
  }
});
