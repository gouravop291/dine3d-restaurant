import { useEffect, useRef, useState } from 'react';
import { Trophy, X } from 'lucide-react';

interface BurgerCatchGameProps {
  onClose: () => void;
  onUnlockReward: (code: string) => void;
}

const SNACKS = ['🍟', '🍔', '🍕', '🥟', '🧀', '🥤'];
const TARGET_SCORE = 120;

export function BurgerCatchGame({ onClose, onUnlockReward }: BurgerCatchGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => {
    try {
      return Number(window.localStorage.getItem('dine3d_game_best') || '0');
    } catch {
      return 0;
    }
  });
  const [timeLeft, setTimeLeft] = useState(25);
  const [running, setRunning] = useState(true);
  const [rewardUnlocked, setRewardUnlocked] = useState(false);

  useEffect(() => {
    if (!running) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 320;
    const h = 360;
    canvas.width = w;
    canvas.height = h;

    let plateX = w / 2;
    let currentScore = 0;
    let unlocked = false;
    const drops: { x: number; y: number; vy: number; emoji: string }[] = [];
    let spawnTimer = 0;
    let raf = 0;
    let last = performance.now();

    const onMove = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      plateX = Math.max(36, Math.min(w - 36, ((clientX - rect.left) / rect.width) * w));
    };
    const onPointer = (e: PointerEvent) => onMove(e.clientX);
    const onTouch = (e: TouchEvent) => {
      if (e.touches[0]) onMove(e.touches[0].clientX);
    };
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('touchmove', onTouch, { passive: true });

    const countdown = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setRunning(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        drops.push({
          x: 24 + Math.random() * (w - 48),
          y: -16,
          vy: 120 + Math.random() * 110,
          emoji: SNACKS[Math.floor(Math.random() * SNACKS.length)],
        });
        spawnTimer = 0.52;
      }

      ctx.fillStyle = '#0c0f14';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = unlocked ? '#10b981' : '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(plateX - 38, h - 34, 76, 14, 8);
      ctx.fill();

      ctx.font = '26px serif';
      ctx.textAlign = 'center';
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.y += d.vy * dt;
        ctx.fillText(d.emoji, d.x, d.y);

        if (d.y > h - 46 && d.y < h - 18 && Math.abs(d.x - plateX) < 42) {
          drops.splice(i, 1);
          currentScore += 10;
          setScore(currentScore);
          if (!unlocked && currentScore >= TARGET_SCORE) {
            unlocked = true;
            setRewardUnlocked(true);
            onUnlockReward('GAME5');
          }
          setBest((prev) => {
            const next = Math.max(prev, currentScore);
            try {
              window.localStorage.setItem('dine3d_game_best', String(next));
            } catch {
              // ignore
            }
            return next;
          });
        } else if (d.y > h + 20) {
          drops.splice(i, 1);
        }
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(countdown);
      canvas.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('touchmove', onTouch);
    };
  }, [running, onUnlockReward]);

  const progress = Math.min(100, Math.round((score / TARGET_SCORE) * 100));

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-3xl border border-amber-500/40 bg-[#141922] p-4 space-y-3 text-center">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-300">
            <Trophy className="h-4 w-4" />
            Snack Catch · Win 5% Off
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Target progress bar */}
        <div className="rounded-xl border border-slate-800 bg-[#0C0F14] p-2.5 space-y-1.5">
          <div className="flex justify-between text-[11px] font-bold tabular-nums">
            <span className={rewardUnlocked ? 'text-emerald-400' : 'text-amber-300'}>
              {rewardUnlocked ? 'TARGET HIT! 5% OFF UNLOCKED (GAME5)' : `Target: ${score}/${TARGET_SCORE} pts`}
            </span>
            <span className="text-sky-400">{timeLeft}s</span>
          </div>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                rewardUnlocked ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-slate-400">
            <span>Score: {score}</span>
            <span>Best: {best}</span>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          className="mx-auto rounded-2xl border border-slate-800 w-full max-w-[320px] touch-none"
        />

        {running ? (
          <p className="text-[11px] text-slate-400">
            Catch snacks to reach {TARGET_SCORE} pts and unlock <strong className="text-emerald-300">5% OFF (GAME5)</strong>!
          </p>
        ) : (
          <div className="space-y-2">
            <p className={`text-sm font-bold ${rewardUnlocked ? 'text-emerald-300' : 'text-amber-300'}`}>
              {rewardUnlocked
                ? 'Winner! Code GAME5 (5% OFF) is ready!'
                : `Final score: ${score}. Hit ${TARGET_SCORE} to unlock 5% OFF!`}
            </p>
            <button
              type="button"
              onClick={() => {
                setScore(0);
                setTimeLeft(25);
                setRewardUnlocked(false);
                setRunning(true);
              }}
              className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
