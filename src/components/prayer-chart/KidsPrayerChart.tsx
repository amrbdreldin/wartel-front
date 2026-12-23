"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  Check,
  Lock,
  PartyPopper,
  Pencil,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { CelebrationOverlay } from "./CelebrationOverlay";
import {
  playCelebrationSound,
  playGentleMissedSound,
  playStickerPopSound,
  type CelebrationType,
} from "./prayerSound";

type PrayerKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";
type PrayerStatus = "done" | "missed";
type DayKey = "sat" | "sun" | "mon" | "tue" | "wed" | "thu" | "fri";

interface DayDef {
  key: DayKey;
  label: string;
  jsDay: number; // 0 = Sun ... 6 = Sat
}

interface PrayerDef {
  key: PrayerKey;
  label: string;
  emoji: string;
  timeHint: string;
}

interface StoredPrayerData {
  weekKey: string;
  childName: string;
  soundEnabled: boolean;
  records: Partial<Record<DayKey, Partial<Record<PrayerKey, PrayerStatus>>>>;
}

const STORAGE_KEY = "wartel_kids_prayer_chart_v1";

const DAYS: DayDef[] = [
  { key: "sat", label: "السبت", jsDay: 6 },
  { key: "sun", label: "الأحد", jsDay: 0 },
  { key: "mon", label: "الاثنين", jsDay: 1 },
  { key: "tue", label: "الثلاثاء", jsDay: 2 },
  { key: "wed", label: "الأربعاء", jsDay: 3 },
  { key: "thu", label: "الخميس", jsDay: 4 },
  { key: "fri", label: "الجمعة", jsDay: 5 },
];

const PRAYERS: PrayerDef[] = [
  { key: "fajr", label: "الفجر", emoji: "🌅", timeHint: "بداية اليوم" },
  { key: "dhuhr", label: "الظهر", emoji: "☀️", timeHint: "وسط النهار" },
  { key: "asr", label: "العصر", emoji: "🌤️", timeHint: "بعد الظهر" },
  { key: "maghrib", label: "المغرب", emoji: "🌇", timeHint: "وقت الغروب" },
  { key: "isha", label: "العشاء", emoji: "🌙", timeHint: "قبل النوم" },
];

const REGULAR_CELEBRATIONS: Array<Exclude<CelebrationType, "grand_daily">> = [
  "balloons_applause",
  "fireworks_cheer",
  "stars_chime",
  "confetti_fanfare",
];

function getWeekStartSaturday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  // JS getDay(): 0=Sun..6=Sat => offset back to Saturday (6)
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

function getDefaultData(weekKey: string): StoredPrayerData {
  return {
    weekKey,
    childName: "",
    soundEnabled: true,
    records: {},
  };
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
      <path
        d="M92 122 V102 Q110 84 128 102 V122 Z"
        fill="#fff8e7"
      />
      {/* Cute glowing arch border */}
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

function readInitialStorage(): StoredPrayerData {
  const now = new Date();
  const sat = getWeekStartSaturday(now);
  const currentWeekKey = formatDateKey(sat);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredPrayerData>;
      if (parsed.weekKey === currentWeekKey) {
        return {
          weekKey: currentWeekKey,
          childName: typeof parsed.childName === "string" ? parsed.childName : "",
          soundEnabled:
            typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : true,
          records:
            parsed.records && typeof parsed.records === "object"
              ? parsed.records
              : {},
        };
      }
      // New week started! Clear prayer records automatically while keeping child name & sound preference
      const resetData: StoredPrayerData = {
        weekKey: currentWeekKey,
        childName: typeof parsed.childName === "string" ? parsed.childName : "",
        soundEnabled:
          typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : true,
        records: {},
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(resetData));
      return resetData;
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultData(currentWeekKey);
}

function getWeekRangeLabel(date: Date): string {
  const sat = getWeekStartSaturday(date);
  const fri = new Date(sat);
  fri.setDate(sat.getDate() + 6);
  const fmt = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "short" });
  return `${fmt.format(sat)} – ${fmt.format(fri)}`;
}

