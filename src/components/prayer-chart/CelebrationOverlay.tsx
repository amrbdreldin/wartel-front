"use client";

import { useEffect, useMemo } from "react";
import { useLocale } from "next-intl";
import { Sparkles, Trophy, X } from "lucide-react";
import type { CelebrationType } from "./prayerSound";

interface CelebrationOverlayProps {
  type: CelebrationType | null;
  triggerId: number;
  prayerLabel?: string;
  childName?: string;
  onDismiss: () => void;
}

const BALLOON_COLORS = [
  "#00B3B3",
  "#ED8A22",
  "#10B981",
  "#F43F5E",
  "#8B5CF6",
  "#FACC15",
  "#3B82F6",
];

const CONFETTI_COLORS = [
  "#00B3B3",
  "#ED8A22",
  "#10B981",
  "#FACC15",
  "#EC4899",
  "#6366F1",
  "#F97316",
  "#22D3EE",
];

const ENCOURAGEMENTS_AR: Record<
  Exclude<CelebrationType, "grand_daily">,
  { emoji: string; title: string; subtitle: string; gradient: string }
> = {
  balloons_applause: {
    emoji: "🎈👏",
    title: "أحسنت يا بطل!",
    subtitle: "تصفيق حار وبالونات الفرح لصلاتك",
    gradient: "from-teal-600 via-emerald-500 to-cyan-500",
  },
  fireworks_cheer: {
    emoji: "🎆✨",
    title: "ما شاء الله عليك!",
    subtitle: "ألعاب نارية تحتفل بصلاة اليوم",
    gradient: "from-amber-500 via-orange-500 to-rose-500",
  },
  stars_chime: {
    emoji: "⭐🌙",
    title: "بارك الله فيك!",
    subtitle: "نجمة مضيئة جديدة تزين لوحتك",
    gradient: "from-sky-600 via-teal-500 to-amber-500",
  },
  confetti_fanfare: {
    emoji: "🎉🥳",
    title: "ممتاز! الله يحبك",
    subtitle: "استمر يا نجم براعم ورتل",
    gradient: "from-purple-600 via-pink-500 to-amber-400",
  },
};

const ENCOURAGEMENTS_EN: Record<
  Exclude<CelebrationType, "grand_daily">,
  { emoji: string; title: string; subtitle: string; gradient: string }
