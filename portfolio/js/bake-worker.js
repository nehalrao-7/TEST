// Bakes a room into points off the main thread, so scrolling never stutters.
import { bakeRoom } from "./rooms.js";
onmessage = (e) => {
  const { name, N } = e.data;
  const d = bakeRoom(name, N);
  postMessage({ name, pos: d.pos, col: d.col, flg: d.flg }, [d.pos.buffer, d.col.buffer, d.flg.buffer]);
};
