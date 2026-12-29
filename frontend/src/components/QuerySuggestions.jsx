import { Lightbulb, ArrowUpRight } from 'lucide-react';

const SUGGESTIONS = [
  { q: 'What is the punishment for cheating under BNS?', act: 'BNS 2023' },
  { q: 'What is the procedure for zero FIR under BNSS?', act: 'BNSS 2023' },
  { q: 'How is electronic evidence admissible under Section 63 of BSA?', act: 'BSA 2023' },
  { q: 'What is the punishment for murder under Section 103 of BNS?', act: 'BNS 2023' },
  { q: 'What are the bail provisions and conditions under BNSS?', act: 'BNSS 2023' },
  { q: 'What constitutes organized crime and terrorism under BNS?', act: 'BNS 2023' },
];

export default function QuerySuggestions({ onSelect }) {
  return (
    <div className="mt-4 mb-2">
      <div className="flex items-center gap-2 mb-3">
        <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--gold-500)]/15 text-[var(--gold-400)]">
          <Lightbulb className="h-3.5 w-3.5" />
        </div>
        <h3 className="text-xs font-code font-bold uppercase tracking-wider text-[var(--gold-400)]">
          Suggested Legal Queries for Demonstration
        </h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
        {SUGGESTIONS.map(({ q, act }) => (
          <button
            key={q}
            onClick={() => onSelect(q)}
            className="flex items-start justify-between gap-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-secondary)]/80 px-3.5 py-3 text-left transition-all hover:border-[var(--gold-400)]/60 hover:bg-[var(--surface-elevated)] hover:shadow-md hover:scale-[1.01] active:scale-[0.99] group cursor-pointer"
          >
            <div>
              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-code font-bold bg-[var(--navy-900)] text-[var(--gold-400)] border border-[var(--surface-border)] mb-1">
                {act}
              </span>
              <p className="text-xs sm:text-sm font-medium text-slate-200 group-hover:text-white transition-colors leading-snug">
                {q}
              </p>
            </div>
            <ArrowUpRight className="h-4 w-4 text-slate-500 group-hover:text-[var(--gold-400)] shrink-0 transition-colors mt-0.5" />
          </button>
        ))}
      </div>
    </div>
  );
}
