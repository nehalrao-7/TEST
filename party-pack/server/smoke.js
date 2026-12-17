// Runs only in a protected preview. Never return player credentials or room codes.
const {handle} = require('./core');
module.exports = async function smoke(store) {
  const passed = [];
  let room, socket;
  async function request(path,body) {
    const out = await handle(store,'POST',path,body);
    if (!out.json || out.json.error) throw new Error(path + ' failed');
    passed.push(path);
    return out.json;
  }
  try {
    await store.checkReady();
    passed.push('storage');
    const host = await request('room/create',{name:'Host'});
    room = host.code;
    const view = token=>request('view',{role:'player',room,token});
    const first = await view(host.token);
    socket = new WebSocket(first.socketUrl);
    let latest = 0;
    await new Promise((resolve,reject)=>{
      const timer = setTimeout(()=>reject(new Error('socket timeout')),5000);
      socket.onmessage = e=>{ latest = Number(e.data); clearTimeout(timer); resolve(); };
      socket.onerror = ()=>{clearTimeout(timer);reject(new Error('socket failed'));};
    });
    passed.push('socket');
    const guest = await request('join',{name:'Guest',room});
    const second = await view(guest.token);
    if (second.players.length !== 2 || latest <= first.version) throw new Error('no join event');
    passed.push('broadcast');
    const act = (token,type,data={})=>request('act',{room,token,action:{type,...data}});
    await act(guest.token,'ready');
    await act(host.token,'preset',{id:'quick'});
    await act(host.token,'start');
    const player = await view(guest.token);
    const tv = await request('view',{room,role:'tv',tvSecret:first.tvSecret});
    if (player.live?.gen !== 'poll' || tv.live?.gen !== 'poll') throw new Error('game mismatch');
    passed.push('phone and TV in Hive Mind');
    return {ok:true,passed};
  } catch (err) {
    return {ok:false,passed,reason:err.message.slice(0,70)};
  } finally {
    socket?.close();
    if (room) await store.deleteRoom(room);
  }
};
