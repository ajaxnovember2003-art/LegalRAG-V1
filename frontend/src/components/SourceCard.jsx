import { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  FileText, 
  ChevronDown, 
  ChevronUp, 
  Copy, 
  Check, 
  ExternalLink,
  Layers,
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
  SlidersHorizontal,
  Info,
  ArrowRight
} from 'lucide-react';
import { formatSourceName, formatPageRange, formatScore } from '../utils/formatters';

export default function SourceCard({ 
  source, 
  rank, 
  onViewDocument,
  isTechnicalMode = false 
}) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showLocalTechnical, setShowLocalTechnical] = useState(false);

  if (!source) return null;

  const actName = source.statute_name || formatSourceName(source.source);
  const actShort = source.statute_short || source.statute_code?.toUpperCase() || 'Statute';
  const pageRange = source.page_display || formatPageRange(source);
  const rerankScore = formatScore(source.rerank_score);
  const rrfScore = source.rrf_score ? Number(source.rrf_score).toFixed(4) : null;
  const passage = source.text || '';
  
  const detectedSections = source.detected_sections || [];
  const primarySection = detectedSections.length > 0 ? detectedSections[0] : null;
  const sectionTitle = source.section_title || (primarySection === '2' ? 'Definitions' : null);
  const isToc = Boolean(source.is_toc);
  const retrievalMethod = source.retrieval_method || 'hybrid_rrf';
  const relevanceExplanation = source.relevance_explanation;

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(passage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shouldShowTechnical = isTechnicalMode || showLocalTechnical;

  // Directory URL for direct navigation
  const directoryUrl = primarySection 
    ? `/statutes/${source.statute_code || 'all'}/section-${primarySection}`
    : `/statutes/${source.statute_code || 'all'}`;

  return (
    <article 
      className={`legal-card p-4 sm:p-5 group transition-all duration-200 relative overflow-hidden ${
        isToc 
          ? 'border-amber-500/30 bg-amber-950/10' 
          : 'hover:border-[var(--gold-400)]/40'
      }`}
      aria-label={`Source passage ${rank}: ${actName}`}
    >
      {/* ─── Top Header: Act, Section & Actions ───────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--gold-500)]/15 text-[var(--gold-400)] font-code text-xs font-bold border border-[var(--gold-500)]/25 shrink-0 mt-0.5">
            #{rank}
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-white">
                {actName}
              </h3>
              
              {primarySection && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-code font-bold bg-[var(--gold-500)]/15 text-[var(--gold-300)] border border-[var(--gold-500)]/30">
                  <BookOpen className="h-3 w-3" />
                  Section {primarySection}
                </span>
              )}

              {sectionTitle && (
                <span className="text-xs font-medium text-slate-300 italic">
                  "{sectionTitle}"
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] mt-1 font-code">
              <span className="text-slate-400">
                {source.source}
              </span>
              {pageRange && (
                <>
                  <span>•</span>
                  <span className="text-[var(--gold-300)]">{pageRange}</span>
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

        {/* Action icons & Directory Navigation */}
        <div className="flex items-center gap-1.5 self-end sm:self-start flex-wrap">
          {primarySection && (
            <Link
              to={directoryUrl}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-sky-400 hover:text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 transition-colors"
              title="Open section in Statutes Directory"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Directory</span>
            </Link>
          )}

          <button
            type="button"
            onClick={handleCopy}
            title="Copy passage to clipboard"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-[var(--navy-900)] hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] transition-colors cursor-pointer"
            aria-label="Copy passage"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {onViewDocument && (
            <button
              type="button"
              onClick={() => onViewDocument(source)}
              title="Inspect full source passage in modal"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--gold-400)] hover:text-[var(--gold-300)] bg-[var(--gold-500)]/10 hover:bg-[var(--gold-500)]/20 border border-[var(--gold-500)]/25 transition-colors cursor-pointer"
              aria-label="Inspect full source"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Inspect</span>
            </button>
          )}
        </div>
      </div>

      {/* ─── Legal Relevance & Grounding Badges ─────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 mb-2.5">
        {/* Retrieval Method Badge */}
        {retrievalMethod === 'exact_statutory_provision' && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            <CheckCircle2 className="h-3 w-3" />
            Exact Statutory Provision
          </span>
        )}
        {retrievalMethod === 'statutory_concordance' && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
            <ArrowRightLeft className="h-3 w-3" />
            Statutory Concordance
          </span>
        )}
        {retrievalMethod === 'hybrid_rrf' && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/30">
            <Sparkles className="h-3 w-3" />
            Hybrid Lexical + Semantic
          </span>
        )}

        {/* Grounding Status Badge */}
        {isToc ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30">
            <AlertTriangle className="h-3 w-3" />
            Index / Concordance Table
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Check className="h-3 w-3" />
            Operative Provision
          </span>
        )}

        {/* Technical view toggle if not global */}
        {!isTechnicalMode && (
          <button
            type="button"
            onClick={() => setShowLocalTechnical(!showLocalTechnical)}
            className="ml-auto inline-flex items-center gap-1 text-[11px] font-code text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>{showLocalTechnical ? 'Hide Metrics' : 'Pipeline Metrics'}</span>
          </button>
        )}
      </div>

      {/* Relevance Explanation Callout */}
      {relevanceExplanation && (
        <div className="mb-2.5 px-3 py-1.5 rounded-lg bg-[var(--navy-900)] border border-[var(--surface-border)] text-xs text-slate-300 flex items-center gap-2">
          <Info className="h-3.5 w-3.5 text-[var(--gold-400)] shrink-0" />
          <span>{relevanceExplanation}</span>
        </div>
      )}

      {/* Technical Pipeline Metrics (Developer/Researcher Mode) */}
      {shouldShowTechnical && (
        <div className="mb-3 p-3 rounded-xl bg-[var(--navy-950)] border border-[var(--surface-border)] text-xs font-code space-y-1.5 animate-fade-in">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--gold-400)] mb-1 flex items-center gap-1.5">
            <SlidersHorizontal className="h-3 w-3" />
            Internal Retrieval & Reranker Metrics
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-300">
            <div>
              <span className="text-slate-500 block text-[10px]">Rerank Score:</span>
              <span className="text-[var(--gold-400)] font-semibold">{rerankScore ?? 'N/A (Window ±1)'}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">RRF Score:</span>
              <span className="text-sky-300 font-semibold">{rrfScore ?? 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">Dense Rank:</span>
              <span className="text-purple-300">{source.semantic_rank ? `#${source.semantic_rank}` : 'Expanded'}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">BM25 Rank:</span>
              <span className="text-emerald-300">{source.bm25_rank ? `#${source.bm25_rank}` : 'Expanded'}</span>
            </div>
          </div>
        </div>
      )}

      {/* ─── Passage Text Excerpt ─────────────────────────────────────── */}
      <div className="relative">
        <p className={`text-xs sm:text-sm text-slate-200 leading-relaxed font-sans whitespace-pre-wrap ${!expanded ? 'line-clamp-3' : ''}`}>
          {passage}
        </p>

        {passage.length > 200 && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--gold-400)] hover:text-[var(--gold-300)] transition-colors cursor-pointer"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Show less</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Read full statutory passage ({passage.length} characters)</span>
              </>
            )}
          </button>
        )}
      </div>
    </article>
  );
}
