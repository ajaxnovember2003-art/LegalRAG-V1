import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { actKey, formatPageRange, formatSourceName } from '../utils/formatters';
import Modal from './Modal';
import { RankingScores } from './SourceCard';

export default function DocumentViewer({ source, onClose }) {
  const [copied, setCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  if (!source) return null;

  const passage = source.text || '';
  const section = source.detected_sections?.[0];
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

  const term = searchTerm.trim();
  const parts = term
    ? passage.split(new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))
    : [passage];

  return (
    <Modal
      onClose={onClose}
      className="flex items-center justify-center p-3 sm:p-6 bg-ink/60"
      aria-labelledby="document-viewer-title"
    >
      <div data-act={actKey(source.statute_code)} className="w-full max-w-3xl max-h-full flex flex-col rounded-xl bg-white overflow-hidden">
        <div className="on-colour flex items-start justify-between gap-3 bg-(--act) text-white pl-6 pr-3 py-4">
          <div className="min-w-0">
            <h2 id="document-viewer-title" className="text-xl font-bold">
              {section ? `Section ${section}, ` : ''}{source.statute_name || formatSourceName(source.source)}
            </h2>
            <p className="mt-0.5 text-sm break-words">{details.join(', ')}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close passage" className="h-11 w-11 shrink-0 grid place-items-center rounded-lg hover:bg-white/20">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2 px-6 pt-4">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Find a word in this passage"
            aria-label="Find a word in this passage"
            className="field"
          />
          <button type="button" onClick={handleCopy} className="btn">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div tabIndex={0} aria-label="Passage text" className="flex-1 min-h-0 overflow-y-auto px-6 py-4 focus-visible:-outline-offset-2">
          <p className="max-w-[72ch] whitespace-pre-wrap">
            {parts.map((part, i) => (part.toLowerCase() === term.toLowerCase() && term ? <mark key={i}>{part}</mark> : part))}
          </p>
        </div>

        <div className="border-t border-line bg-wash px-6 py-3"><RankingScores source={source} /></div>
      </div>
    </Modal>
  );
}
