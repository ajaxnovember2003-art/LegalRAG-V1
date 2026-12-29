import { useState, useEffect } from 'react';
import { Loader2, Database, Layers, Sparkles, Cpu, Clock } from 'lucide-react';

const PIPELINE_STEPS = [
  { label: 'Hybrid Retrieval', desc: 'Searching vector index & BM25 sparse index...', icon: Database },
  { label: 'RRF Fusion', desc: 'Merging lexical and semantic ranks (k=60)...', icon: Layers },
  { label: 'Cross-Encoder Reranking', desc: 'Computing joint query-passage attention...', icon: Sparkles },
  { label: 'Statutory Synthesis', desc: 'Formulating legal answer strictly from Gazette passages...', icon: Cpu },
];

export default function LoadingState({ query }) {
  const [activeStep, setActiveStep] = useState(0);
  const [seconds, setSeconds] = useState(0);

  // Tick timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Progress through pipeline steps visually
  useEffect(() => {
    const stepInterval = setInterval(() => {
      setActiveStep((prev) => (prev < PIPELINE_STEPS.length - 1 ? prev + 1 : prev));
    }, 2800);
    return () => clearInterval(stepInterval);
  }, []);

  return (
    <div className="space-y-5 animate-fade-in" aria-live="polite" aria-busy="true">
      {/* Query Echo Card */}
      <div className="legal-card p-5 sm:p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <Loader2 className="h-4.5 w-4.5 animate-spin text-[var(--gold-400)]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--gold-400)] font-code">
              Executing Grounded Legal Pipeline
            </span>
          </div>
          <span className="flex items-center gap-1.5 font-code text-xs text-[var(--gold-400)] font-semibold bg-[var(--gold-500)]/10 px-2.5 py-1 rounded-lg border border-[var(--gold-500)]/20">
            <Clock className="h-3.5 w-3.5" />
            {seconds}s elapsed
          </span>
        </div>

        {query && (
          <p className="text-sm sm:text-base font-medium text-white italic mb-5">
            "{query}"
          </p>
        )}

        {/* Step progress pills */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 mb-5">
          {PIPELINE_STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isCompleted = idx < activeStep;
            const isCurrent = idx === activeStep;

            return (
              <div
                key={step.label}
                className={`p-3 rounded-xl border transition-all ${
                  isCurrent
                    ? 'border-[var(--gold-400)] bg-[var(--gold-500)]/15 text-[var(--gold-300)] shadow-sm'
                    : isCompleted
                    ? 'border-emerald-500/40 bg-[var(--navy-900)] text-emerald-400'
                    : 'border-[var(--surface-border)] bg-[var(--navy-950)] text-slate-500 opacity-60'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="text-xs font-bold leading-tight">{step.label}</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  {step.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* Skeleton Shimmer */}
        <div className="space-y-3 pt-4 border-t border-[var(--surface-border)]">
          <div className="h-4 w-3/4 shimmer" />
          <div className="h-4 w-full shimmer" />
          <div className="h-4 w-5/6 shimmer" />
          <div className="h-4 w-2/3 shimmer" />
        </div>
      </div>

      {/* Source Cards Skeleton */}
      <div className="space-y-3">
        <div className="h-4 w-48 shimmer" />
        <div className="h-28 w-full shimmer" />
        <div className="h-28 w-full shimmer" />
      </div>
    </div>
  );
}
