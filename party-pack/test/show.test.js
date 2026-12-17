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
  await act(guest,'ready');
  assert.equal((await act(host,'start')).flow.stage,'profile');
  await act(host,'profile');
  await act(guest,'profile');
  const first = await view();
  assert.equal(first.live.gen,'poll');
  assert.ok(!first.flow.order.includes('spotlight'));
  assert.ok((await act(host,'pause')).flow.paused);
  await act(host,'resume');
  for(let i=0;i<4;i++) {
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
