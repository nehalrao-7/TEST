// Each party is stored on its own. The game record has no phone numbers and no
// questionnaire answers; those sit in a private record for that party only.
// A rate-limit book is separate and contains no phone numbers.
// File storage is for local development. Hosted rooms use Cloudflare Durable Objects.

const fs = require('fs');
const path = require('path');
const { emptyBook, roomMeta, splitRoom, mergeRoom } = require('./privacy');

function canon(raw) {
  const s = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z0-9]{4}$/.test(s) ? s : '';
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value));
  fs.renameSync(tmp, file);
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function legacyRooms(data) {
  if (!data || typeof data !== 'object') return { rooms: {}, book: emptyBook() };
  if (data.rooms && typeof data.rooms === 'object' && !Array.isArray(data.rooms) && !data.players) {
    return {
      rooms: data.rooms,
      book: {
        otpAt: data.otpAt && typeof data.otpAt === 'object' ? data.otpAt : {},
        createFails: Array.isArray(data.createFails) ? data.createFails : [],
        creates: Array.isArray(data.creates) ? data.creates : [],
      },
    };
  }
  if (data.players || data.games) {
    const code = canon(data.code) || 'HOME';
    return { rooms: { [code]: { ...data, code } }, book: emptyBook() };
  }
  return { rooms: {}, book: emptyBook() };
}

function fileStore() {
  const dir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
  const roomsDir = path.join(dir, 'rooms');
  const indexFile = path.join(roomsDir, 'index.json');
  const bookFile = path.join(dir, 'book.json');
  const histFile = path.join(dir, 'qseen.json');
  const partyFile = path.join(dir, 'history.json');
  const seenAt = new Map();
  fs.mkdirSync(roomsDir, { recursive: true });

  const legacy = path.join(dir, 'state.json');
  const old = readJson(legacy);
  if (old) {
    const packed = legacyRooms(old.data || old);
    const index = readJson(indexFile) || {};
    for (const [code, room] of Object.entries(packed.rooms)) {
      const id = canon(code);
      if (!id || index[id]) continue;
      const parts = splitRoom(room);
      const meta = roomMeta(room);
      writeJson(path.join(roomsDir, id + '.json'), { version: 1, meta, room: parts.room });
      writeJson(path.join(roomsDir, id + '.private.json'), parts.private);
      index[id] = meta;
    }
    if (!readJson(bookFile)) writeJson(bookFile, { version: 1, book: packed.book });
    writeJson(indexFile, index);
    fs.rmSync(legacy, { force: true });
  }

  function onlineFor(code) {
    const prefix = code + ':';
    return [...seenAt].filter(([, t]) => t > Date.now() - 25000).map(([id]) => id).filter((id) => id.startsWith(prefix)).map((id) => id.slice(prefix.length));
  }
  function readIndex() {
    const index = readJson(indexFile);
    return index && typeof index === 'object' ? index : {};
  }

  return {
    realtime: null,
    async listRooms() {
      return Object.entries(readIndex()).map(([code, meta]) => ({ code, ...meta }));
    },
    async roomExists(code) {
      return Boolean(readIndex()[canon(code)]);
    },
    async loadRoom(code) {
      const id = canon(code);
      const rec = id && readJson(path.join(roomsDir, id + '.json'));
      if (!rec || !rec.room) return { version: 0, room: null, online: onlineFor(id) };
      const priv = readJson(path.join(roomsDir, id + '.private.json'));
      return { version: rec.version || 1, room: mergeRoom(rec.room, priv), online: onlineFor(id) };
    },
    async saveRoom(code, version, room) {
      const id = canon(code);
      if (!id) return null;
      const current = readJson(path.join(roomsDir, id + '.json'));
      const have = current && current.room ? current.version || 1 : 0;
      if (version !== have && !(version === 0 && have === 0)) return null;
      const next = have + 1;
      const meta = roomMeta(room);
      const parts = splitRoom(room);
      writeJson(path.join(roomsDir, id + '.json'), { version: next, meta, room: parts.room });
      writeJson(path.join(roomsDir, id + '.private.json'), parts.private);
      const index = readIndex();
      index[id] = meta;
      writeJson(indexFile, index);
      return next;
    },
    async deleteRoom(code) {
      const id = canon(code);
      if (!id) return;
      fs.rmSync(path.join(roomsDir, id + '.json'), { force: true });
      fs.rmSync(path.join(roomsDir, id + '.private.json'), { force: true });
      const index = readIndex();
      delete index[id];
      writeJson(indexFile, index);
    },
    async loadBook() {
      const rec = readJson(bookFile);
      if (!rec || !rec.book) return { version: 0, book: emptyBook() };
      return { version: rec.version || 1, book: { ...emptyBook(), ...rec.book } };
    },
    async saveBook(version, book) {
      const rec = readJson(bookFile);
      const have = rec && rec.book ? rec.version || 1 : 0;
      if (version !== have && !(version === 0 && have === 0)) return null;
      const next = have + 1;
      writeJson(bookFile, { version: next, book });
      return next;
    },
    async seen(id) { seenAt.set(id, Date.now()); },
    // Finished and abandoned parties, newest last in the file.
    async recordParty(rec) {
      const all = readJson(partyFile) || [];
      const i = all.findIndex((r) => r.id === rec.id);
      if (i >= 0) all[i] = rec; else all.push(rec);
      writeJson(partyFile, all.slice(-2000));
    },
    async listHistory(limit) {
      const all = readJson(partyFile) || [];
      return { enabled: true, rows: [...all].sort((x, y) => y.endedAt - x.endedAt).slice(0, limit) };
    },
    // Plain facts about every room, for the dashboard.
    async liveRooms() {
      const out = [];
      for (const code of Object.keys(readIndex())) {
        const rec = readJson(path.join(roomsDir, code + '.json'));
        const room = rec && rec.room;
        if (!room) continue;
        const ps = Object.values(room.players || {});
        out.push({ code, createdAt: room.createdAt, activeAt: room.activeAt, stage: room.flow && room.flow.stage, order: room.flow && room.flow.order, idx: room.flow && room.flow.idx,
          gameId: room.live && room.live.gameId, theme: room.settings && room.settings.theme, south: room.settings && room.settings.south,
          players: ps.length, bots: ps.filter((p) => p && p.bot).length, online: onlineFor(code).length });
      }
      return out.sort((a, b) => (Number(b.activeAt) || 0) - (Number(a.activeAt) || 0));
    },
    // Question history per email hash: { [hash]: { [qid]: seenAt } }
    async qHistory(hashes) {
      const all = readJson(histFile) || {};
      return hashes.flatMap((h) => Object.entries(all[h] || {}).map(([qid, seenAt]) => ({ qid, seenAt })));
    },
    async qMark(hashes, ids) {
      const all = readJson(histFile) || {};
      const now = Date.now();
      for (const h of hashes) { all[h] = all[h] || {}; for (const id of ids) all[h][id] = now; }
      writeJson(histFile, all);
    },
  };
}

let store;
function getStore() {
  if (!store) {
    if (process.env.VERCEL_ENV === 'preview' && process.env.ROOM_PREVIEW_KEY) store = require('./cloud').cloudStore(process.env.ROOM_PREVIEW_KEY);
    else if (process.env.ROOM_KEY) store = require('./cloud').cloudStore(process.env.ROOM_KEY);
    else if (process.env.VERCEL) throw new Error('Missing ROOM_KEY');
    else store = fileStore();
  }
  return store;
}

module.exports = { getStore };
