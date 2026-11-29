"use client";
import { AboutFarm } from "./branding";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Boxes,
  Calculator,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  CircleHelp,
  CloudOff,
  Ellipsis,
  Grid2X2,
  LayoutDashboard,
  Leaf,
  List,
  LogIn,
  Map,
  Menu,
  NotebookPen,
  Plus,
  Search,
  Settings,
  Sprout,
  Wallet,
  Wheat,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { browserClient, configured } from "../lib/supabase";
import { modules, relations, type Module, type Row } from "../lib/modules";
import { offline, snapshot, sync } from "../lib/offline";
import Agro from "./calculator";
import Allocation from "./allocation";
import LayoutPicker from "./layout-picker";
import SaleReceipt from "./sale-receipt";
import Attachments, { attachmentModules } from "./attachments";
import SaleOrder from "./sale-order";
import Reports from "./reports";
import Occurrence from "./occurrence";
import SyncQueue from "./sync-queue";
import DeviceSettings from "./device-settings";
import { calendarRange } from "../lib/calendar";
import { Modal, download } from "./ui";

const nav = [
  { id: "beranda", label: "Beranda", icon: LayoutDashboard },
  { id: "farms", label: "Kebun", icon: Leaf },
  { id: "schedules", label: "Kalender", icon: CalendarDays },
  { id: "kalkulator", label: "Kalkulator", icon: Calculator },
  { id: "transactions", label: "Keuangan", icon: Wallet },
  { id: "inventory_items", label: "Inventaris", icon: Boxes },
  { id: "harvests", label: "Panen", icon: Wheat },
  { id: "journal_entries", label: "Jurnal", icon: NotebookPen },
];
const pageSize = 25;
const IDR = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
const fmt = (x: unknown) => new Intl.NumberFormat("id-ID").format(Number(x));
const month = (date = new Date()) =>
  date.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Makassar",
  });
const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Makassar" }).format();
const sections: Module[] = [
  "agricultural_units",
  "crops",
  "planting_cycles",
  "nursery_trays",
  "greenhouse_records",
  "budgets",
  "inventory_movements",
  "customers",
  "sales",
  "formula_definitions",
];
type View = Module | "beranda" | "kalkulator" | "lainnya" | "peta";
type Editor = {
  table: Module;
  row?: Row;
  copy?: boolean;
  bulk?: boolean;
  prefill?: Record<string, unknown>;
};
type Dashboard = {
  farms: number;
  units: number;
  beds: number;
  area: string;
  cycles: number;
  schedules: number;
  expenses: string;
  revenue: string;
};
const empty: Dashboard = {
  farms: 0,
  units: 0,
  beds: 0,
  area: "0",
  cycles: 0,
  schedules: 0,
  expenses: "0",
  revenue: "0",
};
const cash = (value: string) => IDR.format(BigInt(value));
const allowed = (value: string | null): View | undefined =>
  value === "kalender"
    ? "schedules"
    : value &&
        (Object.hasOwn(modules, value) ||
          ["beranda", "kalkulator", "lainnya", "peta"].includes(value))
      ? (value as View)
      : undefined;