> = {
  balloons_applause: {
    emoji: "🎈👏",
    title: "Great job, champion!",
    subtitle: "Cheers and joyful balloons for your prayer",
    gradient: "from-teal-600 via-emerald-500 to-cyan-500",
  },
  fireworks_cheer: {
    emoji: "🎆✨",
    title: "MashaAllah!",
    subtitle: "Fireworks celebrating today's prayer",
    gradient: "from-amber-500 via-orange-500 to-rose-500",
  },
  stars_chime: {
    emoji: "⭐🌙",
    title: "May Allah bless you!",
    subtitle: "A shiny new star lights up your chart",
    gradient: "from-sky-600 via-teal-500 to-amber-500",
  },
  confetti_fanfare: {
    emoji: "🎉🥳",
    title: "Awesome! Allah loves you",
    subtitle: "Keep going, Baraem Wartel star",
    gradient: "from-purple-600 via-pink-500 to-amber-400",
  },
};

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function CelebrationOverlay({
  type,
  triggerId,
  prayerLabel,
  childName,
  onDismiss,
}: CelebrationOverlayProps) {
  const isAr = useLocale() === "ar";
  const isGrand = type === "grand_daily";

  // Auto-dismiss regular celebrations after 3.2 seconds
  useEffect(() => {
    if (!type || isGrand) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [type, triggerId, isGrand, onDismiss]);

  const balloons = useMemo(() => {
    const rand = seededRandom(triggerId * 97 + 13);
    const count = isGrand ? 22 : 14;
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      left: 5 + rand() * 88,
      color: BALLOON_COLORS[i % BALLOON_COLORS.length],
      size: 38 + rand() * 24,
      delay: rand() * 0.9,
      duration: 2.3 + rand() * 1.4,
      sway: (rand() - 0.5) * 60,
    }));
  }, [triggerId, isGrand]);

  const confetti = useMemo(() => {
    const rand = seededRandom(triggerId * 131 + 29);
    const count = isGrand ? 68 : 42;
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      left: rand() * 100,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      size: 7 + rand() * 7,
      delay: rand() * 0.7,
      duration: 2.0 + rand() * 1.5,
      rotate: rand() * 720,
      round: i % 3 === 0,
    }));
  }, [triggerId, isGrand]);

  const fireworks = useMemo(() => {
    const rand = seededRandom(triggerId * 53 + 7);
    const positions = isGrand
      ? [
          { x: 18, y: 24, delay: 0.0, color: "#FACC15" },
          { x: 82, y: 22, delay: 0.25, color: "#22D3EE" },
          { x: 50, y: 18, delay: 0.45, color: "#F43F5E" },
          { x: 26, y: 46, delay: 0.75, color: "#10B981" },
          { x: 74, y: 44, delay: 0.95, color: "#ED8A22" },
          { x: 50, y: 34, delay: 1.25, color: "#A855F7" },
        ]
      : [
          { x: 22, y: 28, delay: 0.0, color: "#FACC15" },
          { x: 78, y: 24, delay: 0.28, color: "#22D3EE" },
          { x: 50, y: 20, delay: 0.56, color: "#F43F5E" },
          { x: 36, y: 44, delay: 0.8, color: "#10B981" },
        ];
    return positions.map((p, idx) => ({
      ...p,
      id: idx,
      particles: Array.from({ length: 14 }, (_, j) => ({
        angle: (j * 360) / 14 + rand() * 10,
        dist: 48 + rand() * 44,
        color:
          j % 2 === 0
            ? p.color
            : CONFETTI_COLORS[(idx + j) % CONFETTI_COLORS.length],
      })),
    }));
  }, [triggerId, isGrand]);

  const stars = useMemo(() => {
    const rand = seededRandom(triggerId * 71 + 41);
    const count = isGrand ? 36 : 24;
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      left: 4 + rand() * 92,
      top: rand() * 18,
      size: 18 + rand() * 20,
      delay: rand() * 0.9,
      duration: 1.9 + rand() * 1.4,
      symbol: i % 5 === 0 ? "🌙" : i % 3 === 0 ? "✨" : "⭐",
    }));
  }, [triggerId, isGrand]);

  if (!type) return null;

  const info = !isGrand ? (isAr ? ENCOURAGEMENTS_AR : ENCOURAGEMENTS_EN)[type] : null;
  const showBalloons = type === "balloons_applause" || isGrand;
  const showFireworks = type === "fireworks_cheer" || isGrand;
  const showStars = type === "stars_chime" || isGrand;
  const showConfetti =
    type === "confetti_fanfare" || type === "balloons_applause" || isGrand;

  return (
    <div
      key={triggerId}
      className={`fixed inset-0 z-50 overflow-hidden ${
        isGrand
          ? "flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          : "pointer-events-none"
      }`}
      aria-live="polite"
    >
      <style>{`
        @keyframes pc-balloon-rise {
          0% {
            transform: translateY(110vh) translateX(0px) rotate(-4deg);
            opacity: 0;
          }
          12% {
            opacity: 1;
          }
          50% {
            transform: translateY(45vh) translateX(var(--sway)) rotate(5deg);
            opacity: 1;
          }
          100% {
            transform: translateY(-25vh) translateX(calc(var(--sway) * -0.5)) rotate(-6deg);
            opacity: 0;
          }
        }
        @keyframes pc-confetti-fall {
          0% {
            transform: translateY(-10vh) rotate(0deg);
            opacity: 1;
          }
          85% {
            opacity: 1;
          }
          100% {
            transform: translateY(108vh) rotate(var(--rot));
            opacity: 0;
          }
        }
        @keyframes pc-firework-spark {
          0% {
            transform: rotate(var(--angle)) translateX(0px) scale(0.3);
            opacity: 1;
          }
          70% {
            opacity: 1;
          }
          100% {
            transform: rotate(var(--angle)) translateX(var(--dist)) scale(0.1);
            opacity: 0;
          }
        }
        @keyframes pc-firework-flash {
          0% { transform: translate(-50%, -50%) scale(0.1); opacity: 0.9; }
          50% { transform: translate(-50%, -50%) scale(1.6); opacity: 0.4; }
          100% { transform: translate(-50%, -50%) scale(2.2); opacity: 0; }
        }
        @keyframes pc-star-rain {
          0% {
            transform: translateY(-8vh) scale(0.5) rotate(0deg);
            opacity: 0;
          }
          20% {
            opacity: 1;
          }
          100% {
            transform: translateY(96vh) scale(1.2) rotate(360deg);
            opacity: 0;
          }
        }
        @keyframes pc-banner-pop {
          0% { transform: translate(-50%, -20px) scale(0.65); opacity: 0; }
          18% { transform: translate(-50%, 0px) scale(1.06); opacity: 1; }
          30% { transform: translate(-50%, 0px) scale(1); opacity: 1; }
          82% { transform: translate(-50%, 0px) scale(1); opacity: 1; }
          100% { transform: translate(-50%, -18px) scale(0.9); opacity: 0; }
        }
        @keyframes pc-grand-pop {
          0% { transform: scale(0.6) translateY(20px); opacity: 0; }
          55% { transform: scale(1.04) translateY(-4px); opacity: 1; }
          100% { transform: scale(1) translateY(0px); opacity: 1; }
        }
        @keyframes pc-trophy-bounce {
          0%, 100% { transform: translateY(0) rotate(-3deg); }
          50% { transform: translateY(-10px) rotate(3deg); }
        }
      `}</style>

      {/* Balloons Layer */}
      {showBalloons &&
        balloons.map((b) => (
          <div
            key={`balloon-${b.id}`}
            style={{
              left: `${b.left}%`,
              bottom: 0,
              animation: `pc-balloon-rise ${b.duration}s ease-in ${b.delay}s forwards`,
              ["--sway" as string]: `${b.sway}px`,
            }}
            className="pointer-events-none absolute"
          >
            <div
              className="relative rounded-full shadow-lg"
              style={{
                width: `${b.size}px`,
                height: `${b.size * 1.18}px`,
                background: `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.65) 0%, ${b.color} 45%, rgba(0,0,0,0.18) 100%)`,
              }}
            >
              <div
                className="absolute left-1/2 -bottom-1.5 h-2.5 w-2.5 -translate-x-1/2 rotate-45"
                style={{ backgroundColor: b.color }}
              />
              <div className="absolute left-1/2 top-full h-12 w-px -translate-x-1/2 bg-slate-500/45" />
            </div>
          </div>
        ))}

      {/* Confetti Layer */}
      {showConfetti &&
        confetti.map((c) => (
          <div
            key={`confetti-${c.id}`}
            style={{
              left: `${c.left}%`,
              top: 0,
              width: `${c.size}px`,
              height: c.round ? `${c.size}px` : `${c.size * 1.65}px`,
              backgroundColor: c.color,
              borderRadius: c.round ? "9999px" : "2px",
              animation: `pc-confetti-fall ${c.duration}s linear ${c.delay}s forwards`,
              ["--rot" as string]: `${c.rotate}deg`,
            }}
            className="pointer-events-none absolute"
          />
        ))}

      {/* Fireworks Layer */}
      {showFireworks &&
        fireworks.map((fw) => (
          <div
            key={`fw-${fw.id}`}
            className="pointer-events-none absolute"
            style={{ left: `${fw.x}%`, top: `${fw.y}%` }}
          >
            <div
              className="absolute h-10 w-10 rounded-full"
              style={{
                background: `radial-gradient(circle, #ffffff 0%, ${fw.color} 45%, transparent 72%)`,
                animation: `pc-firework-flash 0.7s ease-out ${fw.delay}s forwards`,
                opacity: 0,
              }}
            />
            {fw.particles.map((pt, j) => (
              <span
                key={j}
                className="absolute block h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: pt.color,
                  boxShadow: `0 0 10px ${pt.color}`,
                  left: "-5px",
                  top: "-5px",
                  ["--angle" as string]: `${pt.angle}deg`,
                  ["--dist" as string]: `${pt.dist}px`,
                  animation: `pc-firework-spark 1.15s ease-out ${fw.delay}s forwards`,
                  opacity: 0,
                }}
              />
            ))}
          </div>
        ))}

      {/* Stars & Crescents Layer */}
      {showStars &&
        stars.map((s) => (
          <span
            key={`star-${s.id}`}
            className="pointer-events-none absolute select-none"
            style={{
              left: `${s.left}%`,
              top: `${s.top}%`,
              fontSize: `${s.size}px`,
              animation: `pc-star-rain ${s.duration}s ease-in ${s.delay}s forwards`,
              opacity: 0,
            }}
          >
            {s.symbol}
          </span>
        ))}

      {/* Regular Encouragement Banner */}
      {!isGrand && info && (
        <div
          className={`pointer-events-none fixed left-1/2 top-20 z-50 w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-gradient-to-l ${info.gradient} p-1 shadow-2xl`}
          style={{
            animation: "pc-banner-pop 3.1s ease-in-out forwards",
          }}
        >
          <div className="flex flex-col items-center gap-1 rounded-[20px] bg-white/95 px-5 py-4 text-center dark:bg-slate-900/95">
            <div className="text-3xl leading-none">{info.emoji}</div>
            <p className="text-xl font-black text-slate-900 dark:text-white">
              {info.title}
            </p>
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              {prayerLabel ? `${prayerLabel}: ` : ""}
              {info.subtitle}
            </p>
          </div>
        </div>
      )}

      {/* Grand Daily Victory Modal */}
      {isGrand && (
        <div
          className="relative z-10 w-full max-w-md rounded-3xl bg-gradient-to-br from-amber-400 via-teal-500 to-cyan-600 p-1.5 shadow-2xl"
          style={{ animation: "pc-grand-pop 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
        >
          <div className="relative flex flex-col items-center rounded-[22px] bg-[#fffdf7] px-6 py-7 text-center dark:bg-slate-900">
            <button
              type="button"
              onClick={onDismiss}
              aria-label={isAr ? "إغلاق" : "Close"}
              className="absolute start-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>

            <div
              className="mb-3 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 shadow-lg ring-4 ring-amber-200"
              style={{ animation: "pc-trophy-bounce 1.8s ease-in-out infinite" }}
            >
              <Trophy className="h-12 w-12 text-white" />
            </div>

            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-4 py-1 text-xs font-extrabold text-teal-700 ring-1 ring-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:ring-teal-800">
              <Sparkles className="h-3.5 w-3.5" />
              {isAr ? "بطل الصلاة اليوم" : "Prayer Champion Today"}
            </div>

            <h2 className="text-2xl font-black text-slate-900 sm:text-3xl dark:text-white">
              {isAr ? "ما شاء الله تبارك الله! 🏆" : "MashaAllah TabarakAllah! 🏆"}
            </h2>

            <p className="mt-2 text-base font-bold text-teal-700 sm:text-lg dark:text-teal-300">
              {childName?.trim()
                ? isAr
                  ? `يا ${childName.trim()}، أتممت صلوات اليوم كلها بنجاح! 🎉`
                  : `${childName.trim()}, you completed all of today's prayers! 🎉`
                : isAr
                  ? "أتممت جميع صلوات اليوم الخمس بنجاح! 🎉"
                  : "You completed all five prayers today! 🎉"}
            </p>

            <div className="my-4 flex items-center gap-1.5 text-2xl">
              <span>⭐</span>
              <span>⭐</span>
              <span>⭐</span>
              <span>⭐</span>
              <span>⭐</span>
            </div>

            <p className="mb-5 rounded-2xl bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800/60">
              {isAr
                ? "«أصلي حباً في الله فنحن قوم نثق في الله»"
                : '"I pray out of love for Allah, for we are people who trust in Allah"'}
            </p>

            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[48px] w-full rounded-2xl bg-gradient-to-l from-teal-600 to-cyan-600 px-6 py-3 text-base font-black text-white shadow-md transition hover:brightness-105 active:scale-[0.98]"
            >
              {isAr ? "الحمد لله 🌟 أكمل التحدي" : "Alhamdulillah 🌟 Keep going"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
