import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { getSectionDetail } from '../services/api';

const STATUS_COLOURS = {
  found: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
  mentioned: 'text-slate-300 border-[var(--surface-border)] bg-[var(--navy-900)]',
};

function highlight(text, ranges) {
  const parts = [];
  let position = 0;
  ranges.forEach(([start, end]) => {
    parts.push(
      text.slice(position, start),
      <mark key={start} className="bg-[var(--gold-400)] text-[var(--navy-950)] rounded-sm">
        {text.slice(start, end)}
      </mark>
    );
    position = end;
  });
  return [...parts, text.slice(position)];
}

/** The section of the Act behind one citation or quote. */
export default function ProofPane({ proof, onClose }) {
  const { statute_code: code, section_num: number } = proof;
  const [loaded, setLoaded] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const bodyRef = useRef(null);

  useEffect(() => {
    let stale = false;
    setError(null);
    getSectionDetail(code, number)
      .then((section) => !stale && setLoaded(section))
      .catch((err) => !stale && setError(err.response?.status === 404 ? 'missing' : 'failed'));
    return () => {
      stale = true;
    };
  }, [code, number, attempt]);

  // Never show the previous section under the new heading while the next one loads.
  const section = loaded?.statute_code === code && loaded.section_number === number ? loaded : null;

  useLayoutEffect(() => {
    const body = bodyRef.current;
    const mark = body.querySelector('mark');
    body.scrollTop = mark
      ? body.scrollTop + mark.getBoundingClientRect().top - body.getBoundingClientRect().top - 60
      : 0;
  }, [section, proof]);

  return (
    <section
      aria-label={`Section ${number}, ${proof.statute_short}`}
      className="h-full min-h-0 flex flex-col rounded-2xl bg-[var(--surface-primary)] border border-[var(--gold-500)]/40 overflow-hidden"
    >
      <header className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--surface-border)] bg-[var(--surface-secondary)]">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-white">
            Section {number}, {proof.statute_short}
          </h2>
          {section && (
            <p className="text-xs text-slate-300 mt-0.5">
              {section.title} • {section.gazette_page}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the Act"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[var(--navy-900)] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="px-5 pt-3 space-y-2 text-xs">
        <p role="status" className={`px-3 py-2 rounded-lg border ${
          STATUS_COLOURS[proof.status] || 'text-amber-300 border-amber-500/40 bg-amber-500/10'
        }`}>
          {proof.status === 'not_retrieved'
            ? `This section was not in the passages used for this answer.${section ? ' It is shown from the directory for comparison.' : ''}`
            : proof.label}
        </p>
      </div>

      <div ref={bodyRef} tabIndex={0} aria-label="Section text" className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
        {section ? (
          <p className="text-sm leading-relaxed text-slate-200 whitespace-pre-wrap">
            {highlight(section.section_text, proof.ranges)}
          </p>
        ) : error === 'missing' ? (
          <p className="text-sm text-amber-300">This section is not in the directory.</p>
        ) : error ? (
          <div role="alert" className="text-sm text-amber-300 space-y-3">
            <p>The section could not be loaded.</p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="px-4 py-2 rounded-lg border border-current cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <p className="text-sm text-slate-400">Loading the section...</p>
        )}
      </div>

      {section && (
        <footer className="px-5 py-3 border-t border-[var(--surface-border)] text-xs text-slate-400 space-y-1">
          {section.may_include_next && <p className="text-amber-300">This extract may run into the next section.</p>}
          {code !== 'bns-2023' && <p>Margin headings from the PDF can appear inside the text.</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="break-all">Source: {section.source_file}</span>
            <a
              href={`/statutes/${code}/section-${number}`}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1 text-sky-400 hover:underline"
            >
              Open in directory (new tab) <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </footer>
      )}
    </section>
  );
}
