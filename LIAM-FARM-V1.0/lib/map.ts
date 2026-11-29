import type { Row } from "./modules";
export type Geometry = {
  x: number;
  y: number;
  map_width: number;
  map_height: number;
  rotation: number;
};
export function geometry(row: Row): Geometry {
  return {
    x: Number(row.x ?? 20),
    y: Number(row.y ?? 20),
    map_width: Number(
      row.map_width ?? Math.max(68, Math.min(180, Number(row.length) * 10)),
    ),
    map_height: Number(
      row.map_height ?? Math.max(36, Math.min(100, Number(row.width) * 10)),
    ),
    rotation: Number(row.rotation ?? 0),
  };
}
export function transform(
  start: Geometry,
  mode: "move" | "resize" | "rotate",
  dx: number,
  dy: number,
) {
  const clamp = (n: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Math.round(n)));
  if (mode === "move")
    return {
      ...start,
      x: clamp(Math.round((start.x + dx) / 10) * 10, 0, 100000),
      y: clamp(Math.round((start.y + dy) / 10) * 10, 0, 100000),
    };
  if (mode === "rotate")
    return {
      ...start,
      rotation: (Math.round((Math.atan2(dy, dx) * 180) / Math.PI) + 450) % 360,
    };
  const a = (start.rotation * Math.PI) / 180;
  return {
    ...start,
    map_width: clamp(
      start.map_width + 2 * (dx * Math.cos(a) + dy * Math.sin(a)),
      24,
      1200,
    ),
    map_height: clamp(
      start.map_height + 2 * (-dx * Math.sin(a) + dy * Math.cos(a)),
      24,
      1200,
    ),
  };
}
