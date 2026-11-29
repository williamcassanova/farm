"use client";
import { useEffect, useState } from "react";
import { browserClient } from "../lib/supabase";
import type { Row } from "../lib/modules";
import type { Geometry } from "../lib/map";
import FarmMap from "./farm-map";
import { Modal } from "./ui";
const objectKinds = [
  "Batas lahan",
  "Jalur",
  "Drainase",
  "Tandon",
  "Objek lain",
];
type Layout = {
  id: string;
  name: string;
  updated_at: string;
  positions: Record<string, Geometry>;
};
export default function LayoutPicker({
  farm,
  rows,
  online,
  edit,
  save,
}: {
  farm: string;
  rows: Row[];
  online: boolean;
  edit: (row: Row) => void;
  save: (row: Row, shape: Geometry) => void;
}) {
  const [layouts, setLayouts] = useState<Layout[]>([]),
    [id, setId] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [deleting, setDeleting] = useState(false),
    [objects, setObjects] = useState<Row[]>([]),
    [objectEditor, setObjectEditor] = useState<Row | "baru" | null>(null),
    [removeObject, setRemoveObject] = useState(false);
  const current = layouts.find((layout) => layout.id === id);
  useEffect(() => {
    if (!farm || !online) return;
    let live = true;
    void browserClient()
      .from("farm_layouts")
      .select("*")
      .eq("farm_id", farm)
      .order("name")
      .then(({ data, error }) => {
        if (live) {
          setLayouts(data || []);
          if (error) setMessage("Tata letak tidak dapat dimuat.");
        }
      });
    return () => {
      live = false;
    };
  }, [farm, online]);
  useEffect(() => {
    if (!farm || !online) return;
    let live = true;
    let query = browserClient()
      .from("layout_objects")
      .select("*")
      .eq("farm_id", farm);
    query = id ? query.eq("layout_id", id) : query.is("layout_id", null);
    void query.order("name").then(({ data, error }) => {
      if (!live) return;
      if (error) setMessage("Objek peta tidak dapat dimuat.");
      else setObjects(data || []);
    });
    return () => {
      live = false;
    };
  }, [farm, id, online]);
  async function saveObject(
    row: Row | null,
    data: Record<string, unknown>,
    remove = false,
  ) {
    if (busy || !online) return;
    setBusy(true);
    const table = browserClient().from("layout_objects");
    const base = row
      ? (remove ? table.delete() : table.update(data))
          .eq("id", row.id)
          .eq("updated_at", row.updated_at)
      : table.insert({ farm_id: farm, layout_id: id || null, ...data });
    const { data: next, error } = await base.select().maybeSingle();
    if (error || !next)
      setMessage("Objek tidak dapat diubah. Muat ulang peta dan periksa izin.");
    else {
      setObjects((old) =>
        row
          ? remove
            ? old.filter((item) => item.id !== row.id)
            : old.map((item) => (item.id === row.id ? next : item))
          : [...old, next],
      );
      setMessage(remove ? "Objek peta dihapus." : "Objek peta disimpan.");
      setObjectEditor(null);
      setRemoveObject(false);
    }
    setBusy(false);
  }
  async function create(name: string) {
    setBusy(true);
    const { data, error } = await browserClient()
      .from("farm_layouts")
      .insert({ farm_id: farm, name })
      .select()
      .single();
    if (error)
      setMessage(
        "Tata letak tidak dapat disimpan. Gunakan nama yang belum dipakai.",
      );
    else {
      setLayouts((old) => [...old, data]);
      setObjects([]);
      setId(data.id);
      setMessage("Tata letak dibuat.");
    }
    setBusy(false);
  }
  async function remove() {
    if (!current) return;
    setBusy(true);
    const { data, error } = await browserClient()
      .from("farm_layouts")
      .delete()
      .eq("id", current.id)
      .eq("updated_at", current.updated_at)
      .select("id")
      .maybeSingle();
    if (error || !data)
      setMessage(
        "Tata letak tidak dapat dihapus. Muat ulang dan periksa izin.",
      );
    else {
      setLayouts((old) => old.filter((l) => l.id !== current.id));
      setObjects([]);
      setId("");
      setMessage("Tata letak dihapus.");
    }
    setDeleting(false);
    setBusy(false);
  }
  async function store(row: Row, shape: Geometry) {
    if (row.map_object) {
      await saveObject(row, shape);
      return;
    }
    if (!current) {
      save(row, shape);
      return;
    }
    if (busy || !online) return;
    setBusy(true);
    const { data, error } = await browserClient().rpc("save_layout_position", {
      target: current.id,
      unit_id: row.id,
      version: current.updated_at,
      shape,
    });
    if (error || !data?.id) {
      setMessage(
        "Tata letak berubah atau akses ditolak. Posisi terbaru dimuat jika tersedia.",
      );
      const { data: latest } = await browserClient()
        .from("farm_layouts")
        .select("*")
        .eq("id", current.id)
        .maybeSingle();
      if (latest)
        setLayouts((old) => old.map((l) => (l.id === current.id ? latest : l)));
    } else {
      setLayouts((old) => old.map((l) => (l.id === current.id ? data : l)));
      setMessage("Posisi disimpan.");
    }
    setBusy(false);
  }
  return (
    <>
      {farm && (
        <section className="panel padded layout-toolbar">
          <div className="actions">
            <label>
              Tata letak{" "}
              <select
                value={id}
                onChange={(event) => {
                  setObjects([]);
                  setId(event.target.value);
                  setDeleting(false);
                  setMessage("");
                }}
              >
                <option value="">Tata letak utama</option>
                {layouts.map((layout) => (
                  <option key={layout.id} value={layout.id}>
                    {layout.name}
                  </option>
                ))}
              </select>
            </label>
            {current &&
              online &&
              (deleting ? (
                <>
                  <button
                    className="outline danger"
                    disabled={busy}
                    onClick={() => void remove()}
                  >
                    Hapus tata letak beserta objeknya
                  </button>
                  <button
                    className="outline"
                    onClick={() => setDeleting(false)}
                  >
                    Batal
                  </button>
                </>
              ) : (
                <button className="outline" onClick={() => setDeleting(true)}>
                  Hapus tata letak
                </button>
              ))}
            {online && (
              <button
                className="outline"
                disabled={busy}
                onClick={() => {
                  setRemoveObject(false);
                  setObjectEditor("baru");
                }}
              >
                Tambah objek peta
              </button>
            )}
          </div>
          {online && (
            <form
              className="actions"
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const name = String(
                  new FormData(form).get("name") || "",
                ).trim();
                if (name) {
                  void create(name);
                  form.reset();
                }
              }}
            >
              <label>
                Nama tata letak baru
                <input name="name" required maxLength={100} />
              </label>
              <button className="outline" disabled={busy}>
                Buat tata letak
              </button>
            </form>
          )}
          {message && <p role="status">{message}</p>}
        </section>
      )}
      <FarmMap
        key={current?.id || "utama"}
        rows={[
          ...objects.map((row) => ({ ...row, map_object: true })),
          ...rows.map((row) => ({
            ...row,
            ...current?.positions[row.id],
            updated_at: current?.updated_at || row.updated_at,
          })),
        ]}
        edit={(row) => {
          if (row.map_object) {
            setRemoveObject(false);
            setObjectEditor(row);
          } else edit(rows.find((item) => item.id === row.id) || row);
        }}
        save={(row, shape) => void store(row, shape)}
      />
      {objectEditor && (
        <Modal
          title={
            objectEditor === "baru" ? "Tambah objek peta" : "Ubah objek peta"
          }
          close={() => setObjectEditor(null)}
        >
          <form
            className="editor"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void saveObject(objectEditor === "baru" ? null : objectEditor, {
                name: String(form.get("name")).trim(),
                kind: form.get("kind"),
              });
            }}
          >
            <label>
              Nama objek
              <input
                name="name"
                required
                maxLength={100}
                defaultValue={objectEditor === "baru" ? "" : objectEditor.name}
              />
            </label>
            <label>
              Jenis objek
              <select
                name="kind"
                defaultValue={
                  objectEditor === "baru"
                    ? objectKinds[0]
                    : String(objectEditor.kind)
                }
              >
                {objectKinds.map((kind) => (
                  <option key={kind}>{kind}</option>
                ))}
              </select>
            </label>
            {message && <p role="status">{message}</p>}
            <div className="actions">
              <button className="primary" disabled={busy || !online}>
                Simpan objek
              </button>
              {objectEditor !== "baru" &&
                (removeObject ? (
                  <>
                    <button
                      type="button"
                      className="outline danger"
                      disabled={busy || !online}
                      onClick={() => void saveObject(objectEditor, {}, true)}
                    >
                      Konfirmasi hapus objek
                    </button>
                    <button
                      type="button"
                      className="outline"
                      onClick={() => setRemoveObject(false)}
                    >
                      Batal
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="outline"
                    onClick={() => setRemoveObject(true)}
                  >
                    Hapus objek
                  </button>
                ))}
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
