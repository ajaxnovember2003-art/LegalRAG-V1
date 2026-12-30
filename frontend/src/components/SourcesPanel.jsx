import { useMemo, useState } from 'react';
import SourceCard from './SourceCard';
import { actKey, formatSourceShort } from '../utils/formatters';

export default function SourcesPanel({ sources = [], onViewDocument }) {
  const [act, setAct] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showScores, setShowScores] = useState(false);

  // One entry per Act, with how many passages came from it.
  const acts = useMemo(() => {
    const counts = new Map();
    sources.forEach((item) => {
      const entry = counts.get(item.source) || { source: item.source, code: item.statute_code, count: 0 };
      entry.count += 1;
      counts.set(item.source, entry);
    });
    return [...counts.values()];
  }, [sources]);

  if (!sources?.length) return null;

  const query = search.trim().toLowerCase();
  const shown = sources.filter(
    (item) =>
      (act === 'ALL' || item.source === act) &&
      [item.text, item.source, (item.detected_sections || []).join(' ')].some((text) =>
        (text || '').toLowerCase().includes(query)
      )
  );
  const lawCount = sources.filter((item) => !item.is_toc).length;

  return (
    <section aria-label="Passages found">
      <h2 className="text-xl font-semibold">Passages found</h2>
      <p className="mt-1 max-w-[65ch] text-muted">
        {sources.length} passages, {lawCount} of them the text of the law. The order shows likely relevance, not legal authority.
      </p>

      <div className="mt-4 flex h-10 gap-0.5 rounded-lg overflow-hidden text-sm font-semibold text-white">
        {acts.map(({ source, code, count }) => (
          <div
            key={source}
            data-act={actKey(code)}
            style={{ flexGrow: count }}
            className="basis-0 min-w-24 grid place-items-center bg-(--act) px-2"
          >
            {formatSourceShort(source).replace(' 2023', '')}: {count}
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {acts.length > 1 && [{ source: 'ALL' }, ...acts].map(({ source }) => (
          <button key={source} type="button" aria-pressed={act === source} onClick={() => setAct(source)} className="btn">
            {source === 'ALL' ? 'All' : formatSourceShort(source)}
          </button>
        ))}
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search these passages"
          aria-label="Search these passages"
          className="field flex-1 min-w-52"
        />
        <button type="button" aria-pressed={showScores} onClick={() => setShowScores(!showScores)} className="btn">
          Ranking scores
        </button>
      </div>

      {shown.length > 0 ? (
        <ol className="mt-4 divide-y divide-line border-t border-line">
          {shown.map((source) => (
            <SourceCard
              key={`${source.source}-${source.chunk_id ?? source.text}`}
              source={source}
              rank={sources.indexOf(source) + 1}
              onViewDocument={onViewDocument}
              showScores={showScores}
            />
          ))}
        </ol>
      ) : (
        <div className="mt-6 text-center text-muted">
          <p>No passages match.</p>
          <button
            type="button"
            onClick={() => {
              setAct('ALL');
              setSearch('');
            }}
            className="btn mt-3"
          >
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
