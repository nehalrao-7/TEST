// Only the Vercel API can read/write game records. Browsers receive version nudges only.
const json = value => Response.json(value, {headers:{'Cache-Control':'no-store'}});
const denied = () => new Response('Forbidden', {status:403});
const validCode = code => /^[A-Z0-9]{4}$/.test(code);
const ttl = 12 * 3600000;
function same(a,b) {
  const enc = new TextEncoder();
  return !!a && !!b && a.length === b.length && crypto.subtle.timingSafeEqual(enc.encode(a),enc.encode(b));
}
async function socketAllowed(url, secret) {
  const code = url.pathname.slice(1);
  const until = Number(url.searchParams.get('until'));
  if (!validCode(code) || !(until > Date.now())) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sig = await crypto.subtle.sign('HMAC',key,enc.encode(code + ':' + until));
  return same(btoa(String.fromCharCode(...new Uint8Array(sig))),url.searchParams.get('sig'));
}
export default {
  async fetch(req,env) {
    if (!env.ROOM_KEY) return denied();
    const url = new URL(req.url);
    const preview = url.searchParams.has('preview');
    const secret = preview ? env.ROOM_PREVIEW_KEY : env.ROOM_KEY;
    if (!secret) return denied();
    if (req.headers.get('Upgrade') === 'websocket') {
      if (!await socketAllowed(url,secret)) return denied();
    } else if (req.method !== 'POST' || !same('Bearer '+secret,req.headers.get('Authorization'))) return denied();
    const id = url.pathname.slice(1);
    if (id !== 'directory' && !validCode(id)) return denied();
    return env.ROOMS.get(env.ROOMS.idFromName(preview ? 'preview:'+id : id),{locationHint:'enam'}).fetch(req);
  }
};

export class PartyRoom {
  constructor(ctx) {
    this.ctx = ctx;
    this.db = ctx.storage.kv;
    this.presence = new Map();
  }
  async alarm() {
    const deadline = this.db.get('expires');
    if (deadline && deadline > Date.now()) return this.ctx.storage.setAlarm(deadline);
    await this.ctx.storage.deleteAll();
    for (const ws of this.ctx.getWebSockets()) ws.close(1000,'Expired');
  }
  webSocketMessage(ws) { ws.close(1008,'Receive only'); }
  webSocketClose(ws,code) { ws.close(code === 1000 ? 1000 : 1001); }
  async fetch(req) {
    const db = this.db;
    if (req.headers.get('Upgrade') === 'websocket') {
      if (!db.get('version') || this.ctx.getWebSockets().length >= 120) return denied();
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1]);
      pair[1].send(String(db.get('version')));
      return new Response(null,{status:101,webSocket:pair[0]});
    }
    const {op,args} = await req.json();
    const [a,b] = args;
    const now = Date.now();
    switch (op) {
      case 'ping': return json(typeof db.get('version') !== 'object');
      case 'load': {
        const version = db.get('version') || 0;
        const online = [...this.presence].filter(([,t])=>now-t<25000).map(([id])=>id);
        return json({version,online,room:db.get('room'),private:db.get('private')});
      }
      case 'seen': this.presence.set(a,now); return json(true);
      case 'save': {
        if ((db.get('version') || 0) !== a) return json(null);
        const next = a+1;
        this.ctx.storage.transactionSync(()=>{
          db.put('room',b.room);
          db.put('private',b.private);
          db.put('version',next);
          db.put('expires',now+ttl);
        });
        if (!a) await this.ctx.storage.setAlarm(now+ttl);
        for (const ws of this.ctx.getWebSockets()) {
          try { ws.send(String(next)); } catch { /* disconnected */ }
        }
        return json(next);
      }
      case 'delete':
        await this.ctx.storage.deleteAll();
        return json(true);
      case 'loadBook': return json(db.get('book') || {version:0,book:{}});
      case 'saveBook':
        if ((db.get('book')?.version || 0) !== a) return json(null);
        db.put('book',{version:a+1,book:b});
        return json(a+1);
      case 'register': {
        const index = db.get('rooms') || {};
        if (!index[a] || b.activeAt >= index[a].activeAt) index[a] = b;
        db.put('rooms',index);
        return json(true);
      }
      case 'list': return json(Object.values(db.get('rooms') || {}));
      case 'remove': {
        const index = db.get('rooms') || {};
        delete index[a];
        db.put('rooms',index);
        return json(true);
      }
      case 'history': return json({enabled:true,rows:(db.get('history')||[]).slice(0,a)});
      case 'record': db.put('history',[a,...(db.get('history')||[]).filter(x=>x.id!==a.id)].slice(0,500)); return json(true);
      case 'qHistory': return json(a.flatMap(h=>Object.entries(db.get('h:'+h)||{}).map(([qid,seenAt])=>({qid,seenAt}))));
      case 'qMark':
        for (const h of a) {
          const history = db.get('h:'+h)||{};
          for (const id of b) history[id]=now;
          db.put('h:'+h,history);
        }
        return json(true);
      default: return denied();
    }
  }
}
