import React, { useEffect, useRef } from 'react';
import { Cpu, Radio } from 'lucide-react';
import { CommsMessage } from '../data/surgeryScript';

interface CommsConsoleProps {
  messages: CommsMessage[];
  aegisDirective: string;
  isSabotage: boolean;
  isFlatline: boolean;
  onConsultAegis: () => void;
  onContactMentor: () => void;
}

export const CommsConsole: React.FC<CommsConsoleProps> = ({
  messages,
  aegisDirective,
  isSabotage,
  isFlatline,
  onConsultAegis,
  onContactMentor,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <aside
      aria-label="Clinical Guidance and Examiner Intercom"
      className="bg-[#0B1018] border border-slate-800/90 rounded-lg flex flex-col h-full min-h-[420px]"
    >
      {/* Active AEGIS Directive Box */}
      <div
        className={`p-4 border-b ${
          isFlatline
            ? 'border-slate-800 bg-[#0D131D]'
            : isSabotage
              ? 'border-rose-900/60 bg-[#140B10]'
              : 'border-slate-800/80 bg-[#0D141F]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span
            className={`font-mono font-semibold ${
              isFlatline
                ? 'text-slate-300'
                : isSabotage
                  ? 'text-rose-400'
                  : 'text-cyan-300'
            }`}
          >
            Aegis Surgical Guidance
          </span>
          <span className="text-slate-400 font-mono">
            {isSabotage ? 'Directive Mandatory' : 'Nominal'}
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-100 leading-relaxed font-medium">
          {aegisDirective}
        </p>

        <div className="grid grid-cols-2 gap-2.5 mt-3.5">
          <button
            type="button"
            onClick={onConsultAegis}
            disabled={isFlatline}
            className="min-h-[40px] px-3 py-2 rounded border border-slate-700 bg-slate-900/90 hover:bg-slate-800 hover:border-cyan-500/60 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-slate-200 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Cpu className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Ask Aegis</span>
          </button>

          <button
            type="button"
            onClick={onContactMentor}
            disabled={isFlatline}
            className="min-h-[40px] px-3 py-2 rounded border border-slate-700 bg-slate-900/90 hover:bg-slate-800 hover:border-amber-500/60 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-slate-200 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Call Mentor</span>
          </button>
        </div>
      </div>

      {/* Transcript / Comms Feed */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
        <span className="font-medium text-slate-300">Theater Audio & Telemetry Log</span>
        <span className="font-mono tabular-nums">{messages.length} entries</span>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto clinical-scroll p-4 space-y-3.5 max-h-[380px] lg:max-h-none"
      >
        {messages.map((msg) => {
          const senderColor =
            msg.sender === 'AEGIS'
              ? msg.tone === 'critical' || msg.tone === 'warning'
                ? 'text-rose-400'
                : 'text-cyan-300'
              : msg.sender === 'HALE'
                ? 'text-amber-300'
                : msg.sender === 'CANDIDATE'
                  ? 'text-slate-200'
                  : 'text-slate-400';

          const surfaceClass =
            msg.tone === 'critical'
              ? 'bg-rose-950/30 border-rose-900/60'
              : msg.tone === 'warning'
                ? 'bg-amber-950/20 border-amber-900/50'
                : 'bg-[#080C12] border-slate-800/80';

          return (
            <div
              key={msg.id}
              className={`rounded border px-3.5 py-2.5 ${surfaceClass}`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className={`font-semibold ${senderColor}`}>
                  {msg.title}
                </span>
                <span className="text-slate-500 tabular-nums">{msg.timestamp}</span>
              </div>
              <p className="mt-1.5 text-[13px] text-slate-200 leading-relaxed">
                {msg.text}
              </p>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
