import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingState({ query }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="legal-card p-5 sm:p-6 animate-fade-in" aria-busy="true">
      {query && <p className="text-sm sm:text-base font-medium text-white italic mb-4">"{query}"</p>}

      <div className="flex items-center gap-2.5 text-sm text-slate-300 mb-5">
        <Loader2 className="h-4.5 w-4.5 shrink-0 animate-spin text-[var(--gold-400)]" />
        <p role="status">Searching the Acts and writing an answer. This usually takes 10 to 20 seconds.</p>
        <span className="ml-auto shrink-0 font-code text-xs text-[var(--gold-400)]">{seconds}s</span>
      </div>

      <div className="space-y-3" aria-hidden="true">
        <div className="h-4 w-3/4 shimmer" />
        <div className="h-4 w-full shimmer" />
        <div className="h-4 w-5/6 shimmer" />
      </div>
    </div>
  );
}