export default function Home() {
  const [view, setView] = useState<View>("beranda"),
    [user, setUser] = useState<User | null>(null),
    [farms, setFarms] = useState<Row[]>([]),
    [farm, setFarm] = useState(""),
    [rows, setRows] = useState<Row[]>([]),
    [refs, setRefs] = useState<Partial<Record<Module, Row[]>>>({}),
    [dash, setDash] = useState(empty),
    [archived, setArchived] = useState(false),
    [page, setPage] = useState(0),
    [total, setTotal] = useState(0),
    [search, setSearch] = useState(""),
    [global, setGlobal] = useState(""),
    [globalHits, setGlobalHits] = useState<{ table: Module; row: Row }[]>([]),
    [sort, setSort] = useState("created_at"),
    [grid, setGrid] = useState(false),
    [loading, setLoading] = useState(false),
    [message, setMessage] = useState(""),
    [editor, setEditor] = useState<Editor | null>(null),
    [afterAuth, setAfterAuth] = useState<Editor | null>(null),
    [modal, setModal] = useState<
      | "auth"
      | "push"
      | "install"
      | "about"
      | "farm"
      | "profile"
      | "delete"
      | "navigation"
      | "sync"
      | "report"
      | "sale"
      | null
    >(null),
    [mode, setMode] = useState("login"),
    [busy, setBusy] = useState(false),
    [online, setOnline] = useState(true),
    [pending, setPending] = useState(0),
    [dark, setDark] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [install, setInstall] = useState<Event | null>(null),
    [selectedTray, setSelectedTray] = useState<Row | null>(null),
    [trayStatus, setTrayStatus] = useState("Sudah disemai"),
    [cells, setCells] = useState<Record<string, string>>({}),
    [occurrences, setOccurrences] = useState<Row[]>([]),
    [calendarView, setCalendarView] = useState("Agenda"),
    [calendarDate, setCalendarDate] = useState(""),
    [calendarPage, setCalendarPage] = useState(0),
    [calendarTotal, setCalendarTotal] = useState(0),
    [unitFinance, setUnitFinance] = useState<{
      row: Row;
      expenses: string;
      revenue: string;
    } | null>(null),
    [waiting, setWaiting] = useState<ServiceWorker | null>(null),
    [transferId, setTransferId] = useState(""),
    [allocation, setAllocation] = useState<Row | null>(null),
    [stock, setStock] = useState<
      Record<string, { balance: number; minimum: number }>
    >({}),
    [stockAlerts, setStockAlerts] = useState(0),
    [focusOccurrence, setFocusOccurrence] = useState(""),
    [clock, setClock] = useState(0),
    [attachments, setAttachments] = useState<{
      table: Module;
      row: Row;
    } | null>(null),
    [occurrence, setOccurrence] = useState<Row | null>(null),
    [receipt, setReceipt] = useState<Row | null>(null);
  const requestVersion = useRef(0);

  const go = useCallback((target: View, update = true) => {
    setView(target);
    setPage(0);
    setSearch("");
    setArchived(false);
    setCalendarPage(0);
    setRows([]);
    if (update) {
      const url = new URL(location.href);
      url.searchParams.delete("occurrence");
      url.searchParams.set("view", target);
      history.pushState(null, "", url);
    }
  }, []);
  useEffect(() => {
    const initialize = setTimeout(() => {
      const query = new URLSearchParams(location.search);
      const initial = allowed(query.get("view"));
      if (initial) go(initial, false);
      setFocusOccurrence(query.get("occurrence") || "");
      if (query.get("reset")) {
        setMode("update");
        setModal("auth");
      }
      if (query.get("authError"))
        setMessage("Tautan verifikasi tidak valid atau telah kedaluwarsa.");
      setDark(localStorage.getItem("liam-theme") === "dark");
    }, 0);
    const change = () => setOnline(navigator.onLine),
      pop = () =>
        go(
          allowed(new URLSearchParams(location.search).get("view")) ||
            "beranda",
          false,
        ),
      prompt = (event: Event) => {
        event.preventDefault();
        setInstall(event);
      };
    const statusTimer = setTimeout(() => {
      change();
      setClock(Date.now());
    }, 0);
    const clockTimer = setInterval(() => setClock(Date.now()), 60000);
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    window.addEventListener("popstate", pop);
    window.addEventListener("beforeinstallprompt", prompt);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          if (registration.waiting) setWaiting(registration.waiting);
          registration.addEventListener("updatefound", () => {
            const worker = registration.installing;
            worker?.addEventListener("statechange", () => {
              if (
                worker.state === "installed" &&
                navigator.serviceWorker.controller
              )
                setWaiting(worker);
            });
          });
        })
        .catch(() => {});
    }
    const sub = configured
      ? browserClient().auth.onAuthStateChange((event, session) => {
          if (event === "SIGNED_OUT") {
            void offline.snapshots.clear().catch(() => {});
            requestVersion.current++;
            setFarms([]);
            setRefs({});
            setDash(empty);
            setRows([]);
            setTotal(0);
            setOccurrences([]);
            setGlobalHits([]);
            setStock({});
            setStockAlerts(0);
            setFarm("");
          }
          setUser((old) =>
            old?.id === session?.user?.id ? old : session?.user || null,
          );
        }).data.subscription
      : null;
    return () => {
      clearTimeout(initialize);
      clearTimeout(statusTimer);
      clearInterval(clockTimer);
      sub?.unsubscribe();
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
      window.removeEventListener("popstate", pop);
      window.removeEventListener("beforeinstallprompt", prompt);
    };
  }, [go]);

  const refresh = useCallback(async () => {
    const token = ++requestVersion.current;
    if (!user) {
      setFarms([]);
      setRefs({});
      setDash(empty);
      setOccurrences([]);
      setRows([]);
      setTotal(0);
      return;
    }
    const panelKey = JSON.stringify([
      farm,
      view,
      archived,
      search,
      sort,
      page,
      ...(view === "schedules"
        ? [calendarView, calendarDate, calendarPage]
        : []),
    ]);
    if (!online) {
      const saved = await snapshot<{
        farms: Row[];
        farm: string;
        dash: Dashboard;
        rows: Row[];
        total: number;
        occurrences: Row[];
        calendarTotal?: number;
        refs: Partial<Record<Module, Row[]>>;
      }>(user.id, panelKey).catch(() => undefined);
      const base =
        saved ||
        (await snapshot<{ farms: Row[]; farm: string; dash: Dashboard }>(
          user.id,
          "lastWorkspace",
        ).catch(() => undefined));
      if (token !== requestVersion.current) return;
      if (base) {
        setFarms(base.farms);
        if (!farm) setFarm(base.farm);
        setDash(base.dash);
      }
      if (saved) {
        setRows(saved.rows);
        setTotal(saved.total);
        setOccurrences(saved.occurrences);
        setCalendarTotal(saved.calendarTotal || 0);
        setRefs(saved.refs);
      }
      return;
    }
    const client = browserClient();
    const { data: available, error } = await client
      .from("farms")
      .select("*")
      .is("archived_at", null)
      .order("name");
    if (token !== requestVersion.current) return;
    if (error) {
      setMessage("Kebun tidak dapat dimuat.");
      return;
    }
    setFarms(available || []);
    const active = available?.some((x) => x.id === farm)
      ? farm
      : available?.[0]?.id || "";
    if (active !== farm) setFarm(active);
    const collected = {
      farms: (available || []) as Row[],
      farm: active,
      dash: empty,
      rows: [] as Row[],
      total: 0,
      occurrences: [] as Row[],
      calendarTotal: 0,
      refs: {} as Partial<Record<Module, Row[]>>,
    };
    const jobs: PromiseLike<unknown>[] = [];
    setLoading(true);
    jobs.push(
      client
        .rpc("farm_dashboard", { target: active || null })
        .then(({ data, error }) => {
          if (token !== requestVersion.current) return;
          if (error) setMessage("Ringkasan belum dapat dimuat.");
          else {
            collected.dash = data || empty;
            setDash(collected.dash);
          }
        }),
    );
    const table = Object.hasOwn(modules, view) ? (view as Module) : null;
    if (table && (active || table === "farms")) {
      let q = client.from(table).select("*", { count: "exact" });
      if (table !== "farms") q = q.eq("farm_id", active);
      q = archived
        ? q.not("archived_at", "is", null)
        : q.is("archived_at", null);
      if (search.trim())
        q = q.ilike("name", `%${search.trim().replace(/[%_]/g, "")}%`);
      jobs.push(
        q
          .order(sort, { ascending: sort === "name" })
          .range(page * pageSize, (page + 1) * pageSize - 1)
          .then(({ data, error, count }) => {
            if (token !== requestVersion.current) return;
            if (error) setMessage("Data tidak dapat dimuat.");
            else {
              collected.rows = data || [];
              collected.total = count || 0;
              setRows(collected.rows);
              setTotal(collected.total);
            }
          }),
      );
    } else {
      setRows([]);
      setTotal(0);
    }
    if (active) {
      jobs.push(
        client.rpc("inventory_alerts", { target: active }).then(({ data }) => {
          if (token === requestVersion.current)
            setStockAlerts(Number(data || 0));
        }),
      );
      if (view === "inventory_items")
        jobs.push(
          client
            .from("inventory_balances")
            .select("id,balance,minimum")
            .eq("farm_id", active)
            .limit(1000)
            .then(({ data }) => {
              if (token === requestVersion.current)
                setStock(
                  Object.fromEntries(
                    (data || []).map((x) => [
                      x.id,
                      {
                        balance: Number(x.balance),
                        minimum: Number(x.minimum),
                      },
                    ]),
                  ),
                );
            }),
        );
      const needed = new Set<Module>(
        view === "peta"
          ? ["agricultural_units"]
          : view === "kalkulator"
            ? ["formula_definitions"]
            : [],
      );
      if (selectedTray) needed.add("planting_cycles");
      if (editor)
        for (const f of modules[editor.table].fields) {
          if (f.type && relations[f.type]) needed.add(relations[f.type]);
        }
      jobs.push(
        ...[...needed].map((name) =>
          client
            .from(name)
            .select("*")
            .eq("farm_id", active)
            .is("archived_at", null)
            .order("name")
            .limit(1000)
            .then(({ data }) => {
              if (token !== requestVersion.current) return;
              collected.refs[name] = data || [];
              setRefs((old) => ({ ...old, [name]: data || [] }));
            }),
        ),
      );
      if (view === "schedules") {
        const range = calendarRange(calendarView, calendarDate || today());
        let query = client
          .from("schedule_occurrences")
          .select("*,schedules!inner(name,archived_at)", { count: "exact" })
          .eq("farm_id", active)
          .is("schedules.archived_at", null)
          .gte("effective_at", range.from);
        if (range.until) query = query.lt("effective_at", range.until);
        const base = query
          .order("effective_at")
          .order("id")
          .range(calendarPage * pageSize, (calendarPage + 1) * pageSize - 1);
        const selected = focusOccurrence
          ? client
              .from("schedule_occurrences")
              .select("*,schedules!inner(name,archived_at)")
              .eq("id", focusOccurrence)
              .is("schedules.archived_at", null)
              .maybeSingle()
          : Promise.resolve({ data: null });
        jobs.push(
          Promise.all([base, selected]).then(([list, found]) => {
            if (token !== requestVersion.current) return;
            if (list.error) {
              setMessage("Kejadian kalender tidak dapat dimuat.");
              return;
            }
            collected.calendarTotal = list.count || 0;
            setCalendarTotal(collected.calendarTotal);
            const next = list.data || [];
            if (found.data && !next.some((row) => row.id === found.data.id))
              next.unshift(found.data);
            collected.occurrences = next as unknown as Row[];
            setOccurrences(collected.occurrences);
          }),
        );
      }
    } else {
      setRefs({});
      setOccurrences([]);
    }
    await Promise.all(jobs);
    if (token === requestVersion.current) {
      setLoading(false);
      if (active === farm)
        void snapshot(user.id, panelKey, () => Promise.resolve(collected));
      void snapshot(user.id, "lastWorkspace", () =>
        Promise.resolve({
          farms: collected.farms,
          farm: active,
          dash: collected.dash,
        }),
      );
    }
  }, [
    user,
    farm,
    view,
    archived,
    search,
    sort,
    page,
    editor,
    online,
    selectedTray,
    focusOccurrence,
    calendarView,
    calendarDate,
    calendarPage,
  ]);
  useEffect(() => {
    const timer = setTimeout(() => void refresh(), 120);
    return () => clearTimeout(timer);
  }, [refresh]);
  useEffect(() => {
    if (!user) return;
    void offline.pending
      .where("user")
      .equals(user.id)
      .count()
      .then(setPending)
      .catch(() => {});
  }, [user]);
  useEffect(() => {
    if (!user || !online) return;
    const handle = setTimeout(() => {
      void sync(user.id)
        .then(refresh)
        .catch((e) => setMessage(e.message))
        .finally(() =>
          offline.pending
            .where("user")
            .equals(user.id)
            .count()
            .then(setPending),
        );
    }, 350);
    return () => clearTimeout(handle);
  }, [user, online, refresh]);
  useEffect(() => {
    if (global.trim().length < 2 || !user || !online) return;
    let live = true;
    const timer = setTimeout(async () => {
      const pattern = `%${global.trim().replace(/[%_]/g, "")}%`;
      const found = await Promise.all(
        (
          [
            "farms",
            "agricultural_units",
            "crops",
            "schedules",
            "journal_entries",
          ] as Module[]
        ).map(async (table) => {
          let query = browserClient()
            .from(table)
            .select("*")
            .is("archived_at", null)
            .ilike("name", pattern)
            .limit(4);
          if (table !== "farms" && farm) query = query.eq("farm_id", farm);
          const { data } = await query;
          return (data || []).map((row) => ({ table, row: row as Row }));
        }),
      );
      if (live) setGlobalHits(found.flat());
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [global, user, online, farm]);

  function start(next: Editor) {
    if (next.table === "sales" && !next.row && user && farm && online) {
      setMessage("");
      setModal("sale");
      return;
    }
    setMessage("");
    if (!user) {
      setAfterAuth(next);
      setMode("login");
      setModal("auth");
      return;
    }
    if (next.table !== "farms" && !farm) {
      setMessage("Buat kebun terlebih dahulu.");
      setEditor({ table: "farms" });
      return;
    }
    setEditor(next);
  }
  async function mutate(payload: Record<string, unknown>, onDone?: () => void) {
    setBusy(true);
    setMessage("");
    try {
      if (!online) {
        if (
          !user ||
          payload.archive !== undefined ||
          payload.count ||
          ![
            "journal_entries",
            "transactions",
            "harvests",
            "schedule_occurrences",
          ].includes(String(payload.table))
        )
          throw new Error("Perubahan ini memerlukan internet.");
        const id = crypto.randomUUID();
        await offline.pending.add({
          id,
          user: user.id,
          created: Date.now(),
          payload: { ...payload, id: payload.id || id },
        });
        setPending(await offline.pending.where("user").equals(user.id).count());
        setMessage(
          "Perubahan disimpan di perangkat dan menunggu sinkronisasi.",
        );
      } else {
        const response = await fetch("/api/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Penyimpanan gagal.");
        setMessage("Perubahan tersimpan.");
      }
      onDone?.();
      await refresh();
    } catch (e) {
      setMessage(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Penyimpanan gagal. Periksa koneksi dan coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(
      modules[editor.table].fields.map((field) => {
        const value = String(form.get(field.key) || "");
        return [
          field.key,
          !value
            ? null
            : field.type === "number" || field.type === "integer"
              ? Number(value)
              : field.type === "datetime-local"
                ? `${value}:00+08:00`
                : value,
        ];
      }),
    );
    const editing = editor.row && !editor.copy;
    void mutate(
      {
        table: editor.table,
        data,
        farm: farm || undefined,
        id: editing ? editor.row?.id : undefined,
        version: editing ? editor.row?.updated_at : undefined,
        count: editor.bulk ? Number(form.get("count")) : undefined,
      },
      () => {
        if (editor.table === "farms") go("farms");
        setEditor(null);
      },
    );
  }
  async function auth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!configured) {
      setMessage(
        "Hubungkan Supabase untuk menggunakan akun dan penyimpanan awan.",
      );
      return;
    }
    setBusy(true);
    try {
      const f = new FormData(event.currentTarget),
        email = String(f.get("email") || ""),
        password = String(f.get("password") || ""),
        client = browserClient(),
        callback = `${location.origin}/auth/callback`;
      if (mode === "reset") {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: callback + "?mode=reset",
        });
        if (error) throw error;
        setMessage("Periksa email untuk mengatur ulang kata sandi.");
      } else if (mode === "update") {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        setMessage("Kata sandi diperbarui.");
        history.replaceState(null, "", "/");
      } else if (mode === "register") {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callback },
        });
        if (error) throw error;
        if (!data.session)
          setMessage("Periksa email untuk memverifikasi akun.");
      } else {
        const { error } = await client.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        if (afterAuth) {
          if (afterAuth.table === "farms" || farm) setEditor(afterAuth);
          else setEditor({ table: "farms" });
        }
      }
      setModal(null);
      setAfterAuth(null);
    } catch (e) {
      const code = (e as { code?: string })?.code;
      const errors: Record<string, string> = {
        invalid_credentials: "Email atau kata sandi salah.",
        email_not_confirmed: "Konfirmasikan alamat email sebelum masuk.",
        user_already_exists: "Alamat email sudah terdaftar.",
        weak_password: "Gunakan kata sandi yang lebih kuat.",
        over_email_send_rate_limit:
          "Terlalu banyak email. Tunggu sebentar dan coba lagi.",
      };
      setMessage(
        errors[code || ""] ||
          "Autentikasi gagal. Periksa data dan koneksi Anda.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function push(action: string) {
    setBusy(true);
    try {
      if (!user) throw new Error("Masuk untuk mengelola notifikasi.");
      if (
        !("PushManager" in window) ||
        !("serviceWorker" in navigator) ||
        !("Notification" in window)
      )
        throw new Error(
          "Web Push tidak tersedia. Di iOS, buka aplikasi dari Layar Utama.",
        );
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration?.active)
        throw new Error("Muat ulang setelah pekerja latar aplikasi aktif.");
      let sub = await registration.pushManager.getSubscription();
      if (action === "enable") {
        const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (!vapid) throw new Error("Kunci VAPID belum dikonfigurasi.");
        if ((await Notification.requestPermission()) !== "granted")
          throw new Error("Izin notifikasi tidak diberikan.");
        const decoded = Uint8Array.from(
          atob(
            vapid
              .replace(/_/g, "/")
              .replace(/-/g, "+")
              .padEnd(Math.ceil(vapid.length / 4) * 4, "="),
          ),
          (c) => c.charCodeAt(0),
        );
        sub =
          sub ||
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: decoded,
          }));
      }
      if (!sub)
        throw new Error(
          "Aktifkan notifikasi pada perangkat ini terlebih dahulu.",
        );
      const response = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, subscription: sub.toJSON() }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      if (action === "disable") await sub.unsubscribe();
      setMessage(
        action === "test"
          ? "Permintaan notifikasi uji diterima layanan push."
          : action === "enable"
            ? "Notifikasi perangkat diaktifkan."
            : "Notifikasi perangkat dinonaktifkan.",
      );
    } catch (e) {
      setMessage(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Permintaan gagal. Periksa koneksi dan pengaturan perangkat.",
      );
    } finally {
      setBusy(false);
    }
  }
  const selected = farmed(farms, farm),
    table = Object.hasOwn(modules, view) ? (view as Module) : null,
    darkTheme = dark ? "dark" : "";
  const date = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Makassar",
  });
  const name = user?.user_metadata?.full_name || user?.email?.split("@")[0];
  const title =
    view === "beranda"
      ? "Ringkasan Kebun"
      : view === "kalkulator"
        ? "Kalkulator Pertanian"
        : view === "peta"
          ? "Peta Kebun"
          : view === "lainnya"
            ? "Menu Lainnya"
            : table
              ? modules[table].label
              : "";
  const drawer = (
    <>
      {sections.map((section) => (
        <button className="outline" key={section} onClick={() => go(section)}>
          {modules[section].label}
          <ChevronRight size={16} />
        </button>
      ))}
      <button className="outline" onClick={() => go("peta")}>
        Peta kebun <Map size={16} />
      </button>
    </>
  );
  return (
    <div className={`app ${darkTheme} ${collapsed ? "collapsed" : ""}`}>
      <aside className="sidebar">
        <button className="brand" onClick={() => go("beranda")}>
          <span className="brand-mark">
            <img src="/icons/brand.svg" alt="" width={41} height={41} />
          </span>
          <span>
            <b>LIAM FARM</b>
            <small>RUANG KERJA TANI</small>
          </span>
        </button>
        <button className="farm-switch" onClick={() => setModal("farm")}>
          <span className="switch-icon">
            <Leaf size={17} />
          </span>
          <span>
            <b>{selected?.name || "Kebun Saya"}</b>
            <small>{(selected?.location as string) || "Ruang kerja"}</small>
          </span>
          <ChevronsUpDown size={14} />
        </button>
        <span className="nav-label">RUANG KERJA</span>
        <nav>
          {nav.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={view === id ? "nav-item active" : "nav-item"}
              onClick={() => go(id as View)}
            >
              <Icon size={18} />
              <span>{label}</span>
              {view === id && <i />}
            </button>
          ))}
        </nav>
        <span className="nav-label second">PREFERENSI</span>
        <nav>
          <button
            className={view === "lainnya" ? "nav-item active" : "nav-item"}
            onClick={() => go("lainnya")}
          >
            <Settings size={18} />
            <span>Pengaturan</span>
          </button>
          <button className="nav-item" onClick={() => setModal("install")}>
            <CircleHelp size={18} />
            <span>Bantuan aplikasi</span>
          </button>
        </nav>
        <div className="sidebar-foot">
          <span className="avatar">
            {name?.slice(0, 2).toUpperCase() || "LF"}
          </span>
          <span>
            <b>{name || "Akun Saya"}</b>
            <small>{user ? "Akun LIAM FARM" : "Belum masuk"}</small>
          </span>
          <button
            className="icon"
            aria-label="Pengaturan akun"
            onClick={() => {
              if (user) go("lainnya");
              else setModal("auth");
            }}
          >
            <Ellipsis size={18} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="crumb">
            <button
              className="icon collapse"
              aria-label="Ubah ukuran navigasi"
              onClick={() => setCollapsed(!collapsed)}
            >
              <Menu size={18} />
            </button>
            <button
              className="mobile-brand"
              aria-label="Buka menu navigasi"
              onClick={() => setModal("navigation")}
            >
              <Menu size={21} /> <img src="/icons/brand.svg" alt="" width={28} height={28} /> LIAM FARM
            </button>
            <span>Ruang kerja</span>
            <ChevronRight size={14} />
            <b>{view === "beranda" ? "Beranda" : title}</b>
          </div>
          <div className="top-actions">
            <div className="global-search">
              <label className="search">
                <Search size={17} />
                <input
                  aria-label="Cari di ruang kerja"
                  placeholder="Cari di ruang kerja..."
                  value={global}
                  onChange={(e) => setGlobal(e.target.value)}
                />
              </label>
              {global.trim().length >= 2 && (
                <div className="search-pop">
                  {!user ? (
                    <button
                      onClick={() => {
                        setGlobal("");
                        setModal("auth");
                      }}
                    >
                      Masuk untuk mencari catatan
                    </button>
                  ) : globalHits.length ? (
                    globalHits.map(({ table, row }) => (
                      <button
                        key={row.id}
                        onClick={() => {
                          setGlobal("");
                          if (row.farm_id) setFarm(row.farm_id);
                          go(table);
                          start({ table, row });
                        }}
                      >
                        {row.name}
                        <small>{modules[table].label}</small>
                      </button>
                    ))
                  ) : (
                    <p>Belum ada hasil.</p>
                  )}
                </div>
              )}
            </div>
            <button
              className="icon bell"
              aria-label="Notifikasi"
              onClick={() => setModal("push")}
            >
              <Bell size={19} />
            </button>
            <button
              className="avatar top-avatar"
              aria-label={user ? "Pengaturan akun" : "Masuk"}
              onClick={() => (user ? go("lainnya") : setModal("auth"))}
            >
              {name?.slice(0, 2).toUpperCase() || "LF"}
            </button>
          </div>
        </header>
        <main>
          {waiting && (
            <div className="notice">
              Pembaruan aplikasi tersedia.
              <button
                className="outline"
                onClick={() => {
                  navigator.serviceWorker.addEventListener(
                    "controllerchange",
                    () => location.reload(),
                    { once: true },
                  );
                  waiting.postMessage("LIAM_ACTIVATE");
                }}
              >
                Muat pembaruan
              </button>
            </div>
          )}
          {!online && (
            <div className="notice">
              <CloudOff size={17} /> Anda sedang tanpa koneksi.{" "}
              {pending > 0 && `${pending} perubahan menunggu.`}
            </div>
          )}
          {message && !editor && !modal && !selectedTray && (
            <div className="notice" role="status">
              {message}
              <button className="text-button" onClick={() => setMessage("")}>
                Tutup
              </button>
            </div>
          )}
          <div className="page-head">
            <div>
              <div className="eyebrow">
                <span />{" "}
                {view === "beranda"
                  ? "DASBOR PERTANIAN"
                  : selected?.name || "RUANG KERJA"}
              </div>
              <h1>{title}</h1>
              <p>
                {view === "beranda"
                  ? "Pantau aktivitas dan kinerja kebun Anda dalam satu tempat."
                  : view === "kalkulator"
                    ? "Hitung kebutuhan lahan, benih, air, dan biaya produksi."
                    : view === "schedules"
                      ? "Rencanakan dan pantau kegiatan pertanian Anda."
                      : selected?.name || "Kelola catatan pertanian Anda."}
              </p>
            </div>
            {view === "beranda" ? (
              <div className="date-chip">
                <CalendarDays size={16} />
                {date}
              </div>
            ) : table ? (
              <button className="primary" onClick={() => start({ table })}>
                <Plus size={18} /> Tambah{" "}
                {modules[table].singular.toLowerCase()}
              </button>
            ) : null}
          </div>
          {view === "beranda" && (
            <>
              <section className="hero">
                <div>
                  <h2>
                    {name
                      ? `Selamat datang, ${name}!`
                      : "Selamat datang di LIAM FARM!"}
                  </h2>
                  <p>
                    Kelola lahan, rencanakan musim tanam, dan pantau hasil kebun
                    Anda.
                  </p>
                  <button
                    className="hero-button"
                    onClick={() =>
                      selected
                        ? go("agricultural_units")
                        : start({ table: "farms" })
                    }
                  >
                    {selected ? "Lihat unit pertanian" : "Buat kebun pertama"}
                    <ArrowRight size={17} />
                  </button>
                </div>
              </section>
              <section className="metrics">
                {[
                  {
                    label: "Total Kebun",
                    value: fmt(dash.farms),
                    hint: "Kebun aktif",
                    icon: Leaf,
                    theme: "green",
                    target: "farms",
                  },
                  {
                    label: "Unit Pertanian",
                    value: fmt(dash.units),
                    hint: `${fmt(dash.beds)} bedengan aktif`,
                    icon: Grid2X2,
                    theme: "yellow",
                    target: "agricultural_units",
                  },
                  {
                    label: "Luas Produktif",
                    value: `${fmt(dash.area)} m²`,
                    hint: "Luas unit aktif",
                    icon: Map,
                    theme: "blue",
                    target: "peta",
                  },
                  {
                    label: "Siklus Tanam Aktif",
                    value: fmt(dash.cycles),
                    hint: "Siklus yang berjalan",
                    icon: Sprout,
                    theme: "peach",
                    target: "planting_cycles",
                  },
                ].map(({ label, value, hint, icon: Icon, theme, target }) => (
                  <button
                    key={label}
                    className="panel metric"
                    onClick={() => go(target as View)}
                  >
                    <div className="metric-top">
                      <span className={`tile-icon ${theme}`}>
                        <Icon size={19} />
                      </span>
                      <ArrowUpRight size={16} />
                    </div>
                    <span>{label}</span>
                    <strong>{value}</strong>
                    <small>{hint}</small>
                  </button>
                ))}
              </section>
              {stockAlerts > 0 && (
                <div className="notice">
                  <span>
                    {stockAlerts} barang berada pada atau di bawah stok minimum.
                  </span>
                  <button
                    className="outline"
                    onClick={() => go("inventory_items")}
                  >
                    Buka inventaris
                  </button>
                </div>
              )}
              <div className="dash-bottom">
                <section className="panel finance">
                  <div className="panel-head">
                    <div>
                      <h3>Ringkasan Keuangan</h3>
                      <p>Arus kas · {month()}</p>
                    </div>
                    <button
                      className="outline"
                      onClick={() => go("transactions")}
                    >
                      Lihat detail <ArrowRight size={15} />
                    </button>
                  </div>
                  <div className="finance-grid">
                    <div>
                      <span>
                        <ArrowDownLeft size={15} /> Pemasukan
                      </span>
                      <b>{cash(dash.revenue)}</b>
                    </div>
                    <div>
                      <span>
                        <ArrowUpRight size={15} /> Pengeluaran
                      </span>
                      <b>{cash(dash.expenses)}</b>
                    </div>
                    <div>
                      <span>
                        <Activity size={15} /> Laba bersih
                      </span>
                      <b>
                        {IDR.format(
                          BigInt(dash.revenue) - BigInt(dash.expenses),
                        )}
                      </b>
                    </div>
                  </div>
                  {dash.revenue === "0" && dash.expenses === "0" ? (
                    <div className="chart-empty">
                      <Wallet size={19} /> Belum ada transaksi bulan ini.
                    </div>
                  ) : (
                    <div
                      className="finance-bars"
                      aria-label="Perbandingan arus kas"
                    >
                      {[dash.revenue, dash.expenses].map((value, i) => (
                        <div
                          key={i}
                          style={{
                            width: `${(Number(value) / Math.max(1, Number(dash.revenue), Number(dash.expenses))) * 100}%`,
                          }}
                        />
                      ))}
                    </div>
                  )}
                </section>
                <section className="panel agenda">
                  <div className="panel-head">
                    <div>
                      <h3>Agenda Mendatang</h3>
                      <p>Aktivitas pertanian terjadwal</p>
                    </div>
                    <button
                      className="icon"
                      aria-label="Buka kalender"
                      onClick={() => go("schedules")}
                    >
                      <ArrowRight size={19} />
                    </button>
                  </div>
                  <div className="agenda-body">
                    <span className="tile-icon green">
                      <CalendarDays size={23} />
                    </span>
                    <b>
                      {dash.schedules
                        ? `${dash.schedules} kegiatan terjadwal`
                        : "Belum ada agenda"}
                    </b>
                    <p>
                      {dash.schedules
                        ? "Buka kalender untuk melihat kegiatan."
                        : "Tambahkan jadwal kegiatan kebun Anda."}
                    </p>
                    <button
                      className="text-button"
                      onClick={() =>
                        dash.schedules
                          ? go("schedules")
                          : start({ table: "schedules" })
                      }
                    >
                      {dash.schedules ? "Lihat agenda" : "Tambah jadwal"}
                      <Plus size={15} />
                    </button>
                  </div>
                </section>
              </div>
            </>
          )}
          {view === "kalkulator" && (
            <Agro
              custom={refs.formula_definitions || []}
              canApply={Boolean(user && farm)}
              apply={(population) =>
                start({ table: "planting_cycles", prefill: { population } })
              }
            />
          )}
          {view === "lainnya" && (
            <>
              <section className="panel padded">
                <h3>Modul pertanian</h3>
                <div className="module-grid">{drawer}</div>
              </section>
              <section className="panel padded settings">
                <h3>Pengaturan aplikasi</h3>
                <button className="outline" onClick={() => setModal("about")}>Tentang LIAM FARM</button>
                <div className="module-grid">
                  <button
                    className="outline"
                    onClick={() => {
                      setDark(!dark);
                      localStorage.setItem(
                        "liam-theme",
                        dark ? "light" : "dark",
                      );
                    }}
                  >
                    Tema {dark ? "terang" : "gelap"}
                  </button>
                  <button
                    className="outline"
                    onClick={() => setModal("install")}
                  >
                    Instal aplikasi
                  </button>
                  <button className="outline" onClick={() => setModal("push")}>
                    Notifikasi
                  </button>
                  {user && (
                    <>
                      <button
                        className="outline"
                        onClick={() => setModal("sync")}
                      >
                        Antrean sinkronisasi ({pending})
                      </button>
                      <button
                        className="outline"
                        onClick={() => {
                          setMessage("");
                          setModal("profile");
                        }}
                      >
                        Ubah profil
                      </button>
                      <button
                        className="outline"
                        onClick={() => void exportAccount(setMessage)}
                      >
                        Ekspor data akun
                      </button>
                      <button
                        className="outline danger"
                        onClick={() => {
                          setMessage("");
                          setModal("delete");
                        }}
                      >
                        Hapus akun
                      </button>
                      <button
                        className="outline"
                        onClick={() => {
                          setMessage("");
                          setMode("update");
                          setModal("auth");
                        }}
                      >
                        Ubah kata sandi
                      </button>
                    </>
                  )}
                  <button
                    className="outline"
                    onClick={() => {
                      if (user) {
                        void disconnectDevice()
                          .then(() => browserClient().auth.signOut())
                          .then(({ error }) => {
                            if (error) setMessage("Keluar gagal.");
                            else {
                              setFarm("");
                              setUser(null);
                              setPending(0);
                              go("beranda");
                            }
                          });
                      } else {
                        setMode("login");
                        setModal("auth");
                      }
                    }}
                  >
                    {user ? "Keluar" : "Masuk"}
                  </button>
                </div>
              </section>
            </>
          )}
          {view === "peta" && (
            <LayoutPicker
              key={farm}
              farm={farm}
              online={online}
              rows={refs.agricultural_units || []}
              edit={(row) => start({ table: "agricultural_units", row })}
              save={(row, geometry) =>
                void mutate({
                  table: "agricultural_units",
                  id: row.id,
                  version: row.updated_at,
                  data: { ...row, ...geometry },
                })
              }
            />
          )}
          {table && (
            <>
              {table === "farms" && (
                <div className="section-actions">
                  <button
                    className="outline"
                    onClick={() => go("agricultural_units")}
                  >
                    <Grid2X2 size={16} /> Unit pertanian
                  </button>
                  <button className="outline" onClick={() => go("peta")}>
                    <Map size={16} /> Peta kebun
                  </button>
                  <button
                    className="outline"
                    onClick={() => go("planting_cycles")}
                  >
                    <Sprout size={16} /> Siklus tanam
                  </button>
                </div>
              )}
              {table === "transactions" && user && farm && online && (
                <div className="section-actions">
                  <button
                    className="outline"
                    onClick={() => setModal("report")}
                  >
                    Laporan XLSX dan PDF
                  </button>
                </div>
              )}
              {table === "transactions" && (
                <div className="section-actions">
                  <button className="outline" onClick={() => go("budgets")}>
                    Anggaran
                  </button>
                  <button className="outline" onClick={() => go("sales")}>
                    Penjualan
                  </button>
                  <button
                    className="outline"
                    disabled={!rows.length}
                    onClick={() => {
                      const keys = [
                        "name",
                        "kind",
                        "category",
                        "amount",
                        "date",
                        "status",
                      ];
                      const escape = (x: unknown) =>
                        `"${String(x ?? "")
                          .replace(/^[=+\-@\t\r]/, "'$&")
                          .replaceAll('"', '""')}"`;
                      download(
                        "transaksi-halaman.csv",
                        [
                          keys.join(","),
                          ...rows.map((r) =>
                            keys.map((k) => escape(r[k])).join(","),
                          ),
                        ].join("\r\n"),
                        "text/csv",
                      );
                    }}
                  >
                    Ekspor halaman CSV
                  </button>
                </div>
              )}
              {table === "inventory_items" && (
                <div className="section-actions">
                  <button
                    className="outline"
                    onClick={() => go("inventory_movements")}
                  >
                    Pergerakan stok
                  </button>
                </div>
              )}
              {table === "schedules" && (
                <section className="panel padded occurrences">
                  <div className="panel-head">
                    <h3>Kejadian kalender</h3>
                    <div className="actions">
                      <label>
                        Tanggal acuan{" "}
                        <input
                          type="date"
                          value={calendarDate}
                          onChange={(e) => {
                            setCalendarDate(e.target.value);
                            setCalendarPage(0);
                          }}
                        />
                      </label>
                      <select
                        aria-label="Tampilan kalender"
                        value={calendarView}
                        onChange={(e) => {
                          setCalendarView(e.target.value);
                          setCalendarPage(0);
                        }}
                      >
                        {["Agenda", "Harian", "Mingguan", "Bulanan"].map(
                          (x) => (
                            <option key={x}>{x}</option>
                          ),
                        )}
                      </select>
                    </div>
                  </div>
                  {occurrences.map((row) => (
                    <div
                      className={
                        row.id === focusOccurrence
                          ? "occurrence focused"
                          : "occurrence"
                      }
                      key={row.id}
                    >
                      <span>
                        <b>
                          {String(row.custom_title || "") ||
                            (row.schedules as { name: string } | null)?.name ||
                            "Kegiatan"}
                        </b>
                        <small>
                          {new Date(
                            String(row.effective_at || row.starts_at),
                          ).toLocaleString("id-ID", {
                            timeZone: "Asia/Makassar",
                          })}{" "}
                          ·{" "}
                          {row.status === "Terjadwal" &&
                          Date.parse(
                            String(row.effective_at || row.starts_at),
                          ) < clock
                            ? "Terlambat"
                            : String(row.status)}
                        </small>
                      </span>
                      <div className="actions">
                        <button
                          className="outline"
                          onClick={() => {
                            setMessage("");
                            setOccurrence(row);
                          }}
                        >
                          Ubah kejadian
                        </button>
                      </div>
                      {row.status === "Terjadwal" && (
                        <div className="actions">
                          {["Selesai", "Dilewati"].map((status) => (
                            <button
                              key={status}
                              className="outline"
                              disabled={busy}
                              onClick={() =>
                                void mutate({
                                  table: "schedule_occurrences",
                                  id: row.id,
                                  version: row.updated_at,
                                  data: { status },
                                })
                              }
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {!occurrences.length && (
                    <p>Belum ada kejadian pada tampilan ini.</p>
                  )}
                  {calendarTotal > pageSize && (
                    <div className="pagination">
                      <button
                        className="outline"
                        disabled={!calendarPage}
                        onClick={() => setCalendarPage((p) => p - 1)}
                      >
                        Kejadian sebelumnya
                      </button>
                      <span>
                        Halaman {calendarPage + 1} dari{" "}
                        {Math.ceil(calendarTotal / pageSize)}
                      </span>
                      <button
                        className="outline"
                        disabled={
                          (calendarPage + 1) * pageSize >= calendarTotal
                        }
                        onClick={() => setCalendarPage((p) => p + 1)}
                      >
                        Kejadian berikutnya
                      </button>
                    </div>
                  )}
                </section>
              )}
              <section className="panel record-panel">
                <div className="record-tools">
                  <label className="search">
                    <Search size={17} />
                    <input
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(0);
                      }}
                      placeholder={`Cari ${modules[table].singular.toLowerCase()}...`}
                    />
                  </label>
                  <div className="actions">
                    <select
                      aria-label="Urutkan"
                      value={sort}
                      onChange={(e) => {
                        setSort(e.target.value);
                        setPage(0);
                      }}
                    >
                      <option value="created_at">Terbaru</option>
                      <option value="name">Nama A–Z</option>
                    </select>
                    <button
                      className="outline"
                      aria-pressed={archived}
                      onClick={() => {
                        setArchived(!archived);
                        setPage(0);
                      }}
                    >
                      {archived ? "Lihat aktif" : "Arsip"}
                    </button>
                    {table === "agricultural_units" && (
                      <>
                        <button
                          className="icon"
                          aria-label={
                            grid ? "Tampilan daftar" : "Tampilan kisi"
                          }
                          onClick={() => setGrid(!grid)}
                        >
                          {grid ? <List size={18} /> : <Grid2X2 size={18} />}
                        </button>
                        <button
                          className="outline"
                          onClick={() => start({ table, bulk: true })}
                        >
                          Buat massal
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {loading && !rows.length ? (
                  <div className="empty">Memuat data…</div>
                ) : rows.length ? (
                  <div
                    className={
                      grid && table === "agricultural_units"
                        ? "record-grid"
                        : "record-list"
                    }
                  >
                    {rows.map((row) => (
                      <article className="record" key={row.id}>
                        <div>
                          <b>{row.name}</b>
                          <small>
                            {row.kind
                              ? row.kind === "Greenhouse"
                                ? "Rumah kaca"
                                : String(row.kind)
                              : row.date
                                ? String(row.date).slice(0, 10)
                                : row.location
                                  ? String(row.location)
                                  : ""}
                            {row.amount !== undefined
                              ? ` · ${IDR.format(Number(row.amount))}`
                              : ""}
                            {table === "inventory_items" && stock[row.id]
                              ? ` · Stok ${fmt(stock[row.id].balance)} ${row.measure}${stock[row.id].balance <= stock[row.id].minimum ? " · Stok minimum" : ""}`
                              : ""}
                          </small>
                        </div>
                        <div className="actions">
                          {table === "farms" && !archived && (
                            <button
                              className="outline"
                              onClick={() => {
                                setFarm(row.id);
                                go("agricultural_units");
                              }}
                            >
                              Buka
                            </button>
                          )}
                          {table === "nursery_trays" && !archived && (
                            <button
                              className="outline"
                              onClick={() => {
                                setCells(
                                  (row.cells || {}) as Record<string, string>,
                                );
                                setTransferId(crypto.randomUUID());
                                setSelectedTray(row);
                              }}
                            >
                              Lihat sel
                            </button>
                          )}
                          {table === "sales" &&
                            Boolean(row.order_id) &&
                            online && (
                              <button
                                className="outline"
                                onClick={() => setReceipt(row)}
                              >
                                Rincian penjualan
                              </button>
                            )}
                          {!archived &&
                            !(table === "sales" && row.order_id) && (
                              <button
                                className="outline"
                                onClick={() => start({ table, row })}
                              >
                                Ubah
                              </button>
                            )}
                          {user &&
                            online &&
                            attachmentModules.includes(table) && (
                              <button
                                className="outline"
                                onClick={() => setAttachments({ table, row })}
                              >
                                Lampiran
                              </button>
                            )}
                          {table === "transactions" &&
                            !archived &&
                            row.kind === "Pengeluaran" &&
                            !row.unit_id &&
                            !row.cycle_id && (
                              <button
                                className="outline"
                                onClick={() => setAllocation(row)}
                              >
                                Alokasi
                              </button>
                            )}
                          {table === "agricultural_units" && (
                            <button
                              className="outline"
                              onClick={() =>
                                void browserClient()
                                  .rpc("unit_finances", { target: row.id })
                                  .then(({ data, error }) => {
                                    if (error)
                                      setMessage(
                                        "Keuangan unit tidak dapat dimuat.",
                                      );
                                    else setUnitFinance({ row, ...data });
                                  })
                              }
                            >
                              Keuangan unit
                            </button>
                          )}
                          {table === "agricultural_units" && !archived && (
                            <button
                              className="outline"
                              onClick={() => start({ table, row, copy: true })}
                            >
                              Duplikat
                            </button>
                          )}
                          {!(table === "sales" && row.order_id) && (
                            <button
                              className="outline"
                              onClick={() =>
                                void mutate({
                                  table,
                                  id: row.id,
                                  version: row.updated_at,
                                  archive: !archived,
                                  data: {},
                                })
                              }
                            >
                              {archived ? "Pulihkan" : "Arsipkan"}
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="empty">
                    <span className="tile-icon green">
                      <Sprout size={23} />
                    </span>
                    <h3>
                      {archived
                        ? "Tidak ada arsip"
                        : search
                          ? "Tidak ada hasil"
                          : `Belum ada ${modules[table].singular.toLowerCase()}`}
                    </h3>
                    <p>
                      {!user
                        ? "Masuk untuk menambahkan dan menyimpan catatan."
                        : !farm && table !== "farms"
                          ? "Buat kebun untuk mulai menyimpan catatan."
                          : "Catatan yang sesuai akan muncul di sini."}
                    </p>
                    {!archived && !search && (
                      <button
                        className="primary"
                        onClick={() => start({ table })}
                      >
                        <Plus size={16} /> Tambah{" "}
                        {modules[table].singular.toLowerCase()}
                      </button>
                    )}
                  </div>
                )}
                {total > pageSize && (
                  <div className="pagination">
                    <button
                      className="icon"
                      aria-label="Halaman sebelumnya"
                      disabled={!page}
                      onClick={() => setPage(page - 1)}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <span>
                      Halaman {page + 1} dari {Math.ceil(total / pageSize)}
                    </span>
                    <button
                      className="icon"
                      aria-label="Halaman berikutnya"
                      disabled={(page + 1) * pageSize >= total}
                      onClick={() => setPage(page + 1)}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                )}
              </section>
            </>
          )}
          <footer>
            <span>
              <button className="lf-credit" onClick={() => setModal("about")}>LIAM FARM · Jimi Saputra</button>
            </span>
            <span>Asia/Makassar · WITA</span>
          </footer>
        </main>
      </div>
      <nav className="mobile-nav">
        {[
          ...nav.slice(0, 4),
          { id: "lainnya", label: "Lainnya", icon: Ellipsis },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            aria-current={view === id ? "page" : undefined}
            className={view === id ? "active" : ""}
            onClick={() => go(id as View)}
          >
            <Icon size={21} />
            {label}
          </button>
        ))}
      </nav>
      {modal === "about" && <Modal title="Tentang aplikasi" close={() => setModal(null)}><AboutFarm /></Modal>}
      {modal === "navigation" && (
        <Modal title="Navigasi LIAM FARM" close={() => setModal(null)}>
          <nav className="navigation-drawer">
            {[
              ...nav,
              { id: "lainnya", label: "Pengaturan", icon: Settings },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className="nav-item"
                onClick={() => {
                  setModal(null);
                  go(id as View);
                }}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </nav>
        </Modal>
      )}
      {modal === "report" && farm && (
        <Reports
          farm={farm}
          name={selected?.name || "Kebun"}
          close={() => setModal(null)}
        />
      )}
      {modal === "sale" && farm && (
        <SaleOrder
          farm={farm}
          close={() => setModal(null)}
          done={() => {
            setModal(null);
            setMessage("Penjualan dan pengurangan stok disimpan.");
            void refresh();
          }}
        />
      )}
      {modal === "sync" && user && (
        <SyncQueue
          user={user.id}
          online={online}
          close={() => setModal(null)}
          updated={() => {
            void offline.pending
              .where("user")
              .equals(user.id)
              .count()
              .then(setPending);
            void refresh();
          }}
        />
      )}
      {receipt && (
        <SaleReceipt
          row={receipt}
          close={() => setReceipt(null)}
          updated={() => void refresh()}
        />
      )}
      {attachments && (
        <Attachments {...attachments} close={() => setAttachments(null)} />
      )}
      {occurrence && (
        <>
          <Occurrence
            row={occurrence}
            close={() => setOccurrence(null)}
            message={message}
            save={async (data) => {
              await mutate(
                {
                  table: "schedule_occurrences",
                  id: occurrence.id,
                  version: occurrence.updated_at,
                  data,
                },
                () => setOccurrence(null),
              );
            }}
          />
        </>
      )}
      {modal === "auth" && (
        <Modal
          title={
            mode === "register"
              ? "Daftar akun"
              : mode === "reset"
                ? "Atur ulang kata sandi"
                : mode === "update"
                  ? "Kata sandi baru"
                  : "Masuk ke LIAM FARM"
          }
          close={() => setModal(null)}
        >
          <form className="editor" onSubmit={auth}>
            {mode !== "update" && (
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                />
              </label>
            )}
            {mode !== "reset" && (
              <label>
                Kata sandi
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                />
              </label>
            )}
            {!configured && (
              <p className="muted">
                Akun memerlukan koneksi Supabase. Kalkulator dapat digunakan
                sekarang.
              </p>
            )}
            {message && <p role="status">{message}</p>}
            <button className="primary" disabled={busy}>
              <LogIn size={17} />
              {mode === "reset"
                ? "Kirim tautan"
                : mode === "update"
                  ? "Simpan kata sandi"
                  : mode === "register"
                    ? "Daftar"
                    : "Masuk"}
            </button>
            {mode !== "update" && (
              <div className="actions">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setMode(mode === "login" ? "register" : "login");
                    setMessage("");
                  }}
                >
                  {mode === "login" ? "Daftar akun" : "Kembali ke masuk"}
                </button>
                {mode === "login" && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setMode("reset");
                      setMessage("");
                    }}
                  >
                    Lupa kata sandi?
                  </button>
                )}
              </div>
            )}
          </form>
        </Modal>
      )}
      {modal === "profile" && user && (
        <Modal title="Profil akun" close={() => setModal(null)}>
          <form
            className="editor"
            onSubmit={(e) => {
              e.preventDefault();
              const display = String(
                new FormData(e.currentTarget).get("name") || "",
              ).trim();
              setBusy(true);
              void browserClient()
                .auth.updateUser({ data: { full_name: display } })
                .then(({ data, error }) => {
                  if (error) setMessage("Profil gagal disimpan.");
                  else {
                    setUser(data.user);
                    setModal(null);
                    setMessage("Profil disimpan.");
                  }
                  setBusy(false);
                });
            }}
          >
            <p>{user.email}</p>
            <label>
              Nama tampilan
              <input
                name="name"
                maxLength={80}
                defaultValue={user.user_metadata.full_name || ""}
                required
              />
            </label>
            {message && <p role="status">{message}</p>}
            <button className="primary" disabled={busy || !online}>
              Simpan profil
            </button>
          </form>
        </Modal>
      )}
      {modal === "delete" && user && (
        <Modal title="Hapus akun secara permanen" close={() => setModal(null)}>
          <p>
            Semua kebun milik akun ini dan catatannya akan dihapus, termasuk
            data kebun yang dibagikan dengan anggota. Ekspor data akun sebelum
            melanjutkan jika perlu.
          </p>
          <form
            className="editor"
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              setBusy(true);
              try {
                const response = await fetch("/api/account", {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(Object.fromEntries(data)),
                });
                if (!response.ok)
                  throw new Error((await response.json()).error);
                await offline.pending.where("user").equals(user.id).delete();
                await offline.snapshots.where("user").equals(user.id).delete();
                await browserClient().auth.signOut({ scope: "local" });
                setUser(null);
                setModal(null);
                go("beranda");
                setMessage("Akun dihapus.");
              } catch (error) {
                setMessage(
                  error instanceof Error
                    ? error.message
                    : "Penghapusan tidak dapat dikonfirmasi.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Ketik HAPUS AKUN
              <input
                name="confirmation"
                pattern="HAPUS AKUN"
                required
                autoComplete="off"
              />
            </label>
            <label>
              Kata sandi saat ini
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            </label>
            {message && <p role="status">{message}</p>}
            <button className="primary danger" disabled={busy || !online}>
              Hapus akun dan kebun
            </button>
          </form>
        </Modal>
      )}
      {modal === "farm" && (
        <Modal title="Pilih kebun" close={() => setModal(null)}>
          <div className="editor">
            {farms.map((row) => (
              <button
                className="outline"
                key={row.id}
                onClick={() => {
                  setFarm(row.id);
                  setModal(null);
                  go("beranda");
                }}
              >
                {row.name}
                {row.id === farm && <Leaf size={17} />}
              </button>
            ))}
            <button
              className="primary"
              onClick={() => {
                setModal(null);
                start({ table: "farms" });
              }}
            >
              <Plus size={17} /> Buat kebun
            </button>
          </div>
        </Modal>
      )}
      {modal === "push" && (
        <Modal title="Notifikasi perangkat" close={() => setModal(null)}>
          <p>
            Untuk iOS 16.4+, buka LIAM FARM dari Layar Utama sebelum
            mengaktifkan notifikasi. Pengaturan perangkat, koneksi, dan layanan
            push dapat memengaruhi waktu pengiriman.
          </p>
          <DeviceSettings
            user={user?.id}
            online={online}
            refreshKey={message}
          />
          {message && <p role="status">{message}</p>}
          <div className="actions">
            <button
              className="primary"
              disabled={busy || !online || !user}
              onClick={() => void push("enable")}
            >
              Aktifkan
            </button>
            <button
              className="outline"
              disabled={busy || !online || !user}
              onClick={() => void push("test")}
            >
              Kirim uji
            </button>
            <button
              className="outline"
              disabled={busy || !online || !user}
              onClick={() => void push("disable")}
            >
              Nonaktifkan
            </button>
          </div>
        </Modal>
      )}
      {modal === "install" && (
        <Modal title="Instal LIAM FARM" close={() => setModal(null)}>
          <p>
            <b>iPhone dan iPad</b> · Buka Safari, ketuk Bagikan, pilih Tambahkan
            ke Layar Utama, lalu buka LIAM FARM dari ikon baru.
          </p>
          <p>
            <b>Android</b> · Buka menu Chrome dan pilih Instal aplikasi atau
            Tambahkan ke layar utama.
          </p>
          <p>
            <b>Komputer</b> · Di Chrome atau Edge, buka menu peramban dan pilih
            untuk menginstal LIAM FARM, atau gunakan ikon instal pada bilah
            alamat.
          </p>
          <p>
            Jika pilihan instal tidak muncul, gunakan peramban yang mendukung
            PWA melalui HTTPS. Buka aplikasi sekali dengan internet untuk
            menyiapkan kalkulator tanpa koneksi.
          </p>
          {install && (
            <button
              className="primary"
              onClick={() => {
                void (
                  install as Event & { prompt: () => Promise<void> }
                ).prompt();
                setInstall(null);
              }}
            >
              Instal aplikasi
            </button>
          )}
        </Modal>
      )}
      {editor && (
        <Modal
          title={`${editor.bulk ? "Buat massal" : editor.copy ? "Duplikat" : editor.row ? "Ubah" : "Tambah"} ${modules[editor.table].singular.toLowerCase()}`}
          close={() => {
            setEditor(null);
            setMessage("");
          }}
        >
          <form className="editor" onSubmit={save}>
            <div className="form-grid">
              {editor.bulk && (
                <label>
                  Jumlah unit
                  <input
                    name="count"
                    type="number"
                    min={1}
                    max={1000}
                    defaultValue={100}
                    required
                  />
                </label>
              )}
              {modules[editor.table].fields.map((f) => {
                const raw =
                  editor.prefill?.[f.key] ??
                  editor.row?.[f.key] ??
                  (f.type === "date" ? today() : "");
                const value =
                  editor.copy && f.key === "code"
                    ? ""
                    : f.type === "datetime-local" && raw
                      ? localDate(String(raw))
                      : String(raw);
                const source = f.type ? relations[f.type] : undefined;
                return (
                  <label key={f.key}>
                    {f.label}
                    {f.options ? (
                      <select
                        name={f.key}
                        required={!f.optional}
                        defaultValue={value || f.options[0]}
                      >
                        {f.options.map((option) => (
                          <option key={option} value={option}>
                            {option === "Greenhouse" ? "Rumah kaca" : option}
                          </option>
                        ))}
                      </select>
                    ) : source ? (
                      <select
                        name={f.key}
                        defaultValue={value}
                        required={!f.optional}
                      >
                        <option value="">Pilih…</option>
                        {(refs[source] || []).map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    ) : f.type === "textarea" ? (
                      <textarea
                        name={f.key}
                        defaultValue={value}
                        required={!f.optional}
                      />
                    ) : (
                      <input
                        name={f.key}
                        type={
                          f.type === "integer" ? "number" : f.type || "text"
                        }
                        step={f.type === "number" ? "any" : undefined}
                        min={
                          f.type === "number" || f.type === "integer"
                            ? f.key === "temperature"
                              ? -100
                              : 0
                            : undefined
                        }
                        defaultValue={value}
                        required={!f.optional}
                      />
                    )}
                  </label>
                );
              })}
            </div>
            {message && <p role="status">{message}</p>}
            <div className="actions">
              <button
                type="button"
                className="outline"
                onClick={() => setEditor(null)}
              >
                Batal
              </button>
              <button className="primary" disabled={busy}>
                {busy ? "Menyimpan…" : "Simpan"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {allocation && (
        <Allocation
          row={allocation}
          close={() => setAllocation(null)}
          done={(text) => {
            setAllocation(null);
            setMessage(text);
            void refresh();
          }}
        />
      )}
      {unitFinance && (
        <Modal
          title={`Keuangan · ${unitFinance.row.name}`}
          close={() => setUnitFinance(null)}
        >
          <div className="finance-grid">
            <div>
              <span>Pemasukan lunas</span>
              <b>{cash(unitFinance.revenue)}</b>
            </div>
            <div>
              <span>Pengeluaran lunas</span>
              <b>{cash(unitFinance.expenses)}</b>
            </div>
            <div>
              <span>Selisih kas</span>
              <b>
                {IDR.format(
                  BigInt(unitFinance.revenue) - BigInt(unitFinance.expenses),
                )}
              </b>
            </div>
          </div>
          {!unitFinance.row.archived_at && (
            <p>
              <button
                className="primary"
                onClick={() => {
                  setUnitFinance(null);
                  start({
                    table: "transactions",
                    prefill: { unit_id: unitFinance.row.id },
                  });
                }}
              >
                Catat transaksi unit
              </button>
            </p>
          )}
        </Modal>
      )}
      {selectedTray && (
        <Modal title={selectedTray.name} close={() => setSelectedTray(null)}>
          <label>
            Status yang diterapkan
            <select
              value={trayStatus}
              onChange={(e) => setTrayStatus(e.target.value)}
            >
              {[
                "Kosong",
                "Sudah disemai",
                "Berkecambah",
                "Bibit sehat",
                "Bibit gagal",
                "Dipindah tanam",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <div className="tray">
            {Array.from({ length: Number(selectedTray.capacity) }, (_, i) => (
              <button
                key={i}
                type="button"
                className={cells[i] && cells[i] !== "Kosong" ? "filled" : ""}
                title={cells[i] || "Kosong"}
                aria-label={`Sel ${i + 1}: ${cells[i] || "Kosong"}`}
                onClick={() => setCells((old) => ({ ...old, [i]: trayStatus }))}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p>
            {Object.values(cells).filter((x) => x === "Bibit sehat").length}{" "}
            bibit sehat
          </p>
          {message && <p role="status">{message}</p>}
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              void mutate(
                {
                  table: "nursery_trays",
                  id: selectedTray.id,
                  version: selectedTray.updated_at,
                  data: { ...selectedTray, cells },
                },
                () => setSelectedTray(null),
              )
            }
          >
            Simpan sel
          </button>
          <form
            className="editor settings"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              setBusy(true);
              void browserClient()
                .rpc("transfer_seedlings", {
                  tray: selectedTray.id,
                  target_cycle: String(form.get("cycle")),
                  quantity: Number(form.get("quantity")),
                  mutation_id: transferId,
                })
                .then(({ error }) => {
                  if (error)
                    setMessage(
                      "Transfer gagal. Simpan sel dan periksa jumlah bibit sehat.",
                    );
                  else {
                    setSelectedTray(null);
                    setMessage(
                      "Bibit dipindahkan dan populasi siklus diperbarui.",
                    );
                    void refresh();
                  }
                })
                .then(() => setBusy(false));
            }}
          >
            <h3>Pindah tanam dari sel tersimpan</h3>
            <label>
              Siklus tujuan
              <select name="cycle" required defaultValue="">
                <option value="">Pilih siklus</option>
                {(refs.planting_cycles || []).map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Jumlah bibit
              <input
                type="number"
                min={1}
                max={Number(selectedTray.capacity)}
                name="quantity"
                required
              />
            </label>
            <button className="outline" disabled={busy || !online}>
              Pindahkan bibit
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
function farmed(farms: Row[], id: string) {
  return farms.find((x) => x.id === id);
}
function localDate(value: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(value))
    .replace(" ", "T");
}
async function exportAccount(status: (msg: string) => void) {
  try {
    const data: Record<string, unknown> = {};
    const client = browserClient();
    for (const name of [
      ...Object.keys(modules),
      "schedule_occurrences",
      "transaction_allocations",
      "sale_orders",
      "farm_layouts",
      "layout_objects",
      "seedling_transfers",
    ]) {
      const rows: unknown[] = [];
      for (let offset = 0; ; offset += 500) {
        const result = await client
          .from(name)
          .select("*")
          .order("id")
          .range(offset, offset + 499);
        if (result.error) throw result.error;
        rows.push(...result.data);
        if (result.data.length < 500) break;
      }
      data[name] = rows;
    }
    download(
      "liam-farm-data.json",
      JSON.stringify(data, null, 2),
      "application/json",
    );
  } catch {
    status("Ekspor gagal. Coba lagi.");
  }
}

async function disconnectDevice() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "disable",
        subscription: subscription.toJSON(),
      }),
    }).catch(() => null);
    await subscription.unsubscribe();
  } catch {}
}
