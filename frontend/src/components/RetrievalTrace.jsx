import { useState } from 'react';
import { 
  GitCommit, 
  ChevronDown, 
  ChevronUp, 
  Database, 
  Layers, 
  Sparkles, 
  Maximize2, 
  Cpu, 
  Clock, 
  CheckCircle2 
} from 'lucide-react';

const STAGE_ICONS = {
  0: Database,
  1: Layers,
  2: Sparkles,
  3: Maximize2,
  4: Cpu,
};

const STAGE_DETAILS = [
  'Executes parallel dense vector search (sentence-transformers) and sparse BM25 lexical keyword search across BNS, BNSS, and BSA.',
  'Combines semantic and lexical candidate rankings using Reciprocal Rank Fusion (RRF constant k=60) into top 50 candidates.',
  'Applies cross-encoder model (cross-encoder/ms-marco-MiniLM-L-6-v2) for deep query-passage joint attention, selecting top 5.',
  'Expands ±1 contiguous chunk window around top reranked statutory sections to preserve statutory context.',
  'Sends grounded context and legal prompt to Google Gemini for synthesis, citing Indian penal & procedural sections.',
];

export default function RetrievalTrace({ stages = [], processingTime, sourcesCount }) {
  const [isOpen, setIsOpen] = useState(false);

  if (!stages || stages.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-secondary)] overflow-hidden transition-all shadow-md animate-fade-in">
      {/* Header bar toggle */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-[var(--surface-elevated)] transition-colors text-left cursor-pointer"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--navy-900)] text-[var(--gold-400)] border border-[var(--surface-border)] shrink-0">
            <GitCommit className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-[var(--gold-400)] font-bold font-code">
                RAG Pipeline Execution Trace
              </span>
              <span className="text-[11px] font-code text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">
                Deterministic
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] mt-0.5 font-medium">
              <span>{stages.length} Stages Executed</span>
              {processingTime != null && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-code text-[var(--gold-300)]">
                    <Clock className="h-3 w-3" />
                    {processingTime}s end-to-end
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] font-medium">
          <span>{isOpen ? 'Collapse Trace' : 'View Architecture Trace'}</span>
          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {/* Expanded Timeline */}
      {isOpen && (
        <div className="px-6 py-5 border-t border-[var(--surface-border)] bg-[var(--navy-950)]">
          <p className="text-xs text-[var(--text-muted)] mb-5">
            Step-by-step query execution across the retrieval, reranking, and verification pipeline:
          </p>

          <ol className="relative border-l border-[var(--navy-600)] ml-3.5 space-y-5">
            {stages.map((stageName, idx) => {
              const IconComponent = STAGE_ICONS[idx] || CheckCircle2;
              const detailText = STAGE_DETAILS[idx] || 'Pipeline processing stage.';

              return (
                <li key={stageName} className="ml-6">
                  {/* Step icon dot */}
                  <span className="absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--navy-900)] border border-[var(--navy-500)] text-[var(--gold-400)] shadow-xs">
                    <IconComponent className="h-3 w-3" />
                  </span>

                  {/* Stage title */}
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-xs sm:text-sm font-bold text-white">
                      Stage {idx + 1}: {stageName}
                    </h4>
                    <span className="text-[10px] font-code text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded font-semibold">
                      Complete
                    </span>
                  </div>

                  {/* Stage explanation */}
                  <p className="text-xs text-slate-300 leading-relaxed font-sans">
                    {detailText}
                  </p>
                </li>
              );
            })}
          </ol>

          <div className="mt-5 pt-3.5 border-t border-[var(--surface-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)] font-code">
            <span className="text-slate-400">Hybrid BM25 + Dense RRF + Cross-Encoder Rerank + Window ±1</span>
            <span className="font-semibold text-[var(--gold-400)]">Target: BNS, BNSS, BSA (2023)</span>
          </div>
        </div>
      )}
    </div>
  );
}
