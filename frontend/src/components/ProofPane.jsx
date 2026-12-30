import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, ExternalLink, X } from 'lucide-react';
import { getSectionDetail } from '../services/api';
import { actKey } from '../utils/formatters';

function highlight(text, ranges) {
  const parts = [];
  let position = 0;
  ranges.forEach(([start, end]) => {
    parts.push(
      text.slice(position, start),
      <mark key={start}>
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

  const isWarning = !['found', 'mentioned'].includes(proof.status);
  const StatusIcon = isWarning ? AlertTriangle : Check;

  return (
    <section
      aria-label={`Section ${number}, ${proof.statute_short}`}
      data-act={actKey(code)}
      className="h-full min-h-0 flex flex-col bg-(--act-wash)"
    >
      <div className="on-colour flex items-start justify-between gap-3 bg-(--act) text-white pl-6 pr-3 py-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold">Section {number}, {proof.statute_short}</h2>
          {section && <p className="mt-0.5 text-sm">{section.title}, {section.gazette_page}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the Act"
          className="h-11 w-11 shrink-0 grid place-items-center rounded-lg hover:bg-white/20"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <p role="status" className={`flex gap-2 px-6 py-3 text-sm font-medium ${isWarning ? 'warn' : ''}`}>
        <StatusIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {proof.status === 'not_retrieved'
            ? `This section was not in the passages used for this answer.${section ? ' It is shown from the directory for comparison.' : ''}`
            : proof.label.charAt(0).toUpperCase() + proof.label.slice(1)}
        </span>
      </p>

      <div ref={bodyRef} tabIndex={0} aria-label="Section text" className="flex-1 min-h-0 overflow-y-auto px-6 py-3 focus-visible:-outline-offset-2">
        {section ? (
          <p className="max-w-[72ch] whitespace-pre-wrap">{highlight(section.section_text, proof.ranges)}</p>
        ) : error === 'missing' ? (
          <p className="text-warn">This section is not in the directory.</p>
        ) : error ? (
          <div role="alert" className="space-y-3">
            <p className="text-warn">The section could not be loaded.</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn">Try again</button>
          </div>
        ) : (
          <p className="text-muted">Loading the section...</p>
        )}
      </div>

      {section && (
        <div className="px-6 py-3 text-[0.8125rem] text-muted space-y-1">
          {section.may_include_next && <p className="text-warn">This extract may run into the next section.</p>}
          {code !== 'bns-2023' && <p>Margin headings from the PDF can appear inside the text.</p>}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="break-all">Source: {section.source_file}</span>
            <a
              href={`/statutes/${code}/section-${number}`}
              target="_blank"
              rel="noopener"
              className="link inline-flex items-center gap-1 py-1"
            >
              Open in directory (new tab) <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
