"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "next-intl";
import {
  Check,
  Lock,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { CelebrationOverlay } from "./CelebrationOverlay";
import {
  playCelebrationSound,
  playGentleMissedSound,
  type CelebrationType,
} from "./prayerSound";

type PrayerKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";
type PrayerStatus = "done" | "missed";
type DayKey = "sat" | "sun" | "mon" | "tue" | "wed" | "thu" | "fri";

interface DayDef {
  key: DayKey;
  labelAr: string;
  labelEn: string;
  jsDay: number; // 0 = Sun ... 6 = Sat
}

interface PrayerDef {
  key: PrayerKey;
  labelAr: string;
  labelEn: string;
  emoji: string;
  timeHintAr: string;
  timeHintEn: string;
}

type DayRecords = Partial<Record<DayKey, Partial<Record<PrayerKey, PrayerStatus>>>>;

interface ChildProfile {
  id: string;
  name: string;
  records: DayRecords;
}

interface StoredPrayerData {
  weekKey: string;
  activeChildId: string;
  children: ChildProfile[];
}

interface LegacyStoredData {
  weekKey?: string;
  childName?: string;
  records?: DayRecords;
}

const STORAGE_KEY = "wartel_kids_prayer_chart_v1";

const DAYS: DayDef[] = [
  { key: "sat", labelAr: "السبت", labelEn: "Saturday", jsDay: 6 },
  { key: "sun", labelAr: "الأحد", labelEn: "Sunday", jsDay: 0 },
  { key: "mon", labelAr: "الاثنين", labelEn: "Monday", jsDay: 1 },
  { key: "tue", labelAr: "الثلاثاء", labelEn: "Tuesday", jsDay: 2 },
  { key: "wed", labelAr: "الأربعاء", labelEn: "Wednesday", jsDay: 3 },
  { key: "thu", labelAr: "الخميس", labelEn: "Thursday", jsDay: 4 },
  { key: "fri", labelAr: "الجمعة", labelEn: "Friday", jsDay: 5 },
];

const PRAYERS: PrayerDef[] = [
  { key: "fajr", labelAr: "الفجر", labelEn: "Fajr", emoji: "🌅", timeHintAr: "بداية اليوم", timeHintEn: "Dawn" },
  { key: "dhuhr", labelAr: "الظهر", labelEn: "Dhuhr", emoji: "☀️", timeHintAr: "وسط النهار", timeHintEn: "Midday" },
  { key: "asr", labelAr: "العصر", labelEn: "Asr", emoji: "🌤️", timeHintAr: "بعد الظهر", timeHintEn: "Afternoon" },
  { key: "maghrib", labelAr: "المغرب", labelEn: "Maghrib", emoji: "🌇", timeHintAr: "وقت الغروب", timeHintEn: "Sunset" },
  { key: "isha", labelAr: "العشاء", labelEn: "Isha", emoji: "🌙", timeHintAr: "قبل النوم", timeHintEn: "Night" },
];

const REGULAR_CELEBRATIONS: Array<Exclude<CelebrationType, "grand_daily">> = [
  "balloons_applause",
  "fireworks_cheer",
  "stars_chime",
  "confetti_fanfare",
];

function getWeekStartSaturday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = (d.getDay() + 1) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getTodayDayKey(date: Date): DayKey {
  const found = DAYS.find((d) => d.jsDay === date.getDay());
  return found ? found.key : "sat";
}

function getWeekRangeLabel(date: Date, isAr: boolean): string {
  const sat = getWeekStartSaturday(date);
  const fri = new Date(sat);
  fri.setDate(sat.getDate() + 6);
  const fmt = new Intl.DateTimeFormat(isAr ? "ar-EG" : "en-US", { day: "numeric", month: "short" });
  return `${fmt.format(sat)} – ${fmt.format(fri)}`;
}

function makeChildId(): string {
  return `child_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getDefaultData(weekKey: string): StoredPrayerData {
  const firstId = "child_default";
  return {
    weekKey,
    activeChildId: firstId,
    children: [{ id: firstId, name: "", records: {} }],
  };
}

function readInitialStorage(): StoredPrayerData {
  const now = new Date();
  const currentWeekKey = formatDateKey(getWeekStartSaturday(now));

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultData(currentWeekKey);

    const parsed = JSON.parse(raw) as Partial<StoredPrayerData> & LegacyStoredData;
    const isSameWeek = parsed.weekKey === currentWeekKey;

    // V2 multi-child format
    if (Array.isArray(parsed.children) && parsed.children.length > 0) {
      const cleanedChildren: ChildProfile[] = parsed.children.map((c, idx) => ({
        id: typeof c.id === "string" && c.id ? c.id : `child_${idx}`,
        name: typeof c.name === "string" ? c.name : "",
        records:
          isSameWeek && c.records && typeof c.records === "object"
            ? c.records
            : {},
      }));
      const validActive = cleanedChildren.some((c) => c.id === parsed.activeChildId)
        ? (parsed.activeChildId as string)
        : cleanedChildren[0].id;
      const result: StoredPrayerData = {
        weekKey: currentWeekKey,
        activeChildId: validActive,
        children: cleanedChildren,
      };
      if (!isSameWeek) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
      }
      return result;
    }

    // Legacy v1 single-child format migration
    const migrated: StoredPrayerData = {
      weekKey: currentWeekKey,
      activeChildId: "child_default",
      children: [
        {
          id: "child_default",
          name: typeof parsed.childName === "string" ? parsed.childName : "",
          records:
            isSameWeek && parsed.records && typeof parsed.records === "object"
              ? parsed.records
              : {},
        },
      ],
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
    return migrated;
  } catch {
    return getDefaultData(currentWeekKey);
  }
}

function MosqueIllustration() {
  return (
    <svg
      viewBox="0 0 220 140"
      className="h-24 w-auto sm:h-28 md:h-32 drop-shadow-sm select-none"
      aria-hidden="true"
    >
      {/* Soft clouds */}
      <circle cx="42" cy="40" r="14" fill="#e0f2f4" />
      <circle cx="56" cy="36" r="18" fill="#e0f2f4" />
      <circle cx="72" cy="41" r="13" fill="#e0f2f4" />
      <circle cx="164" cy="46" r="12" fill="#e0f2f4" />
      <circle cx="178" cy="42" r="15" fill="#e0f2f4" />

      {/* Stars */}
      <path
        d="M32 18 L34 24 L40 26 L34 28 L32 34 L30 28 L24 26 L30 24 Z"
        fill="#f5b82e"
      />
      <path
        d="M188 18 L190 24 L196 26 L190 28 L188 34 L186 28 L180 26 L186 24 Z"
        fill="#f5b82e"
      />
      <circle cx="148" cy="20" r="3" fill="#f5b82e" />
      <circle cx="74" cy="18" r="2.5" fill="#f5b82e" />

      {/* Crescent Moon */}
      <path
        d="M66 48 A16 16 0 1 1 66 78 A12 12 0 1 0 66 48 Z"
        fill="#f5b82e"
      />

      {/* Side Minarets */}
      <rect x="44" y="64" width="14" height="62" rx="3" fill="#178598" />
      <path d="M42 66 Q51 46 60 66 Z" fill="#0d6475" />
      <rect x="48" y="80" width="6" height="10" rx="3" fill="#bce6ec" />

      <rect x="162" y="64" width="14" height="62" rx="3" fill="#178598" />
      <path d="M160 66 Q169 46 178 66 Z" fill="#0d6475" />
      <rect x="166" y="80" width="6" height="10" rx="3" fill="#bce6ec" />

      {/* Side Domes */}
      <path d="M62 94 Q80 62 98 94 Z" fill="#239db0" />
      <path d="M122 94 Q140 62 158 94 Z" fill="#239db0" />

      {/* Main Dome */}
      <path d="M74 88 Q110 26 146 88 Z" fill="#0e7d91" />
      <rect x="108.5" y="24" width="3" height="12" rx="1.5" fill="#f5b82e" />
      <circle cx="110" cy="22" r="4" fill="#f5b82e" />

      {/* Mosque Base */}
      <rect x="58" y="88" width="104" height="38" rx="6" fill="#198ca0" />
      <rect x="54" y="122" width="112" height="7" rx="3.5" fill="#0d6475" />

      {/* Arched Doorway */}
      <path d="M92 122 V102 Q110 84 128 102 V122 Z" fill="#fff8e7" />
      <path
        d="M96 122 V104 Q110 90 124 104 V122"
        fill="none"
        stroke="#f5b82e"
        strokeWidth="2"
      />
      {/* Small windows */}
      <path d="M70 112 V102 Q76 96 82 102 V112 Z" fill="#d9f3f7" />
      <path d="M138 112 V102 Q144 96 150 102 V112 Z" fill="#d9f3f7" />
    </svg>
  );
}

export function KidsPrayerChart({ embedded = false }: { embedded?: boolean } = {}) {
  const isAr = useLocale() === "ar";
  const [hydrated, setHydrated] = useState(false);
  const [data, setData] = useState<StoredPrayerData>(() => {
    const now = new Date();
    return getDefaultData(formatDateKey(getWeekStartSaturday(now)));
  });

  const [todayKey, setTodayKey] = useState<DayKey>("sat");
  const [weekRangeText, setWeekRangeText] = useState("");

  // Name editing & adding states
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [isAddingChild, setIsAddingChild] = useState(false);
  const [newChildInput, setNewChildInput] = useState("");

  // Celebration overlay state
  const [celebrationType, setCelebrationType] = useState<CelebrationType | null>(null);
  const [celebrationId, setCelebrationId] = useState(0);
  const [celebrationPrayerLabel, setCelebrationPrayerLabel] = useState<string | undefined>();
  const lastCelebrationIdxRef = useRef(-1);

  // Toast hint for gentle feedback
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setFeedbackToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setFeedbackToast(null), 2600);
  }, []);

  // Load & auto-reset weekly data from localStorage after mount (SSR-safe)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const now = new Date();
      const loaded = readInitialStorage();
      setTodayKey(getTodayDayKey(now));
      setWeekRangeText(getWeekRangeLabel(now, isAr));
      setData(loaded);
      const active =
        loaded.children.find((c) => c.id === loaded.activeChildId) ??
        loaded.children[0];
      setNameInput(active?.name ?? "");
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, [isAr]);

  // Persist changes to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }, [data, hydrated]);

  const activeChild = useMemo(() => {
    return (
      data.children.find((c) => c.id === data.activeChildId) ?? data.children[0]
    );
  }, [data.children, data.activeChildId]);

  const triggerCelebration = useCallback(
    (type: CelebrationType, prayerLabel?: string) => {
      setCelebrationType(type);
      setCelebrationPrayerLabel(prayerLabel);
      setCelebrationId((prev) => prev + 1);
      playCelebrationSound(type);
    },
    []
  );

  const pickRandomCelebration = useCallback((): Exclude<
    CelebrationType,
    "grand_daily"
  > => {
    let idx = Math.floor(Math.random() * REGULAR_CELEBRATIONS.length);
    if (idx === lastCelebrationIdxRef.current) {
      idx = (idx + 1) % REGULAR_CELEBRATIONS.length;
    }
    lastCelebrationIdxRef.current = idx;
    return REGULAR_CELEBRATIONS[idx];
  }, []);

  const handleSelectPrayerStatus = useCallback(
    (prayerKey: PrayerKey, status: PrayerStatus) => {
      const prayerDef = PRAYERS.find((p) => p.key === prayerKey);
      const prevDay = activeChild?.records[todayKey] || {};
      const prevStatus = prevDay[prayerKey];
      const nextDay = { ...prevDay, [prayerKey]: status };

      setData((prev) => ({
        ...prev,
        children: prev.children.map((c) =>
          c.id === activeChild?.id
            ? {
                ...c,
                records: {
                  ...c.records,
                  [todayKey]: nextDay,
                },
              }
            : c
        ),
      }));

      if (status === "done") {
        const allFiveDone = PRAYERS.every((p) => nextDay[p.key] === "done");
        const wasAlreadyAllFive = PRAYERS.every((p) => prevDay[p.key] === "done");
        const prayerLabel = prayerDef ? (isAr ? prayerDef.labelAr : prayerDef.labelEn) : undefined;
        if (allFiveDone && !wasAlreadyAllFive) {
          triggerCelebration("grand_daily", prayerLabel);
        } else if (prevStatus !== "done") {
          triggerCelebration(pickRandomCelebration(), prayerLabel);
        }
      } else if (prevStatus !== "missed") {
        playGentleMissedSound();
        showToast(
          isAr
            ? "لا بأس يا بطل! نعوّضها ونحافظ على الصلاة القادمة بإذن الله 💛"
            : "It's okay, champion! We'll make it up and catch the next prayer, inshaAllah 💛"
        );
      }
    },
    [activeChild, todayKey, triggerCelebration, pickRandomCelebration, showToast, isAr]
  );

  const saveActiveChildName = () => {
    const trimmed = nameInput.trim().slice(0, 30);
    setData((prev) => ({
      ...prev,
      children: prev.children.map((c) =>
        c.id === activeChild?.id ? { ...c, name: trimmed } : c
      ),
    }));
    setIsEditingName(false);
  };

  const handleAddChild = () => {
    const trimmed = newChildInput.trim().slice(0, 30);
    if (!trimmed) return;
    const newId = makeChildId();
    setData((prev) => ({
      ...prev,
      activeChildId: newId,
      children: [...prev.children, { id: newId, name: trimmed, records: {} }],
    }));
    setNewChildInput("");
    setIsAddingChild(false);
    setIsEditingName(false);
    setNameInput(trimmed);
  };

  const handleSelectChild = (childId: string) => {
    const target = data.children.find((c) => c.id === childId);
    if (!target) return;
    setData((prev) => ({ ...prev, activeChildId: childId }));
    setIsEditingName(false);
    setNameInput(target.name);
  };

  const handleRemoveChild = (childId: string) => {
    if (data.children.length <= 1) return;
    setData((prev) => {
      const remaining = prev.children.filter((c) => c.id !== childId);
      const nextActive =
        prev.activeChildId === childId ? remaining[0].id : prev.activeChildId;
      return {
        ...prev,
        activeChildId: nextActive,
        children: remaining,
      };
    });
  };

  // Stats for active child
  const todayRecords = activeChild?.records[todayKey] || {};
  const todayDoneCount = PRAYERS.filter((p) => todayRecords[p.key] === "done").length;
  const todayDayDef = DAYS.find((d) => d.key === todayKey);
  const todayLabel = todayDayDef ? (isAr ? todayDayDef.labelAr : todayDayDef.labelEn) : (isAr ? "اليوم" : "Today");

  const weeklyDoneCount = useMemo(() => {
    let total = 0;
    const recs = activeChild?.records;
    if (!recs) return 0;
    for (const d of DAYS) {
      const rec = recs[d.key];
      if (!rec) continue;
      for (const p of PRAYERS) {
        if (rec[p.key] === "done") total += 1;
      }
    }
    return total;
  }, [activeChild]);

  const weeklyPercent = Math.round((weeklyDoneCount / 35) * 100);
  const todayPercent = Math.round((todayDoneCount / 5) * 100);

  return (
    <div
      className={
        embedded
          ? "relative overflow-x-clip pb-8"
          : "relative min-h-screen overflow-x-clip bg-[#f7f4eb] pb-16 pt-24 sm:pt-28 dark:bg-slate-950"
      }
      style={
        embedded
          ? undefined
          : {
              backgroundImage:
                "radial-gradient(rgba(13, 122, 141, 0.08) 1.2px, transparent 1.2px)",
              backgroundSize: "22px 22px",
            }
      }
    >
      {/* Celebration Animations Overlay */}
      <CelebrationOverlay
        type={celebrationType}
        triggerId={celebrationId}
        prayerLabel={celebrationPrayerLabel}
        childName={activeChild?.name}
        onDismiss={() => setCelebrationType(null)}
      />

      {/* Gentle Feedback Toast */}
      {feedbackToast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl bg-slate-900/95 px-4 py-3 text-center text-sm font-bold text-white shadow-xl backdrop-blur-sm">
          {feedbackToast}
        </div>
      )}

      <div className={embedded ? "mx-auto max-w-5xl" : "container mx-auto max-w-5xl px-3 sm:px-6"}>
        {/* Main Parchment Card */}
        <div className="relative overflow-hidden rounded-[28px] border-2 border-[#0e7d91]/20 bg-[#fffdf8]/95 p-4 shadow-[0_18px_50px_-15px_rgba(14,125,145,0.22)] sm:p-8 dark:border-teal-800/60 dark:bg-slate-900/95">
          {/* Decorative corner accents */}
          <div className="pointer-events-none absolute -top-12 -end-12 h-36 w-36 rounded-full bg-teal-500/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-12 -start-12 h-36 w-36 rounded-full bg-amber-400/15 blur-2xl" />

          {/* Header Bar */}
          <div className="relative flex flex-col items-center gap-4 text-center md:flex-row md:justify-between md:text-start">
            <div className="min-w-0 flex-1">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3.5 py-1 text-xs font-extrabold text-[#0e7d91] ring-1 ring-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:ring-teal-800">
                <Sparkles className="h-3.5 w-3.5" />
                {isAr ? "جدول الصلاة التفاعلي للأسبوع" : "Interactive Weekly Prayer Chart"}
              </div>

              <h1 className="text-4xl font-black tracking-tight text-[#0d7386] sm:text-5xl dark:text-teal-300">
                {isAr ? "براعم ورتل" : "Baraem Wartel"}
              </h1>

              <p className="mt-3 text-xs font-bold text-slate-500 dark:text-slate-400">
                بسم الله الرحمن الرحيم
              </p>
              <p className="mt-1 text-sm font-bold leading-relaxed text-slate-700 sm:text-base dark:text-slate-200">
                ﴿وَأَقِيمُوا الصَّلَاةَ وَآتُوا الزَّكَاةَ ۚ وَمَا تُقَدِّمُوا لِأَنفُسِكُم مِّنْ خَيْرٍ تَجِدُوهُ عِندَ اللَّهِ ۗ إِنَّ اللَّهَ بِمَا تَعْمَلُونَ بَصِيرٌ﴾
              </p>
            </div>

            <div className="shrink-0">
              <MosqueIllustration />
            </div>
          </div>

          {/* Multi-Child Tabs & Name Bar */}
          <div className="relative mt-6 space-y-3 rounded-2xl border border-teal-200/70 bg-gradient-to-l from-teal-50/90 via-white to-amber-50/70 p-3.5 sm:p-4 dark:border-teal-800/50 dark:from-teal-950/40 dark:via-slate-800/60 dark:to-amber-950/20">
            {/* Tabs Row */}
            <div className="flex flex-wrap items-center gap-2">
              {data.children.map((child, idx) => {
                const isActive = child.id === activeChild?.id;
                const displayName =
                  child.name.trim() || (isAr ? `الطفل ${idx + 1}` : `Child ${idx + 1}`);
                const childTodayDone = PRAYERS.filter(
                  (p) => child.records[todayKey]?.[p.key] === "done"
                ).length;

                return (
                  <div
                    key={child.id}
                    className={`group inline-flex min-h-[42px] items-center rounded-xl border transition-all ${
                      isActive
                        ? "border-[#0e7d91] bg-[#0e7d91] text-white shadow-md"
                        : "border-teal-200 bg-white text-slate-700 hover:border-teal-400 hover:bg-teal-50/60 dark:border-teal-800 dark:bg-slate-900/80 dark:text-slate-200"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectChild(child.id)}
                      className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-1.5 text-sm font-black"
                    >
                      <span className="max-w-[140px] truncate">{displayName}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[11px] font-extrabold ${
                          isActive
                            ? "bg-white/25 text-white"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {childTodayDone}/5
                      </span>
                    </button>

                    {data.children.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveChild(child.id)}
                        title={isAr ? "حذف التاب" : "Remove tab"}
                        aria-label={isAr ? `حذف ${displayName}` : `Remove ${displayName}`}
                        className={`me-1 flex h-7 w-7 items-center justify-center rounded-lg transition ${
                          isActive
                            ? "text-white/80 hover:bg-white/20 hover:text-white"
                            : "text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                        }`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}

              {/* Add Child Button */}
              {!isAddingChild && (
                <button
                  type="button"
                  onClick={() => setIsAddingChild(true)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-dashed border-amber-400 bg-amber-50/80 px-3.5 py-1.5 text-sm font-extrabold text-amber-800 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  <UserPlus className="h-4 w-4" />
                  {isAr ? "إضافة طفل" : "Add Child"}
                </button>
              )}
            </div>

            {/* Add New Child Inline Input */}
            {isAddingChild && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white/90 p-2.5 ring-1 ring-amber-300/80 dark:bg-slate-900/80 dark:ring-amber-700">
                <input
                  type="text"
                  value={newChildInput}
                  onChange={(e) => setNewChildInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddChild();
                    if (e.key === "Escape") {
                      setIsAddingChild(false);
                      setNewChildInput("");
                    }
                  }}
                  placeholder={isAr ? "اكتب اسم الطفل الجديد..." : "Enter child's name..."}
                  maxLength={30}
                  autoFocus
                  className="h-10 min-w-[160px] flex-1 rounded-xl border-2 border-amber-400 bg-white px-3 text-sm font-bold text-slate-900 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleAddChild}
                  className="inline-flex h-10 items-center gap-1 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-white shadow-sm hover:bg-amber-600"
                >
                  <Plus className="h-4 w-4" />
                  {isAr ? "إضافة" : "Add"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingChild(false);
                    setNewChildInput("");
                  }}
                  className="inline-flex h-10 items-center rounded-xl bg-slate-100 px-3 text-sm font-bold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
              </div>
            )}

            {/* Edit Active Child Name */}
            <div className="flex flex-wrap items-center gap-2 border-t border-teal-200/50 pt-3 dark:border-teal-800/40">
              <span className="text-sm font-black text-[#0e7d91] dark:text-teal-300">
                {isAr ? "الاسم:" : "Name:"}
              </span>
              {isEditingName ? (
                <div className="flex min-w-[200px] flex-1 flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveActiveChildName()}
                    placeholder={isAr ? "اكتب اسم البطل هنا..." : "Enter champion's name..."}
                    maxLength={30}
                    autoFocus
                    className="h-10 min-w-[140px] flex-1 rounded-xl border-2 border-teal-400 bg-white px-3 text-sm font-bold text-slate-900 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={saveActiveChildName}
                    className="h-10 rounded-xl bg-[#0e7d91] px-4 text-sm font-extrabold text-white shadow-sm hover:bg-[#0b6878]"
                  >
                    {isAr ? "حفظ" : "Save"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(activeChild?.name ?? "");
                    setIsEditingName(true);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-dashed border-teal-400/80 bg-white/90 px-3.5 py-1.5 text-sm font-black text-slate-800 transition hover:border-teal-600 hover:bg-teal-50/50 dark:bg-slate-900/70 dark:text-slate-100"
                >
                  <span className="max-w-[200px] truncate sm:max-w-[260px]">
                    {activeChild?.name.trim() || (isAr ? "اكتب اسمك هنا ✨" : "Write your name here ✨")}
                  </span>
                  <Pencil className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                </button>
              )}
            </div>
          </div>

          {/* Progress Cards: Today's Target + Weekly Target */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Today's Target */}
            <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-l from-amber-50 to-white p-4 shadow-sm dark:border-amber-800/50 dark:from-amber-950/30 dark:to-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                    {isAr ? `هدف اليوم (${todayLabel})` : `Today's Goal (${todayLabel})`}
                  </p>
                  <p className="text-lg font-black text-slate-900 dark:text-white">
                    {isAr ? `${todayDoneCount} / 5 صلوات` : `${todayDoneCount} / 5 prayers`}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {PRAYERS.map((p) => {
                    const done = todayRecords[p.key] === "done";
                    return (
                      <Star
                        key={p.key}
                        className={`h-5 w-5 transition-all duration-300 ${
                          done
                            ? "scale-110 fill-amber-400 text-amber-500 drop-shadow-sm"
                            : "text-slate-300 dark:text-slate-600"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-amber-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-amber-400 via-orange-400 to-teal-500 transition-all duration-500"
                  style={{ width: `${todayPercent}%` }}
                />
              </div>
              {todayDoneCount === 5 && (
                <p className="mt-2 text-xs font-black text-emerald-600 dark:text-emerald-400">
                  {isAr
                    ? "🏆 أتممت صلوات اليوم كلها! بارك الله فيك يا بطل"
                    : "🏆 You completed all prayers today! May Allah bless you, champion"}
                </p>
              )}
            </div>

            {/* Weekly Target */}
            <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-l from-teal-50 to-white p-4 shadow-sm dark:border-teal-800/50 dark:from-teal-950/30 dark:to-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#0e7d91] dark:text-teal-300">
                    {isAr
                      ? `إنجاز الأسبوع (${weekRangeText || "السبت – الجمعة"})`
                      : `Weekly Progress (${weekRangeText || "Sat – Fri"})`}
                  </p>
                  <p className="text-lg font-black text-slate-900 dark:text-white">
                    {isAr ? `${weeklyDoneCount} / 35 صلاة` : `${weeklyDoneCount} / 35 prayers`}
                  </p>
                </div>
                <span className="rounded-full bg-[#0e7d91]/10 px-3 py-1 text-sm font-black text-[#0e7d91] dark:bg-teal-900/50 dark:text-teal-300">
                  {weeklyPercent}%
                </span>
              </div>
              <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-teal-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#0e7d91] to-emerald-400 transition-all duration-500"
                  style={{ width: `${weeklyPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* =====================================================
              MOBILE VIEW (md:hidden): Today's inline prayer buttons
              + Compact read-only weekly cards
             ===================================================== */}
          <div className="mt-6 space-y-5 md:hidden">
            {/* TODAY'S PRAYERS */}
            <div className="rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-amber-50/70 to-white p-4 shadow-md dark:border-amber-600 dark:from-amber-950/25 dark:to-slate-900">
              <div className="mb-3 flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-sm shadow-sm">
                  🌟
                </span>
                <div>
                  <h2 className="text-lg font-black text-slate-900 dark:text-white">
                    {isAr ? `صلوات اليوم: ${todayLabel}` : `Today's Prayers: ${todayLabel}`}
                  </h2>
                  <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                    {isAr ? "اختر صليت أو فاتتني لكل صلاة" : "Choose Prayed or Missed for each prayer"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {PRAYERS.map((prayer) => {
                  const status = todayRecords[prayer.key];
                  return (
                    <div
                      key={prayer.key}
                      className={`flex items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-3 transition-all ${
                        status === "done"
                          ? "border-emerald-400 bg-emerald-50/80 shadow-sm dark:border-emerald-700 dark:bg-emerald-950/35"
                          : status === "missed"
                            ? "border-rose-300 bg-rose-50/80 shadow-sm dark:border-rose-800 dark:bg-rose-950/35"
                            : "border-amber-300/80 bg-white dark:border-amber-700 dark:bg-slate-800/70"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="text-2xl leading-none" aria-hidden="true">
                          {prayer.emoji}
                        </span>
                        <div className="min-w-0 text-start">
                          <p className="text-base font-black text-slate-900 dark:text-white">
                            {isAr ? prayer.labelAr : prayer.labelEn}
                          </p>
                          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {isAr ? prayer.timeHintAr : prayer.timeHintEn}
                          </p>
                        </div>
                      </div>

                      {/* Inline Buttons: صليت / فاتتني */}
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleSelectPrayerStatus(prayer.key, "done")
                          }
                          className={`inline-flex min-h-[42px] items-center gap-1 rounded-xl px-3 text-xs font-black transition-all active:scale-95 ${
                            status === "done"
                              ? "bg-emerald-500 text-white shadow-md ring-2 ring-emerald-300"
                              : "border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                          }`}
                        >
                          <Check className="h-4 w-4 stroke-[3]" />
                          {isAr ? "صليت" : "Prayed"}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleSelectPrayerStatus(prayer.key, "missed")
                          }
                          className={`inline-flex min-h-[42px] items-center gap-1 rounded-xl px-3 text-xs font-black transition-all active:scale-95 ${
                            status === "missed"
                              ? "bg-rose-500 text-white shadow-md ring-2 ring-rose-300"
                              : "border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                          }`}
                        >
                          <X className="h-4 w-4 stroke-[3]" />
                          {isAr ? "فاتتني" : "Missed"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* OTHER DAYS SUMMARY (LOCKED) */}
            <div>
              <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-black text-slate-700 dark:text-slate-300">
                <Lock className="h-4 w-4 text-slate-400" />
                {isAr ? "باقي أيام الأسبوع (مغلقة)" : "Other Days (Locked)"}
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {DAYS.filter((d) => d.key !== todayKey).map((day) => {
                  const rec = activeChild?.records[day.key] || {};
                  const doneCount = PRAYERS.filter(
                    (p) => rec[p.key] === "done"
                  ).length;
                  return (
                    <div
                      key={day.key}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-slate-50/90 px-3.5 py-2.5 opacity-80 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="text-sm font-extrabold text-slate-600 dark:text-slate-300">
                          {isAr ? day.labelAr : day.labelEn}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {PRAYERS.map((p) => {
                          const s = rec[p.key];
                          return (
                            <span
                              key={p.key}
                              title={isAr ? p.labelAr : p.labelEn}
                              className={`flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-black ${
                                s === "done"
                                  ? "bg-emerald-500 text-white"
                                  : s === "missed"
                                    ? "bg-rose-400 text-white"
                                    : "bg-slate-200/80 text-slate-400 dark:bg-slate-700"
                              }`}
                            >
                              {s === "done" ? (
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                              ) : s === "missed" ? (
                                <X className="h-3.5 w-3.5 stroke-[3]" />
                              ) : (
                                (isAr ? p.labelAr : p.labelEn).slice(0, 1)
                              )}
                            </span>
                          );
                        })}
                        <span className="ms-1 text-[11px] font-extrabold text-slate-500">
                          {doneCount}/5
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* =====================================================
              DESKTOP VIEW (hidden md:block): Classic Table
              with inline صليت / فاتتني buttons in today's row
             ===================================================== */}
          <div className="mt-6 hidden md:block">
            <div className="overflow-hidden rounded-2xl border-2 border-[#0e7d91] shadow-md">
              <table className="w-full border-collapse text-center">
                <thead>
                  <tr className="bg-gradient-to-l from-[#0b697a] via-[#0e7d91] to-[#1a96ab] text-white">
                    <th className="w-32 border-e border-white/25 px-3 py-4 text-base font-black">
                      {isAr ? "اليوم / الصلاة" : "Day / Prayer"}
                    </th>
                    {PRAYERS.map((p) => (
                      <th
                        key={p.key}
                        className="border-e border-white/25 px-2 py-3.5 last:border-e-0"
                      >
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="text-lg leading-none" aria-hidden="true">
                            {p.emoji}
                          </span>
                          <span className="text-base font-black">{isAr ? p.labelAr : p.labelEn}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DAYS.map((day) => {
                    const isToday = day.key === todayKey;
                    const rec = activeChild?.records[day.key] || {};

                    return (
                      <tr
                        key={day.key}
                        className={
                          isToday
                            ? "relative bg-amber-50/90 ring-2 ring-inset ring-amber-400 dark:bg-amber-950/25"
                            : "bg-white/90 text-slate-500 dark:bg-slate-900/70"
                        }
                      >
                        {/* Day Label Cell */}
                        <td
                          className={`border-t border-e border-[#0e7d91]/30 px-3 py-3 font-black ${
                            isToday
                              ? "bg-gradient-to-l from-amber-500 to-orange-400 text-white"
                              : "bg-[#158498]/90 text-white/90"
                          }`}
                        >
                          <div className="flex flex-col items-center justify-center gap-0.5">
                            <span className="text-base">{isAr ? day.labelAr : day.labelEn}</span>
                            {isToday ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-black text-white">
                                {isAr ? "🌟 اليوم" : "🌟 Today"}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-white/75">
                                <Lock className="h-2.5 w-2.5" />
                                {isAr ? "مغلق" : "Locked"}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 5 Prayer Cells */}
                        {PRAYERS.map((p) => {
                          const status = rec[p.key];

                          return (
                            <td
                              key={p.key}
                              className={`border-t border-e border-[#0e7d91]/25 p-2 last:border-e-0 ${
                                isToday
                                  ? "bg-amber-50/50 dark:bg-amber-950/10"
                                  : "bg-slate-50/70 dark:bg-slate-900/50"
                              }`}
                            >
                              {isToday ? (
                                <div className="flex flex-col items-stretch gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSelectPrayerStatus(p.key, "done")
                                    }
                                    className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl px-2 py-1 text-xs font-black transition-all active:scale-95 ${
                                      status === "done"
                                        ? "bg-emerald-500 text-white shadow-md ring-2 ring-emerald-300"
                                        : "border border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-800 dark:text-emerald-300"
                                    }`}
                                  >
                                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                                    {isAr ? "صليت" : "Prayed"}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSelectPrayerStatus(p.key, "missed")
                                    }
                                    className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl px-2 py-1 text-xs font-black transition-all active:scale-95 ${
                                      status === "missed"
                                        ? "bg-rose-500 text-white shadow-md ring-2 ring-rose-300"
                                        : "border border-rose-300 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-800 dark:text-rose-300"
                                    }`}
                                  >
                                    <X className="h-3.5 w-3.5 stroke-[3]" />
                                    {isAr ? "فاتتني" : "Missed"}
                                  </button>
                                </div>
                              ) : (
                                <div className="mx-auto flex h-12 w-full max-w-[116px] items-center justify-center rounded-xl bg-slate-100/80 dark:bg-slate-800/50">
                                  {status === "done" ? (
                                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/80 text-white">
                                      <Check className="h-5 w-5 stroke-[3]" />
                                    </span>
                                  ) : status === "missed" ? (
                                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-400/80 text-white">
                                      <X className="h-5 w-5 stroke-[3]" />
                                    </span>
                                  ) : (
                                    <Lock className="h-4 w-4 text-slate-300 dark:text-slate-600" />
                                  )}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Chart Footer — up to the verse only */}
          <div className="relative mt-8 space-y-3 border-t-2 border-dashed border-[#0e7d91]/20 pt-6 text-center">
            <p className="text-base font-black text-slate-800 sm:text-lg dark:text-slate-100">
              {isAr
                ? "أصلي حباً في الله فنحن قوم نثق في الله"
                : "I pray out of love for Allah, for we are people who trust in Allah"}
            </p>

            <p className="text-sm font-bold text-[#0e7d91] sm:text-base dark:text-teal-300">
              ﴿وَمَن يَتَّقِ اللَّهَ يَجْعَل لَّهُ مَخْرَجًا • وَيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُ﴾
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