export function KidsPrayerChart() {
  const [hydrated, setHydrated] = useState(false);
  const [data, setData] = useState<StoredPrayerData>(() => {
    const now = new Date();
    return getDefaultData(formatDateKey(getWeekStartSaturday(now)));
  });

  const [todayKey, setTodayKey] = useState<DayKey>("sat");
  const [weekRangeText, setWeekRangeText] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");

  // Selected sticker (for tap-to-place on mobile & accessibility)
  const [selectedTool, setSelectedTool] = useState<PrayerStatus | null>(null);

  // Active pointer drag state (touch + mouse!)
  const [draggingTool, setDraggingTool] = useState<PrayerStatus | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoveredPrayer, setHoveredPrayer] = useState<PrayerKey | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const dropZoneRefs = useRef<Partial<Record<PrayerKey, HTMLElement | null>>>({});

  // Celebration overlay state
  const [celebrationType, setCelebrationType] = useState<CelebrationType | null>(null);
  const [celebrationId, setCelebrationId] = useState(0);
  const [celebrationPrayerLabel, setCelebrationPrayerLabel] = useState<string | undefined>();
  const lastCelebrationIdxRef = useRef(-1);
  const testCycleRef = useRef(0);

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
      setWeekRangeText(getWeekRangeLabel(now));
      setData(loaded);
      setNameInput(loaded.childName);
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Persist changes to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }, [data, hydrated]);

  const triggerCelebration = useCallback(
    (type: CelebrationType, prayerLabel?: string) => {
      setCelebrationType(type);
      setCelebrationPrayerLabel(prayerLabel);
      setCelebrationId((prev) => prev + 1);
      if (data.soundEnabled) {
        playCelebrationSound(type);
      }
    },
    [data.soundEnabled]
  );

  const pickRandomCelebration = useCallback((): Exclude<CelebrationType, "grand_daily"> => {
    let idx = Math.floor(Math.random() * REGULAR_CELEBRATIONS.length);
    if (idx === lastCelebrationIdxRef.current) {
      idx = (idx + 1) % REGULAR_CELEBRATIONS.length;
    }
    lastCelebrationIdxRef.current = idx;
    return REGULAR_CELEBRATIONS[idx];
  }, []);

  const applyPrayerStatus = useCallback(
    (prayerKey: PrayerKey, status: PrayerStatus) => {
      const prayerDef = PRAYERS.find((p) => p.key === prayerKey);
      const prevDay = data.records[todayKey] || {};
      const prevStatus = prevDay[prayerKey];
      const nextDay = { ...prevDay, [prayerKey]: status };
      const nextRecords = { ...data.records, [todayKey]: nextDay };

      setData((prev) => ({
        ...prev,
        records: nextRecords,
      }));

      if (status === "done") {
        const allFiveDone = PRAYERS.every((p) => nextDay[p.key] === "done");
        const wasAlreadyAllFive = PRAYERS.every((p) => prevDay[p.key] === "done");
        if (allFiveDone && !wasAlreadyAllFive) {
          triggerCelebration("grand_daily", prayerDef?.label);
        } else if (prevStatus !== "done") {
          triggerCelebration(pickRandomCelebration(), prayerDef?.label);
        } else {
          if (data.soundEnabled) playStickerPopSound();
          showToast(`صلاة ${prayerDef?.label ?? ""} مسجّلة بالفعل ✅`);
        }
      } else {
        if (data.soundEnabled) playGentleMissedSound();
        showToast("لا بأس يا بطل! نعوّضها ونحافظ على الصلاة القادمة بإذن الله 💛");
      }
    },
    [data.records, data.soundEnabled, todayKey, triggerCelebration, pickRandomCelebration, showToast]
  );

  const clearTodayPrayer = useCallback(
    (prayerKey: PrayerKey) => {
      setData((prev) => {
        const currentDay = { ...(prev.records[todayKey] || {}) };
        delete currentDay[prayerKey];
        return {
          ...prev,
          records: { ...prev.records, [todayKey]: currentDay },
        };
      });
      if (data.soundEnabled) playStickerPopSound();
    },
    [todayKey, data.soundEnabled]
  );

  // Pointer Drag-and-Drop listeners (works on touch AND mouse!)
  const findHoveredPrayer = useCallback((x: number, y: number): PrayerKey | null => {
    for (const p of PRAYERS) {
      const el = dropZoneRefs.current[p.key];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // Slight generous hit margin for little fingers
      const margin = 8;
      if (
        x >= rect.left - margin &&
        x <= rect.right + margin &&
        y >= rect.top - margin &&
        y <= rect.bottom + margin
      ) {
        return p.key;
      }
    }
    return null;
  }, []);

  useEffect(() => {
    if (!draggingTool) return;

    const handleMove = (e: PointerEvent) => {
      setDragPos({ x: e.clientX, y: e.clientY });
      if (dragStartRef.current) {
        const dx = Math.abs(e.clientX - dragStartRef.current.x);
        const dy = Math.abs(e.clientY - dragStartRef.current.y);
        if (dx > 6 || dy > 6) {
          dragStartRef.current.moved = true;
        }
      }
      setHoveredPrayer(findHoveredPrayer(e.clientX, e.clientY));
    };

    const handleUp = (e: PointerEvent) => {
      const targetPrayer = findHoveredPrayer(e.clientX, e.clientY);
      const wasDrag = dragStartRef.current?.moved ?? false;

      if (targetPrayer) {
        applyPrayerStatus(targetPrayer, draggingTool);
        setSelectedTool(null);
      } else if (!wasDrag) {
        // Treat as a tap to select/toggle tool
        setSelectedTool((prev) => (prev === draggingTool ? null : draggingTool));
      }

      setDraggingTool(null);
      setHoveredPrayer(null);
      dragStartRef.current = null;
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [draggingTool, findHoveredPrayer, applyPrayerStatus]);

  const startDrag = (tool: PrayerStatus, e: React.PointerEvent) => {
    e.preventDefault();
    if (data.soundEnabled) playStickerPopSound();
    dragStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
    setDragPos({ x: e.clientX, y: e.clientY });
    setDraggingTool(tool);
  };

  const handlePrayerCellClick = (prayerKey: PrayerKey) => {
    const currentStatus = data.records[todayKey]?.[prayerKey];
    if (selectedTool) {
      applyPrayerStatus(prayerKey, selectedTool);
      return;
    }
    if (currentStatus) {
      clearTodayPrayer(prayerKey);
      return;
    }
    showToast("اختر (صح ✅) أو (غلط ❌) واسحبه هنا أو اضغط عليه أولاً!");
  };

  const saveChildName = () => {
    const trimmed = nameInput.trim().slice(0, 30);
    setData((prev) => ({ ...prev, childName: trimmed }));
    setIsEditingName(false);
  };

  const toggleSound = () => {
    setData((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  };

  const resetToday = () => {
    setData((prev) => ({
      ...prev,
      records: { ...prev.records, [todayKey]: {} },
    }));
    showToast("تم مسح صلوات اليوم فقط، هيا نبدأ من جديد! 🌟");
  };

  const handleTestCelebration = () => {
    const sequence: CelebrationType[] = [
      ...REGULAR_CELEBRATIONS,
      "grand_daily",
    ];
    const next = sequence[testCycleRef.current % sequence.length];
    testCycleRef.current += 1;
    triggerCelebration(next, "تجربة");
  };

  // Stats
  const todayRecords = data.records[todayKey] || {};
  const todayDoneCount = PRAYERS.filter((p) => todayRecords[p.key] === "done").length;
  const todayLabel = DAYS.find((d) => d.key === todayKey)?.label || "اليوم";

  const weeklyDoneCount = useMemo(() => {
    let total = 0;
    for (const d of DAYS) {
      const rec = data.records[d.key];
      if (!rec) continue;
      for (const p of PRAYERS) {
        if (rec[p.key] === "done") total += 1;
      }
    }
    return total;
  }, [data.records]);

  const weeklyPercent = Math.round((weeklyDoneCount / 35) * 100);
  const todayPercent = Math.round((todayDoneCount / 5) * 100);

  // Set ref safely for whichever view (mobile or desktop) is visible
  const registerDropZone = (prayerKey: PrayerKey) => (el: HTMLElement | null) => {
    if (el && el.offsetParent !== null) {
      dropZoneRefs.current[prayerKey] = el;
    } else if (!el && dropZoneRefs.current[prayerKey]) {
      // keep existing visible ref if possible
    }
  };

  return (
    <div
      className="relative min-h-screen overflow-x-clip bg-[#f7f4eb] pb-16 pt-24 sm:pt-28 dark:bg-slate-950"
      style={{
        backgroundImage:
          "radial-gradient(rgba(13, 122, 141, 0.08) 1.2px, transparent 1.2px)",
        backgroundSize: "22px 22px",
      }}
    >
      {/* Celebration Animations Overlay */}
      <CelebrationOverlay
        type={celebrationType}
        triggerId={celebrationId}
        prayerLabel={celebrationPrayerLabel}
        childName={data.childName}
        onDismiss={() => setCelebrationType(null)}
      />

      {/* Floating Ghost Sticker while dragging */}
      {draggingTool && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2"
          style={{ left: dragPos.x, top: dragPos.y }}
        >
          <div
            className={`flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-white text-white shadow-2xl scale-110 ${
              draggingTool === "done" ? "bg-emerald-500" : "bg-rose-500"
            }`}
          >
            {draggingTool === "done" ? (
              <Check className="h-9 w-9 stroke-[3.5]" />
            ) : (
              <X className="h-9 w-9 stroke-[3.5]" />
            )}
          </div>
        </div>
      )}

      {/* Gentle Feedback Toast */}
      {feedbackToast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl bg-slate-900/95 px-4 py-3 text-center text-sm font-bold text-white shadow-xl backdrop-blur-sm">
          {feedbackToast}
        </div>
      )}

      <div className="container mx-auto max-w-5xl px-3 sm:px-6">
        {/* Main Parchment Card matching "براعم ورتل" brand */}
        <div className="relative overflow-hidden rounded-[28px] border-2 border-[#0e7d91]/20 bg-[#fffdf8]/95 p-4 shadow-[0_18px_50px_-15px_rgba(14,125,145,0.22)] sm:p-8 dark:border-teal-800/60 dark:bg-slate-900/95">
          {/* Decorative corner accents */}
          <div className="pointer-events-none absolute -top-12 -end-12 h-36 w-36 rounded-full bg-teal-500/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-12 -start-12 h-36 w-36 rounded-full bg-amber-400/15 blur-2xl" />

          {/* Header Bar: Title + Mosque Illustration + Controls */}
          <div className="relative flex flex-col items-center gap-4 text-center md:flex-row md:justify-between md:text-start">
            <div className="flex-1 min-w-0">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3.5 py-1 text-xs font-extrabold text-[#0e7d91] ring-1 ring-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:ring-teal-800">
                <Sparkles className="h-3.5 w-3.5" />
                جدول الصلاة التفاعلي للأسبوع
              </div>

              <h1 className="text-4xl font-black tracking-tight text-[#0d7386] sm:text-5xl dark:text-teal-300">
                براعم ورتل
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

          {/* Child Name & Utility Bar */}
          <div className="relative mt-6 flex flex-col gap-3 rounded-2xl border border-teal-200/70 bg-gradient-to-l from-teal-50/90 via-white to-amber-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4 dark:border-teal-800/50 dark:from-teal-950/40 dark:via-slate-800/60 dark:to-amber-950/20">
            {/* Child Name Field */}
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-sm font-black text-[#0e7d91] sm:text-base dark:text-teal-300">
                الاسم:
              </span>

              {isEditingName ? (
                <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[200px]">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveChildName()}
                    placeholder="اكتب اسم البطل هنا..."
                    maxLength={30}
                    autoFocus
                    className="h-10 min-w-[140px] flex-1 rounded-xl border-2 border-teal-400 bg-white px-3 text-sm font-bold text-slate-900 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={saveChildName}
                    className="h-10 rounded-xl bg-[#0e7d91] px-4 text-sm font-extrabold text-white shadow-sm hover:bg-[#0b6878]"
                  >
                    حفظ
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(data.childName);
                    setIsEditingName(true);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-dashed border-teal-400/80 bg-white/90 px-3.5 py-1.5 text-sm font-black text-slate-800 transition hover:border-teal-600 hover:bg-teal-50/50 dark:bg-slate-900/70 dark:text-slate-100"
                >
                  <span className="truncate max-w-[180px] sm:max-w-[240px]">
                    {data.childName || "اكتب اسمك هنا ✨"}
                  </span>
                  <Pencil className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                </button>
              )}
            </div>

            {/* Action Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTestCelebration}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-extrabold text-amber-800 ring-1 ring-amber-300/70 transition hover:bg-amber-200 active:scale-95 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-700"
                title="جرّب أشكال الاحتفالات"
              >
                <PartyPopper className="h-4 w-4" />
                تجربة الاحتفال
              </button>

              <button
                type="button"
                onClick={toggleSound}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold ring-1 transition active:scale-95 ${
                  data.soundEnabled
                    ? "bg-teal-100 text-teal-800 ring-teal-300 dark:bg-teal-950/60 dark:text-teal-300 dark:ring-teal-700"
                    : "bg-slate-100 text-slate-500 ring-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700"
                }`}
                aria-label={data.soundEnabled ? "كتم الصوت" : "تشغيل الصوت"}
              >
                {data.soundEnabled ? (
                  <>
                    <Volume2 className="h-4 w-4" />
                    الصوت شغال
                  </>
                ) : (
                  <>
                    <VolumeX className="h-4 w-4" />
                    صامت
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Progress Cards: Today's Target + Weekly Target */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Today's Target */}
            <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-l from-amber-50 to-white p-4 shadow-sm dark:border-amber-800/50 dark:from-amber-950/30 dark:to-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                    هدف اليوم ({todayLabel})
                  </p>
                  <p className="text-lg font-black text-slate-900 dark:text-white">
                    {todayDoneCount} / 5 صلوات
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
                  🏆 أتممت صلوات اليوم كلها! بارك الله فيك يا بطل
                </p>
              )}
            </div>

            {/* Weekly Target */}
            <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-l from-teal-50 to-white p-4 shadow-sm dark:border-teal-800/50 dark:from-teal-950/30 dark:to-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#0e7d91] dark:text-teal-300">
                    إنجاز الأسبوع ({weekRangeText || "السبت – الجمعة"})
                  </p>
                  <p className="text-lg font-black text-slate-900 dark:text-white">
                    {weeklyDoneCount} / 35 صلاة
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
              <p className="mt-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                🔄 يُحفظ على جهازك ويُجدَّد تلقائياً بداية كل أسبوع (يوم السبت)
              </p>
            </div>
          </div>

          {/* Interactive Sticker Game Tray (Sticky on Mobile for easy dragging!) */}
          <div className="mt-5 rounded-3xl border-2 border-dashed border-[#0e7d91]/40 bg-gradient-to-l from-[#e8f7f9] via-white to-[#fff7e6] p-4 shadow-inner dark:border-teal-700/70 dark:from-teal-950/40 dark:via-slate-800/80 dark:to-amber-950/20">
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="text-sm font-black text-slate-800 sm:text-base dark:text-slate-100">
                🎮 اسحب العلامة وضعها في صلوات النهارده ({todayLabel})
                <span className="mt-0.5 block text-xs font-bold text-slate-500 sm:inline sm:ms-1.5 dark:text-slate-400">
                  (أو اضغط على العلامة ثم اضغط على الصلاة)
                </span>
              </p>

              <div className="flex w-full max-w-md items-stretch justify-center gap-3 sm:gap-4">
                {/* DONE (صح) Draggable Token */}
                <button
                  type="button"
                  onPointerDown={(e) => startDrag("done", e)}
                  className={`flex min-h-[60px] flex-1 touch-none select-none items-center justify-center gap-2.5 rounded-2xl border-b-4 px-4 py-3 text-base font-black text-white shadow-lg transition-all active:translate-y-0.5 sm:text-lg ${
                    selectedTool === "done"
                      ? "border-emerald-800 bg-emerald-500 ring-4 ring-emerald-300 scale-[1.03]"
                      : "border-emerald-700 bg-gradient-to-b from-emerald-400 to-emerald-600 hover:brightness-105"
                  }`}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/25">
                    <Check className="h-5 w-5 stroke-[3.5]" />
                  </span>
                  <span>صح (صليت)</span>
                </button>

                {/* MISSED (غلط) Draggable Token */}
                <button
                  type="button"
                  onPointerDown={(e) => startDrag("missed", e)}
                  className={`flex min-h-[60px] flex-1 touch-none select-none items-center justify-center gap-2.5 rounded-2xl border-b-4 px-4 py-3 text-base font-black text-white shadow-lg transition-all active:translate-y-0.5 sm:text-lg ${
                    selectedTool === "missed"
                      ? "border-rose-800 bg-rose-500 ring-4 ring-rose-300 scale-[1.03]"
                      : "border-rose-700 bg-gradient-to-b from-rose-400 to-rose-600 hover:brightness-105"
                  }`}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/25">
                    <X className="h-5 w-5 stroke-[3.5]" />
                  </span>
                  <span>غلط (فاتتني)</span>
                </button>
              </div>

              {selectedTool && (
                <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-extrabold text-[#0e7d91] shadow-sm ring-1 ring-teal-200 dark:bg-slate-900 dark:text-teal-300 dark:ring-teal-700">
                  اخترت{" "}
                  {selectedTool === "done" ? "«صح ✅»" : "«غلط ❌»"} — الآن اضغط
                  على خانة الصلاة لتسجيلها!
                </p>
              )}
            </div>
          </div>

          {/* =====================================================
              MOBILE VIEW (md:hidden): Today's big interactive cards
              + Compact read-only weekly cards
             ===================================================== */}
          <div className="mt-6 space-y-5 md:hidden">
            {/* TODAY'S BIG DROP ZONES */}
            <div className="rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-amber-50/70 to-white p-4 shadow-md dark:border-amber-600 dark:from-amber-950/25 dark:to-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-sm shadow-sm">
                    🌟
                  </span>
                  <div>
                    <h2 className="text-lg font-black text-slate-900 dark:text-white">
                      صلوات اليوم: {todayLabel}
                    </h2>
                    <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                      مفتوح الآن للتسجيل
                    </p>
                  </div>
                </div>
                {Object.keys(todayRecords).length > 0 && (
                  <button
                    type="button"
                    onClick={resetToday}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    إعادة
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {PRAYERS.map((prayer) => {
                  const status = todayRecords[prayer.key];
                  const isHover = hoveredPrayer === prayer.key;
                  return (
                    <div
                      key={prayer.key}
                      ref={registerDropZone(prayer.key)}
                      onClick={() => handlePrayerCellClick(prayer.key)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handlePrayerCellClick(prayer.key);
                        }
                      }}
                      className={`flex min-h-[68px] items-center justify-between rounded-2xl border-2 px-4 py-3 transition-all ${
                        isHover
                          ? draggingTool === "done"
                            ? "scale-[1.02] border-emerald-500 bg-emerald-50 shadow-lg ring-4 ring-emerald-200"
                            : "scale-[1.02] border-rose-500 bg-rose-50 shadow-lg ring-4 ring-rose-200"
                          : status === "done"
                            ? "border-emerald-400 bg-emerald-50/80 shadow-sm dark:border-emerald-700 dark:bg-emerald-950/35"
                            : status === "missed"
                              ? "border-rose-300 bg-rose-50/80 shadow-sm dark:border-rose-800 dark:bg-rose-950/35"
                              : "border-dashed border-amber-400/80 bg-white hover:border-[#0e7d91] dark:border-amber-700 dark:bg-slate-800/70"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-2xl leading-none" aria-hidden="true">
                          {prayer.emoji}
                        </span>
                        <div className="text-start">
                          <p className="text-base font-black text-slate-900 dark:text-white">
                            {prayer.label}
                          </p>
                          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {prayer.timeHint}
                          </p>
                        </div>
                      </div>

                      <div>
                        {status === "done" ? (
                          <span className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 text-sm font-black text-white shadow-sm">
                            <Check className="h-5 w-5 stroke-[3.5]" />
                            صليت
                          </span>
                        ) : status === "missed" ? (
                          <span className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 text-sm font-black text-white shadow-sm">
                            <X className="h-5 w-5 stroke-[3.5]" />
                            فاتتني
                          </span>
                        ) : (
                          <span className="inline-flex h-10 items-center rounded-xl bg-amber-100/80 px-3 text-xs font-extrabold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            اسحب هنا
                          </span>
                        )}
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
                باقي أيام الأسبوع (مغلقة)
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {DAYS.filter((d) => d.key !== todayKey).map((day) => {
                  const rec = data.records[day.key] || {};
                  const doneCount = PRAYERS.filter((p) => rec[p.key] === "done").length;
                  return (
                    <div
                      key={day.key}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-slate-50/90 px-3.5 py-2.5 opacity-80 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="text-sm font-extrabold text-slate-600 dark:text-slate-300">
                          {day.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {PRAYERS.map((p) => {
                          const s = rec[p.key];
                          return (
                            <span
                              key={p.key}
                              title={p.label}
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
                                p.label.slice(0, 1)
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
              DESKTOP VIEW (hidden md:block): Classic "براعم ورتل" Table
             ===================================================== */}
          <div className="mt-6 hidden md:block">
            <div className="overflow-hidden rounded-2xl border-2 border-[#0e7d91] shadow-md">
              <table className="w-full border-collapse text-center">
                <thead>
                  <tr className="bg-gradient-to-l from-[#0b697a] via-[#0e7d91] to-[#1a96ab] text-white">
                    <th className="w-36 border-e border-white/25 px-3 py-4 text-base font-black">
                      اليوم / الصلاة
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
                          <span className="text-base font-black">{p.label}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DAYS.map((day) => {
                    const isToday = day.key === todayKey;
                    const rec = data.records[day.key] || {};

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
                            <span className="text-base">{day.label}</span>
                            {isToday ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-black text-white">
                                🌟 اليوم
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-white/75">
                                <Lock className="h-2.5 w-2.5" />
                                مغلق
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 5 Prayer Cells */}
                        {PRAYERS.map((p) => {
                          const status = rec[p.key];
                          const isHover = isToday && hoveredPrayer === p.key;

                          return (
                            <td
                              key={p.key}
                              className={`border-t border-e border-[#0e7d91]/25 p-2 last:border-e-0 ${
                                isToday ? "bg-amber-50/50 dark:bg-amber-950/10" : "bg-slate-50/70 dark:bg-slate-900/50"
                              }`}
                            >
                              {isToday ? (
                                <button
                                  type="button"
                                  ref={registerDropZone(p.key)}
                                  onClick={() => handlePrayerCellClick(p.key)}
                                  className={`mx-auto flex h-14 w-full max-w-[116px] items-center justify-center rounded-xl border-2 transition-all ${
                                    isHover
                                      ? draggingTool === "done"
                                        ? "scale-105 border-emerald-500 bg-emerald-100 ring-4 ring-emerald-200"
                                        : "scale-105 border-rose-500 bg-rose-100 ring-4 ring-rose-200"
                                      : status === "done"
                                        ? "border-emerald-400 bg-emerald-500 text-white shadow-md hover:brightness-105"
                                        : status === "missed"
                                          ? "border-rose-400 bg-rose-500 text-white shadow-md hover:brightness-105"
                                          : "border-dashed border-amber-400 bg-white text-amber-700/80 hover:border-[#0e7d91] hover:bg-teal-50/60 dark:bg-slate-800 dark:text-amber-300"
                                  }`}
                                >
                                  {status === "done" ? (
                                    <Check className="h-8 w-8 stroke-[3.5]" />
                                  ) : status === "missed" ? (
                                    <X className="h-8 w-8 stroke-[3.5]" />
                                  ) : (
                                    <span className="text-[11px] font-extrabold">
                                      اسحب هنا
                                    </span>
                                  )}
                                </button>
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

            {Object.keys(todayRecords).length > 0 && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={resetToday}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  مسح اختيارات اليوم ({todayLabel})
                </button>
              </div>
            )}
          </div>

          {/* Chart Branded Footer matching uploaded image */}
          <div className="relative mt-8 space-y-4 border-t-2 border-dashed border-[#0e7d91]/20 pt-6 text-center">
            <p className="text-base font-black text-slate-800 sm:text-lg dark:text-slate-100">
              أصلي حباً في الله فنحن قوم نثق في الله
            </p>

            <p className="text-sm font-bold text-[#0e7d91] sm:text-base dark:text-teal-300">
              ﴿وَمَن يَتَّقِ اللَّهَ يَجْعَل لَّهُ مَخْرَجًا • وَيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُ﴾
            </p>

            <div className="flex flex-col items-center justify-center gap-4 pt-2 sm:flex-row sm:justify-around">
              <span className="text-xl font-black text-[#0d7386] underline decoration-amber-400 decoration-4 underline-offset-8 sm:text-2xl dark:text-teal-300">
                معاً نبني جيل مسلم
              </span>

              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-4 border-amber-400/90 bg-white shadow-lg ring-4 ring-amber-100 dark:ring-amber-900/40">
                <Image
                  src="/logo.png"
                  alt="شعار أكاديمية ورتل"
                  width={56}
                  height={56}
                  className="h-14 w-14 object-contain"
                />
              </div>

              <span className="text-xl font-black text-[#0d7386] underline decoration-amber-400 decoration-4 underline-offset-8 sm:text-2xl dark:text-teal-300">
                إدارة أ. سحر أحمد
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
