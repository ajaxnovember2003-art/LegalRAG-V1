import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy } from 'lucide-react';
import { actKey, formatPageRange, formatScore, formatSourceName } from '../utils/formatters';

const METHODS = {
  exact_statutory_provision: 'Found by section number',
  statutory_concordance: 'Found through the old-to-new list',
  hybrid_rrf: 'Found by keyword and meaning',
};

export function RankingScores({ source }) {
  const rank = (value) => (value ? `#${value}` : 'Added as context');
  const scores = [
    ['Cross-encoder score', formatScore(source.rerank_score) ?? 'Added as context'],
    ['RRF score', source.rrf_score ? Number(source.rrf_score).toFixed(4) : 'Added as context'],
    ['Meaning rank', rank(source.semantic_rank)],
    ['BM25 rank', rank(source.bm25_rank)],
  ];
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-sm">
      {scores.map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted">{label}</dt>
          <dd className="font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function SourceCard({ source, rank, onViewDocument, showScores = false }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!source) return null;

  const passage = source.text || '';
  const section = source.detected_sections?.[0];
  const title = source.section_title || (section === '2' ? 'Definitions' : null);
  const details = [
    source.page_display || formatPageRange(source),
    source.source,
    source.chunk_id != null && `Chunk ${source.chunk_id}`,
  ].filter(Boolean);

  const handleCopy = () => {
    navigator.clipboard.writeText(passage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <li data-act={actKey(source.statute_code)} className="py-5" aria-label={`Passage ${rank}`}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-semibold tabular-nums">{rank}.</span>
        <span className="act-tag">
          {section ? `Section ${section}, ` : ''}{source.statute_short || formatSourceName(source.source)}
        </span>
        {title && <h3 className="font-semibold">{title}</h3>}
      </div>
      <p className="mt-1 text-sm text-muted break-words">{details.join(', ')}</p>
      <p className="mt-2 text-sm">
        {METHODS[source.retrieval_method || 'hybrid_rrf']}.{' '}
        {source.is_toc && <span className="font-medium text-warn">This is an index or comparison table, not the section itself. </span>}
        {source.relevance_explanation}
      </p>

      {showScores && <div className="mt-3 rounded-lg bg-wash p-3"><RankingScores source={source} /></div>}

      <p className={`mt-3 max-w-[72ch] whitespace-pre-wrap text-[0.9375rem] ${expanded ? '' : 'line-clamp-3'}`}>{passage}</p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {passage.length > 200 && (
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="btn">
            {expanded ? 'Show less' : 'Read all'}
          </button>
        )}
        <button type="button" onClick={() => onViewDocument(source)} className="btn">Search in passage</button>
        <button type="button" onClick={handleCopy} className="btn">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy'}
        </button>
        {section && (
          <Link to={`/statutes/${source.statute_code || 'all'}/section-${section}`} className="link px-2 py-2 text-sm">
            Open in directory
          </Link>
        )}
      </div>
    </li>
  );
}
