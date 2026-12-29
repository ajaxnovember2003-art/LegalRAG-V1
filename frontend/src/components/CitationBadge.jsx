import { BookOpen, ExternalLink } from 'lucide-react';
import { formatSourceShort, formatPageRange } from '../utils/formatters';

export default function CitationBadge({ source, onClick, active = false }) {
  if (!source) return null;

  const shortName = source.statute_short || formatSourceShort(source.source || source);
  const pageRange = typeof source === 'object' ? (source.page_display || formatPageRange(source)) : null;
  const primarySection = source.detected_sections && source.detected_sections.length > 0 ? source.detected_sections[0] : null;

  const handleClick = () => {
    if (onClick) onClick(source);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`View citation for ${shortName}`}
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer group ${
        active
          ? 'bg-[var(--gold-500)]/25 text-[var(--gold-300)] border border-[var(--gold-400)]/60 shadow-sm'
          : 'bg-[var(--navy-900)] text-slate-200 border border-[var(--surface-border)] hover:border-[var(--gold-400)]/50 hover:bg-[var(--surface-elevated)] hover:text-white'
      }`}
    >
      <BookOpen className="h-3.5 w-3.5 text-[var(--gold-400)] shrink-0" />
      <span>{shortName}</span>
      {primarySection && (
        <span className="font-code text-[11px] text-[var(--gold-300)] bg-[var(--navy-950)] px-1.5 py-0.5 rounded border border-[var(--surface-border)]">
          Sec {primarySection}
        </span>
      )}
      {pageRange && (
        <span className="text-slate-400 font-code text-[11px] font-normal">
          • {pageRange}
        </span>
      )}
      <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-70 transition-opacity ml-0.5 text-slate-400" />
    </button>
  );
}
