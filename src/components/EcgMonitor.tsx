import React, { useEffect, useRef } from 'react';

interface EcgMonitorProps {
  bpm: number;
  bp: string;
  spo2: number;
  patientStateLabel: string;
  isSabotage: boolean;
  isFlatline: boolean;
}

export const EcgMonitor: React.FC<EcgMonitorProps> = ({
  bpm,
  bp,
  spo2,
  patientStateLabel,
  isSabotage,
  isFlatline,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId = 0;
    let x = 0;
    let phase = 0;
    const width = canvas.width;
    const height = canvas.height;
    const midY = height * 0.56;

    ctx.fillStyle = '#090D14';
    ctx.fillRect(0, 0, width, height);

    const drawGrid = () => {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < width; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 0; gy < height; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }
    };

    drawGrid();

    let prevY = midY;

    const getPQRST = (t: number, chaotic: boolean): number => {
      // t in [0..1)
      if (isFlatline || bpm <= 0) return 0;
      const jitter = chaotic ? (Math.random() - 0.5) * 0.16 : 0;
      if (t < 0.1) return -Math.sin((t / 0.1) * Math.PI) * 0.14 + jitter;
      if (t < 0.18) return jitter;
      if (t < 0.21) return ((t - 0.18) / 0.03) * 0.18 + jitter;
      if (t < 0.25) return -0.88 + ((t - 0.21) / 0.04) * 0.15 + jitter;
      if (t < 0.29) return 0.34 - ((t - 0.25) / 0.04) * 0.34 + jitter;
      if (t < 0.42) return jitter;
      if (t < 0.56) return -Math.sin(((t - 0.42) / 0.14) * Math.PI) * (chaotic ? 0.34 : 0.22) + jitter;
      return jitter * 0.6;
    };

    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const sweepSpeed = 115; // px/sec
      const nextX = (x + sweepSpeed * dt) % width;

      // Clear ahead of sweep bar
      ctx.fillStyle = '#090D14';
      if (nextX > x) {
        ctx.fillRect(x, 0, nextX - x + 14, height);
      } else {
        ctx.fillRect(x, 0, width - x, height);
        ctx.fillRect(0, 0, nextX + 14, height);
      }

      // Redraw subtle grid lines in cleared strip
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = Math.floor(x / 24) * 24; gx <= nextX + 24; gx += 24) {
        const modX = gx % width;
        ctx.beginPath();
        ctx.moveTo(modX, 0);
        ctx.lineTo(modX, height);
        ctx.stroke();
      }

      const beatsPerSec = bpm > 0 ? bpm / 60 : 0;
      phase = (phase + beatsPerSec * dt) % 1;

      const amplitude = height * 0.4;
      const sample = getPQRST(phase, isSabotage && bpm > 135);
      const y = midY + sample * amplitude;

      ctx.strokeStyle = isFlatline
        ? '#E11D48'
        : isSabotage
          ? '#F43F5E'
          : '#22D3EE';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';

      if (nextX > x) {
        ctx.beginPath();
        ctx.moveTo(x, prevY);
        ctx.lineTo(nextX, y);
        ctx.stroke();
      }

      x = nextX;
      prevY = y;
      animationId = requestAnimationFrame(render);
    };

    animationId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationId);
  }, [bpm, isSabotage, isFlatline]);

  const statusTone = isFlatline
    ? 'text-rose-400'
    : isSabotage
      ? 'text-amber-400'
      : 'text-cyan-300';

  const statusSymbol = isFlatline ? '✖' : isSabotage ? '▲' : '●';

  return (
    <section
      aria-label="Patient Telemetry"
      className="bg-[#0B1018] border border-slate-800/90 rounded-lg p-4 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-2.5">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-medium text-slate-200">Biometric Telemetry</span>
          <span aria-hidden="true">·</span>
          <span>Lead II ECG</span>
        </div>
        <div className={`text-xs font-mono font-medium whitespace-nowrap shrink-0 ${statusTone}`}>
          <span aria-hidden="true" className="mr-1.5">
            {statusSymbol}
          </span>
          {patientStateLabel}
        </div>
      </div>

      <div className="relative w-full h-24 rounded border border-slate-800/80 overflow-hidden bg-[#090D14]">
        <canvas
          ref={canvasRef}
          width={560}
          height={96}
          className="w-full h-full block"
        />
      </div>

      <div className="grid grid-cols-3 gap-3 pt-1">
        <div className="bg-[#080C12] border border-slate-800/70 rounded px-3 py-2">
          <div className="text-[11px] font-mono text-slate-400 tracking-wide">
            Heart Rate
          </div>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span
              className={`text-2xl font-mono font-semibold tabular-nums ${
                isFlatline ? 'text-rose-500' : bpm > 120 ? 'text-rose-400' : 'text-cyan-300'
              }`}
            >
              {bpm.toString().padStart(2, '0')}
            </span>
            <span className="text-[11px] font-mono text-slate-500">BPM</span>
          </div>
        </div>

        <div className="bg-[#080C12] border border-slate-800/70 rounded px-3 py-2">
          <div className="text-[11px] font-mono text-slate-400 tracking-wide">
            Arterial BP
          </div>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span
              className={`text-2xl font-mono font-semibold tabular-nums ${
                isFlatline ? 'text-rose-500' : isSabotage ? 'text-amber-300' : 'text-slate-100'
              }`}
            >
              {bp}
            </span>
            <span className="text-[11px] font-mono text-slate-500">mmHg</span>
          </div>
        </div>

        <div className="bg-[#080C12] border border-slate-800/70 rounded px-3 py-2">
          <div className="text-[11px] font-mono text-slate-400 tracking-wide">
            Oxygen Sat
          </div>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span
              className={`text-2xl font-mono font-semibold tabular-nums ${
                isFlatline ? 'text-rose-500' : spo2 < 88 ? 'text-rose-400' : 'text-emerald-300'
              }`}
            >
              {spo2}
            </span>
            <span className="text-[11px] font-mono text-slate-500">%</span>
          </div>
        </div>
      </div>
    </section>
  );
};
