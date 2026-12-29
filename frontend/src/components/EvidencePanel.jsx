import { ShieldCheck, BookOpen, Layers, CheckCircle2, ChevronRight } from 'lucide-react';
import CitationBadge from './CitationBadge';
import { formatSourceName } from '../utils/formatters';

export default function EvidencePanel({ sources = [], onSelectSource }) {
  if (!sources || sources.length === 0) return null;

  // Group by source file
  const grouped = sources.reduce((acc, item) => {
    const src = item.source || 'Unknown';
    if (!acc[src]) acc[src] = [];
    acc[src].push(item);
    return acc;
  }, {});

  const totalPassages = sources.length;

  return (
    <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-secondary)] p-5 sm:p-6 shadow-md animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
              Retrieved Grounding Breakdown
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {totalPassages} statutory passage{totalPassages !== 1 ? 's' : ''} retrieved across official Gazette documents
            </p>
          </div>
        </div>

        <span className="text-xs text-[var(--gold-400)] font-code font-semibold bg-[var(--gold-500)]/12 px-3 py-1 rounded-lg border border-[var(--gold-500)]/25 self-start sm:self-auto">
          Codified Enactments
        </span>
      </div>

      {/* Citations Badges Strip */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {sources.map((srcItem, idx) => (
          <CitationBadge
            key={`${srcItem.source}-${srcItem.chunk_id ?? idx}`}
            source={srcItem}
            onClick={() => onSelectSource && onSelectSource(srcItem)}
          />
        ))}
      </div>

      {/* Statute distribution breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[var(--surface-border)]">
        {Object.entries(grouped).map(([filename, items]) => {
          const percentage = Math.round((items.length / totalPassages) * 100);

          return (
            <div
              key={filename}
              className="p-3.5 rounded-xl bg-[var(--navy-950)] border border-[var(--surface-border)] text-xs flex flex-col justify-between space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 truncate">
                  <BookOpen className="h-3.5 w-3.5 text-[var(--gold-400)] shrink-0" />
                  <span className="font-semibold text-slate-200 truncate">
                    {formatSourceName(filename)}
                  </span>
                </div>
                <span className="font-code text-[11px] text-[var(--gold-300)] font-semibold shrink-0 bg-[var(--navy-900)] px-2 py-0.5 rounded border border-[var(--surface-border)]">
                  {items.length} {items.length === 1 ? 'passage' : 'passages'}
                </span>
              </div>

              {/* Progress bar visual indicator */}
              <div className="w-full bg-[var(--navy-900)] rounded-full h-1.5 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-[var(--gold-500)] to-[var(--gold-400)] h-1.5 rounded-full"
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
