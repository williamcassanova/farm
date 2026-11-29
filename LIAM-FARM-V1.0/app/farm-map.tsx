"use client";
import { useState, useRef, type PointerEvent } from "react";
import type { Row } from "../lib/modules";
import { geometry, transform, type Geometry } from "../lib/map";
type Mode = "move" | "resize" | "rotate";
type Gesture = {
  id: string;
  mode: Mode;
  start: Geometry;
  cx: number;
  cy: number;
  preview: Geometry;
  travel: number;
};
export default function FarmMap({
  rows,
  edit,
  save,
}: {
  rows: Row[];
  edit: (row: Row) => void;
  save: (row: Row, geometry: Geometry) => void;
}) {
  const [zoom, setZoom] = useState(1),
    [selected, select] = useState(""),
    [drag, setDrag] = useState<Gesture | null>(null),
    [message, setMessage] = useState("");
  const gesture = useRef<Gesture | null>(null);
  const active = rows.find((row) => row.id === selected);
  const positions = rows.map((row) => ({
    row,
    ...(drag?.id === row.id ? drag.preview : geometry(row)),
  }));
  const width = Math.max(850, ...positions.map((p) => p.x + p.map_width + 80)),
    height = Math.max(480, ...positions.map((p) => p.y + p.map_height + 80));
  function down(event: PointerEvent<HTMLButtonElement>, row: Row, mode: Mode) {
    if (event.button !== 0) return;
    const start = geometry(row),
      box = event.currentTarget.closest(".map-shape")!.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    select(row.id);
    gesture.current = {
      id: row.id,
      mode,
      start,
      preview: start,
      cx: mode === "rotate" ? box.left + box.width / 2 : event.clientX,
      cy: mode === "rotate" ? box.top + box.height / 2 : event.clientY,
      travel: 0,
    };
    setDrag(gesture.current);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (!g) return;
    const dx = (event.clientX - g.cx) / zoom,
      dy = (event.clientY - g.cy) / zoom;
    gesture.current = {
      ...g,
      preview: transform(g.start, g.mode, dx, dy),
      travel: Math.abs(dx) + Math.abs(dy),
    };
    setDrag(gesture.current);
  }
  function cancel() {
    gesture.current = null;
    setDrag(null);
  }
  function end(row: Row) {
    const g = gesture.current;
    gesture.current = null;
    setDrag(null);
    if (g && g.travel > 3) save(row, g.preview);
  }
  function exportMap() {
    const canvas = document.createElement("canvas"),
      scale = Math.min(1, 4096 / Math.max(width, height));
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setMessage("Peta tidak dapat diekspor di peramban ini.");
      return;
    }
    ctx.scale(scale, scale);
    ctx.fillStyle = "#fafaf9";
    ctx.fillRect(0, 0, width, height);
    for (const p of positions) {
      ctx.save();
      ctx.translate(p.x + p.map_width / 2, p.y + p.map_height / 2);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.fillStyle = p.row.map_object ? "#e5e5e5" : "#e4e8e3";
      ctx.fillRect(
        -p.map_width / 2,
        -p.map_height / 2,
        p.map_width,
        p.map_height,
      );
      ctx.strokeStyle = "#636963";
      ctx.strokeRect(
        -p.map_width / 2,
        -p.map_height / 2,
        p.map_width,
        p.map_height,
      );
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#242424";
      ctx.font = "12px sans-serif";
      ctx.fillText(p.row.name, 0, 0, p.map_width - 8);
      ctx.restore();
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        setMessage("Peta tidak dapat diekspor.");
        return;
      }
      const url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = "peta-banuatani.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    });
  }
  return (
    <section className="panel padded">
      <div className="panel-head">
        <div>
          <h3>Tata letak kebun</h3>
          <p>
            Pilih unit, lalu geser atau gunakan pegangan untuk mengubah ukuran
            dan arah.
          </p>
        </div>
        <div className="actions">
          <label>
            Perbesaran
            <input
              aria-label="Perbesaran peta"
              type="range"
              min=".25"
              max="2.5"
              step=".05"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </label>
          {rows.length > 0 && (
            <button className="outline" onClick={exportMap}>
              Unduh PNG
            </button>
          )}
        </div>
      </div>
      {message && <p role="status">{message}</p>}
      {active && (
        <form
          className="map-controls actions"
          key={active.id + active.updated_at}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            save(
              active,
              Object.fromEntries(
                Object.keys(geometry(active)).map((key) => [
                  key,
                  Number(data.get(key)),
                ]),
              ) as Geometry,
            );
          }}
        >
          {Object.entries(geometry(active)).map(([key, value], i) => (
            <label key={key}>
              {["Posisi X", "Posisi Y", "Lebar", "Tinggi", "Sudut (°)"][i]}
              <input
                required
                type="number"
                name={key}
                defaultValue={value}
                min={i === 2 || i === 3 ? 24 : 0}
                max={i === 4 ? 359 : i >= 2 ? 1200 : 100000}
                step="any"
              />
            </label>
          ))}
          <button className="outline">Simpan tata letak</button>
          <button
            className="outline"
            type="button"
            onClick={() => edit(active)}
          >
            {active.map_object ? "Ubah objek" : "Ubah data unit"}
          </button>
        </form>
      )}
      {!rows.length ? (
        <div className="empty">
          Tambahkan unit pertanian untuk memulai peta.
        </div>
      ) : (
        <div className="map-scroll">
          <div
            className="map-grid"
            style={{ width: width * zoom, height: height * zoom }}
          >
            {positions.map((p) => {
              return (
                <div
                  className={
                    p.row.id === selected ? "map-shape selected" : "map-shape"
                  }
                  key={p.row.id}
                  style={{
                    left: p.x * zoom,
                    top: p.y * zoom,
                    width: p.map_width * zoom,
                    height: p.map_height * zoom,
                    transform: `rotate(${p.rotation}deg)`,
                  }}
                >
                  <button
                    className={
                      p.row.map_object
                        ? p.row.kind === "Batas lahan"
                          ? "map-unit map-boundary"
                          : "map-unit map-object"
                        : "map-unit"
                    }
                    onPointerDown={(e) => down(e, p.row, "move")}
                    onPointerMove={move}
                    onPointerUp={() => end(p.row)}
                    onPointerCancel={cancel}
                    onClick={() => select(p.row.id)}
                  >
                    {p.row.name}
                  </button>
                  {p.row.id === selected && (
                    <>
                      <button
                        type="button"
                        className="map-handle resize"
                        aria-label="Ubah ukuran pada peta"
                        onPointerDown={(e) => down(e, p.row, "resize")}
                        onPointerMove={move}
                        onPointerUp={() => end(p.row)}
                        onPointerCancel={cancel}
                      >
                        ↘
                      </button>
                      <button
                        type="button"
                        className="map-handle rotate"
                        aria-label="Putar unit pada peta"
                        onPointerDown={(e) => down(e, p.row, "rotate")}
                        onPointerMove={move}
                        onPointerUp={() => end(p.row)}
                        onPointerCancel={cancel}
                      >
                        ↻
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
