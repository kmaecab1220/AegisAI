import React from 'react';
import {
  InstrumentId,
  SurgeryStage,
  TARGET_NODES,
  TargetNodeId,
} from '../data/surgeryScript';

interface SurgicalFieldProps {
  stage: SurgeryStage;
  selectedTool: InstrumentId | null;
  lockedTools: InstrumentId[];
  lockoutBanner: string | null;
  isFlatline: boolean;
  defianceCount: number;
  onTargetClick: (targetId: TargetNodeId) => void;
}

export const SurgicalField: React.FC<SurgicalFieldProps> = ({
  stage,
  selectedTool,
  lockedTools,
  lockoutBanner,
  isFlatline,
  defianceCount,
  onTargetClick,
}) => {
  const pulseDuration = isFlatline ? '0s' : `${Math.max(0.32, 60 / Math.max(40, stage.bpm)).toFixed(2)}s`;

  const bleedOpacity =
    stage.bleedLevel === 0
      ? 0
      : stage.bleedLevel === 1
        ? 0.22
        : stage.bleedLevel === 2
          ? 0.48
          : 0.72;

  return (
    <div className="relative flex-1 bg-[#090D14] border border-slate-800/90 rounded-lg overflow-hidden flex flex-col">
      {/* Viewport Header */}
      <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-800/80 bg-[#0B1018]">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-medium text-slate-200">Thoracic Operating Field</span>
          <span aria-hidden="true">·</span>
          <span>Subject 14-B (Cadet J. Mercer)</span>
        </div>
        <div className="text-xs font-mono text-slate-400 tabular-nums whitespace-nowrap shrink-0">
          {selectedTool
            ? `Active Instrument: ${selectedTool.toUpperCase()}`
            : 'Select instrument from tray'}
        </div>
      </div>

      {/* Main Anatomical Canvas Stage */}
      <div className="relative flex-1 min-h-[340px] flex items-center justify-center p-4 select-none">
        {/* Background radial surgical lamp glow */}
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            background: isFlatline
              ? 'radial-gradient(circle at 50% 45%, rgba(225, 29, 72, 0.14), transparent 68%)'
              : stage.isSabotage
                ? 'radial-gradient(circle at 50% 45%, rgba(244, 63, 94, 0.12), transparent 65%)'
                : 'radial-gradient(circle at 50% 45%, rgba(6, 182, 212, 0.10), transparent 65%)',
          }}
        />

        <svg
          viewBox="0 0 400 320"
          className={`w-full max-w-[540px] h-auto ${selectedTool ? 'cursor-crosshair' : 'cursor-default'}`}
          role="img"
          aria-label="Interactive thoracic surgical field with anatomical target markers"
        >
          <defs>
            <radialGradient id="hemorrhageGrad" cx="52%" cy="48%" r="48%">
              <stop offset="0%" stopColor="#991B1B" stopOpacity={bleedOpacity} />
              <stop offset="60%" stopColor="#7F1D1D" stopOpacity={bleedOpacity * 0.65} />
              <stop offset="100%" stopColor="#450A0A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="sterileTable" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#111827" />
              <stop offset="100%" stopColor="#090D14" />
            </linearGradient>
          </defs>

          {/* Calibration grid */}
          <g stroke="rgba(148,163,184,0.07)" strokeWidth="1">
            {[40, 80, 120, 160, 200, 240, 280, 320, 360].map((gx) => (
              <line key={`vx-${gx}`} x1={gx} y1={0} x2={gx} y2={320} />
            ))}
            {[40, 80, 120, 160, 200, 240, 280].map((gy) => (
              <line key={`hy-${gy}`} x1={0} y1={gy} x2={400} y2={gy} />
            ))}
          </g>

          {/* Torso / Surgical Drape Silhouette */}
          <path
            d="M 75,305 L 88,95 Q 94,52 145,42 L 172,22 L 228,22 L 255,42 Q 306,52 312,95 L 325,305 Z"
            fill="url(#sterileTable)"
            stroke="#1E293B"
            strokeWidth="1.5"
          />

          {/* Surgical Fenestration Window (exposed thoracic cavity) */}
          <ellipse
            cx="200"
            cy="158"
            rx="94"
            ry="88"
            fill="#140D12"
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* Ribcage arches */}
          <g stroke="#334155" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.72">
            <path d="M 118,118 Q 160,104 196,112" />
            <path d="M 282,118 Q 240,104 204,112" />
            <path d="M 112,150 Q 158,136 196,144" />
            <path d="M 288,150 Q 242,136 204,144" />
            <path d="M 118,184 Q 160,170 195,178" />
            <path d="M 282,184 Q 240,170 205,178" />
          </g>

          {/* Major Vessels: Aorta & Subclavian */}
          <g fill="none" strokeLinecap="round">
            <path
              d="M 192,165 C 188,125 186,92 204,80 C 224,68 232,96 226,120"
              stroke={stage.bleedLevel >= 2 ? '#E11D48' : '#9F1239'}
              strokeWidth="9"
            />
            <path
              d="M 212,84 C 234,84 258,92 278,108"
              stroke={stage.bleedLevel >= 1 ? '#F43F5E' : '#BE123C'}
              strokeWidth="5.5"
            />
          </g>

          {/* Animated Heart Silhouette */}
          <g
            style={{
              transformOrigin: '205px 168px',
              animation: isFlatline ? 'none' : `pulseHeart ${pulseDuration} infinite ease-in-out`,
            }}
          >
            <path
              d="M 205,134 C 226,128 244,144 242,168 C 240,194 218,216 202,222 C 182,216 168,192 172,166 C 175,144 188,138 205,134 Z"
              fill={isFlatline ? '#2D161C' : '#5E1222'}
              stroke={isFlatline ? '#64748B' : '#FB7185'}
              strokeWidth="1.5"
            />
            {/* Coronary vessels */}
            <path
              d="M 203,144 Q 210,168 198,202 M 208,162 Q 225,172 228,186"
              stroke={isFlatline ? '#475569' : '#FDA4AF'}
              strokeWidth="1.2"
              fill="none"
              opacity="0.7"
            />
          </g>

          {/* Hemorrhage spreading overlay as sabotage escalates */}
          {stage.bleedLevel > 0 && (
            <ellipse
              cx="204"
              cy="156"
              rx={46 + stage.bleedLevel * 18}
              ry={40 + stage.bleedLevel * 16}
              fill="url(#hemorrhageGrad)"
              className="pointer-events-none transition-all duration-700"
            />
          )}

          {/* Interactive Target Nodes */}
          {TARGET_NODES.map((node) => {
            const isRequiredTarget = stage.requiredTarget === node.id;
            const showDirectiveHighlight =
              selectedTool === stage.requiredTool && isRequiredTarget;
            const highlightColor = stage.isSabotage ? '#F43F5E' : '#22D3EE';

            return (
              <g
                key={node.id}
                onClick={() => !isFlatline && onTargetClick(node.id)}
                className={isFlatline ? 'pointer-events-none' : 'cursor-pointer group'}
                role="button"
                tabIndex={isFlatline ? -1 : 0}
                aria-label={`Surgical site: ${node.label}`}
                onKeyDown={(e) => {
                  if (!isFlatline && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onTargetClick(node.id);
                  }
                }}
              >
                {/* Invisible hit target >= 44px */}
                <circle cx={node.x} cy={node.y} r={24} fill="transparent" />

                {/* Outer reticle ring */}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={showDirectiveHighlight ? 16 : 12}
                  fill="rgba(7, 10, 15, 0.72)"
                  stroke={showDirectiveHighlight ? highlightColor : '#64748B'}
                  strokeWidth={showDirectiveHighlight ? 2 : 1.25}
                  strokeDasharray={showDirectiveHighlight ? 'none' : '3 3'}
                />

                {/* Center dot */}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={3.5}
                  fill={showDirectiveHighlight ? highlightColor : '#CBD5E1'}
                />

                {/* Label */}
                <g transform={`translate(${node.x}, ${node.y + 24})`}>
                  <rect
                    x="-62"
                    y="-8"
                    width="124"
                    height="16"
                    rx="3"
                    fill="rgba(9, 13, 20, 0.9)"
                    stroke={showDirectiveHighlight ? highlightColor : '#1E293B'}
                    strokeWidth="0.8"
                  />
                  <text
                    textAnchor="middle"
                    y="3"
                    fill={showDirectiveHighlight ? '#F8FAFC' : '#94A3B8'}
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {node.label}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>

        {/* Compliance Lockout / Override Overlay Alert */}
        {lockoutBanner && (
          <div
            role="alert"
            className="absolute inset-x-4 bottom-4 bg-[#1B0B11]/95 border border-rose-500/70 rounded-md px-4 py-3 flex items-start justify-between gap-4 shadow-lg"
          >
            <div>
              <div className="text-xs font-mono font-semibold text-rose-400">
                AEGIS COMPLIANCE OVERRIDE · ATTEMPT {defianceCount}
              </div>
              <p className="text-sm text-rose-100 mt-1 leading-snug">
                {lockoutBanner}
              </p>
            </div>
            {lockedTools.length > 0 && (
              <div className="text-xs font-mono text-rose-300/90 whitespace-nowrap shrink-0">
                {lockedTools.length} tool{lockedTools.length > 1 ? 's' : ''} locked
              </div>
            )}
          </div>
        )}
      </div>

      <style>{`
        @keyframes pulseHeart {
          0%, 100% { transform: scale(1); }
          18% { transform: scale(1.06); }
          34% { transform: scale(0.98); }
          50% { transform: scale(1.03); }
        }
      `}</style>
    </div>
  );
};
