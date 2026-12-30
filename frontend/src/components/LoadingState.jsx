import { useEffect, useState } from 'react';

export default function LoadingState({ query }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div aria-busy="true">
      {query && <h1 className="text-2xl sm:text-[1.75rem] font-bold tracking-tight">{query}</h1>}
      <div className="mt-4 mb-6 flex items-baseline justify-between gap-4 text-muted">
        <p role="status">Searching the Acts and writing an answer. This usually takes 10 to 20 seconds.</p>
        <span className="tabular-nums font-medium text-ink">{seconds}s</span>
      </div>
      <div className="space-y-3" aria-hidden="true">
        {['w-3/4', 'w-full', 'w-5/6', 'w-full', 'w-2/3'].map((width, i) => <div key={i} className={`h-4 shimmer ${width}`} />)}
      </div>
    </div>
  );
}
