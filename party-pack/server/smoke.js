// Protected preview or signed deployment check. Never return player credentials or room codes.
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
    const {ticket,pin}=await request('tv/pair',{room});
    await act(host.token,'pairTV',{pin,allow:true});
    const paired=await request('tv/pair',{room,ticket});
    if (!paired.tvSecret || paired.tvSecret!==first.tvSecret) throw new Error('pairing failed');
    passed.push('TV approval');
    await act(guest.token,'ready');
    await act(host.token,'preset',{id:'crown'});
    await act(host.token,'start');
    await act(host.token,'profile',{interests:['six']});
    await act(guest.token,'profile');
    const player = await view(guest.token);
    const tv = await request('view',{room,role:'tv',tvSecret:first.tvSecret});
    if (player.live?.gen !== 'poll' || tv.live?.gen !== 'poll') throw new Error('game mismatch');
    passed.push('phone and TV in Hive Mind');
    const wait = ms => new Promise(resolve => setTimeout(resolve, Math.max(0,ms)));
    await wait(4200);
    const question = await view(host.token);
    if (question.live?.phase !== 'question') throw new Error('question did not open');
    await wait(question.live.opensAt - Date.now() + 120);
    await Promise.all([host,guest].map(p=>act(p.token,'game',{action:{type:'answer',choice:0}})));
    const result = await view(guest.token);
    if (result.live?.phase !== 'reveal' || result.me.score < 1) throw new Error('scoring failed');
    if (result.me.coins !== 3) throw new Error('coin reward failed');
    passed.push('two answers, score and Crown coins');
    return {ok:true,passed};
  } catch (err) {
    return {ok:false,passed,reason:process.env.VERCEL_ENV === 'preview' ? err.message.slice(0,70) : 'Check failed'};
  } finally {
    socket?.close();
    if (room) await store.deleteRoom(room);
  }
};
