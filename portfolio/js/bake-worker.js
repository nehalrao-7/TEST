// Bakes a room (points for the objects, lit textures for the walls) off the main thread.
import { bakeRoom } from "./rooms.js";
onmessage = (e) => {
  const { name, N, texScale } = e.data;
  const d = bakeRoom(name, N, texScale);
  const transfer = [d.pos.buffer, d.col.buffer, d.flg.buffer, ...d.surf.map((s) => s.data.buffer)];
  postMessage({ name, ...d }, transfer);
};
