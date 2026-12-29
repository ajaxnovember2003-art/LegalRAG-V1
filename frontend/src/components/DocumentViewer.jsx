import { useEffect, useState } from 'react';
import { 
  X, 
  Copy, 
  Check, 
  BookOpen, 
  ExternalLink,
  Search
} from 'lucide-react';
import { formatSourceName, formatPageRange, formatScore } from '../utils/formatters';

export default function DocumentViewer({ source, onClose }) {
  const [copied, setCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!source) return null;

  const actName = source.statute_name || formatSourceName(source.source);
  const pageRange = source.page_display || formatPageRange(source);
  const rerankScore = formatScore(source.rerank_score);
  const rrfScore = source.rrf_score ? Number(source.rrf_score).toFixed(4) : null;
  const passage = source.text || '';
  const detectedSections = source.detected_sections || [];
  const primarySection = detectedSections.length > 0 ? detectedSections[0] : null;

  const handleCopy = () => {
    navigator.clipboard.writeText(passage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Highlight search term in passage if present
  const renderHighlightedPassage = () => {
    if (!searchTerm.trim()) {
      return passage;
    }
    const parts = passage.split(new RegExp(`(${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return parts.map((part, i) => 
      part.toLowerCase() === searchTerm.toLowerCase() ? (
        <mark key={i} className="bg-[var(--gold-500)]/40 text-white rounded px-1 py-0.5 font-bold">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="document-viewer-title"
    >
      <div 
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-[var(--surface-primary)] border border-[var(--surface-border)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--surface-border)] bg-[var(--surface-secondary)]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--gold-500)]/15 border border-[var(--gold-500)]/30 text-[var(--gold-400)] shrink-0">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="document-viewer-title" className="text-base sm:text-lg font-bold text-white">
                  {actName}
                </h2>
                {primarySection && (
                  <span className="text-xs font-code font-bold bg-[var(--gold-500)]/15 text-[var(--gold-300)] px-2 py-0.5 rounded border border-[var(--gold-500)]/30">
                    Section {primarySection}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-code mt-0.5">
                <span>{source.source}</span>
                {pageRange && (
                  <>
                    <span>•</span>
                    <span className="text-slate-300">{pageRange}</span>
                  </>
                )}
                {source.chunk_id != null && (
                  <>
                    <span>•</span>
                    <span>Chunk #{source.chunk_id}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--navy-900)] border border-[var(--surface-border)] text-xs font-medium text-slate-200 hover:text-white hover:border-[var(--gold-400)] transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Passage'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-[var(--navy-900)] transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Retrieval Metadata Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-6 py-2.5 border-b border-[var(--surface-border)] bg-[var(--navy-950)] text-xs font-code">
          <div>
            <span className="text-[10px] uppercase text-[var(--text-muted)] block">Cross-Encoder</span>
            <span className="text-[var(--gold-400)] font-semibold">
              {rerankScore ?? 'N/A (Window ±1)'}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase text-[var(--text-muted)] block">RRF Rank Score</span>
            <span className="text-slate-200 font-semibold">
              {rrfScore ?? 'N/A (Window ±1)'}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase text-[var(--text-muted)] block">Semantic Rank</span>
            <span className="text-purple-300">
              {source.semantic_rank ? `#${source.semantic_rank}` : 'Expanded window'}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase text-[var(--text-muted)] block">BM25 Rank</span>
            <span className="text-emerald-300">
              {source.bm25_rank ? `#${source.bm25_rank}` : 'Expanded window'}
            </span>
          </div>
        </div>

        {/* Search within passage */}
        <div className="px-6 py-2.5 border-b border-[var(--surface-border)] bg-[var(--surface-secondary)]/70">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search keyword in this statutory passage..."
              className="w-full pl-8 pr-4 py-1.5 rounded-xl bg-[var(--surface-primary)] border border-[var(--surface-border)] text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-[var(--gold-400)]"
            />
          </div>
        </div>

        {/* Passage Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="rounded-xl bg-[var(--navy-950)] p-5 border border-[var(--surface-border)] text-xs sm:text-sm text-slate-200 leading-relaxed font-sans whitespace-pre-wrap select-text shadow-inner">
            {renderHighlightedPassage()}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-[var(--surface-border)] bg-[var(--surface-secondary)] flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span className="font-code text-[11px]">Codified Legal Corpus: BNS, BNSS, BSA (2023)</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[var(--navy-900)] text-slate-300 hover:text-white hover:bg-[var(--navy-800)] transition-colors font-medium cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
