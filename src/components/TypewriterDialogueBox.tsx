import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';

interface TypewriterDialogueBoxProps {
  speakerLabel: string;
  text: string;
  tone?: 'candidate' | 'hale' | 'aegis' | 'narration';
  actionLabel?: string;
  className?: string;
  autoAdvanceDelayMs?: number;
  onAdvance: () => void;
}

export const TypewriterDialogueBox: React.FC<TypewriterDialogueBoxProps> = ({
  speakerLabel,
  text,
  tone = 'candidate',
  actionLabel = 'Continue',
  className = 'max-w-3xl',
  autoAdvanceDelayMs,
  onAdvance,
}) => {
  const [visibleCount, setVisibleCount] = useState<number>(0);
  const timerRef = useRef<number | null>(null);
  const autoTimerRef = useRef<number | null>(null);
  const advancedRef = useRef<boolean>(false);
  const onAdvanceRef = useRef(onAdvance);
  onAdvanceRef.current = onAdvance;
  const isComplete = visibleCount >= text.length;

  useEffect(() => {
    setVisibleCount(0);
    advancedRef.current = false;
  }, [text]);

  useEffect(() => {
    if (visibleCount >= text.length) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = window.setTimeout(() => {
      const nextCount = Math.min(text.length, visibleCount + 2);
      const chunk = text.slice(visibleCount, nextCount);
      if (/\S/.test(chunk) && (tone === 'candidate' || tone === 'narration')) {
        soundEngine.playDialogueBlip();
      }
      setVisibleCount(nextCount);
    }, 34);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [visibleCount, text, tone]);

  useEffect(() => {
    if (!isComplete || !autoAdvanceDelayMs) return;
    autoTimerRef.current = window.setTimeout(() => {
      if (!advancedRef.current) {
        advancedRef.current = true;
        onAdvanceRef.current();
      }
    }, autoAdvanceDelayMs);

    return () => {
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [isComplete, autoAdvanceDelayMs]);

  const handleBoxClick = () => {
    if (!isComplete) {
      setVisibleCount(text.length);
    } else if (!advancedRef.current) {
      advancedRef.current = true;
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      onAdvance();
    }
  };

  const labelColor =
    tone === 'hale'
      ? 'text-amber-300'
      : tone === 'aegis'
        ? 'text-cyan-300'
        : tone === 'narration'
          ? 'text-slate-400'
          : 'text-slate-100';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleBoxClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleBoxClick();
        }
      }}
      className={`pointer-events-auto ${className} w-full bg-[#0A0F17]/95 border border-slate-700/90 hover:border-slate-500 rounded-lg p-4 md:p-5 shadow-2xl cursor-pointer select-none transition-colors`}
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-2.5">
        <span className={`text-xs font-mono font-semibold ${labelColor}`}>
          {speakerLabel}
        </span>
        <span className="text-[11px] font-mono text-slate-400">
          {isComplete
            ? autoAdvanceDelayMs
              ? 'Click to continue'
              : `Click to ${actionLabel.toLowerCase()}`
            : 'Click to reveal'}
        </span>
      </div>

      <p
        className={`mt-3 text-base md:text-lg leading-relaxed min-h-[3.25rem] ${
          tone === 'narration' ? 'italic text-slate-200' : 'text-slate-100'
        }`}
      >
        {text.slice(0, visibleCount)}
        {!isComplete && (
          <span className="inline-block w-2 h-4 ml-0.5 align-middle bg-cyan-300/80" />
        )}
      </p>

      {isComplete && !autoAdvanceDelayMs && (
        <div className="mt-3 flex justify-end">
          <span className="px-4 py-1.5 rounded bg-slate-100 text-slate-950 text-xs font-semibold">
            {actionLabel}
          </span>
        </div>
      )}
    </div>
  );
};
