const { createHmac } = require('node:crypto');
const { splitRoom, mergeRoom, emptyBook, roomMeta } = require('./privacy');

function cloudStore(key, origin = 'https://party-pack-rooms.bolocreate.workers.dev') {
  const preview = process.env.VERCEL_ENV === "preview";
  async function call(code, op, ...args) {
    if (!/^(directory|[A-Z0-9]{4})$/.test(code)) throw new Error('Invalid room');
    const res = await fetch(origin + '/' + code + (preview ? '?preview=1' : ''), {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(6000),
      headers:{Authorization:'Bearer ' + key, 'Content-Type':'application/json'},
      body:JSON.stringify({op,args})
    });
    if (!res.ok) {
      console.error('Room storage request failed', op, res.status);
      throw new Error('Room database unavailable');
    }
    return res.json();
  }
  const directory = (op,...args) => call('directory',op,...args);
  return {
    expiresOnAlarm:true,
    socketUrl(code) {
      const until = Date.now() + 3600000;
      const sig = createHmac('sha256',key).update(code + ':' + until).digest('base64');
      return origin.replace(/^https:/,'wss:') + '/' + code + '?' + new URLSearchParams({until,sig,...(preview ? {preview:1} : {})});
    },
    async checkReady() { await directory('ping'); },
    async loadBook() {
      const {version,book} = await directory('loadBook');
      return {version,book:{...emptyBook(),...book}};
    },
    saveBook:(version,book)=>directory('saveBook',version,book),
    listRooms:()=>directory('list'),
    async loadRoom(code) {
      const data = await call(code,'load');
      return {version:data.version,online:data.online,room:data.room ? mergeRoom(data.room,data.private) : null};
    },
    async saveRoom(code,version,room) {
      const next = await call(code,'save',version,splitRoom(room));
      if (next == null) return null;
      const ps = Object.values(room.players);
      const meta = {code,...roomMeta(room),players:ps.length,bots:ps.filter(p=>p.bot).length,
        stage:room.flow.stage,order:room.flow.order,idx:room.flow.idx,gameId:room.live?.gameId,
        theme:room.settings.theme,south:room.settings.south};
      await directory('register',code,meta);
      return next;
    },
    async deleteRoom(code) { await call(code,'delete'); await directory('remove',code); },
    async seen(id) { const [code,pid] = id.split(':'); await call(code,'seen',pid); },
    async liveRooms() {
      const rooms = await directory('list');
      return Promise.all(rooms.map(async x=>({...x,online:(await call(x.code,'load')).online.length})));
    },
    recordParty:rec=>directory('record',rec),
    listHistory:n=>directory('history',n),
    qHistory:hashes=>directory('qHistory',hashes),
    qMark:(hashes,ids)=>directory('qMark',hashes,ids)
  };
}
module.exports = {cloudStore};
