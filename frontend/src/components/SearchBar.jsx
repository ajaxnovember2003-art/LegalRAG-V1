import { Search, X, ArrowRight, CornerDownLeft, Sparkles } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

export default function SearchBar({ onSubmit, loading, initialQuery = '', isCompact = false }) {
  const [query, setQuery] = useState(initialQuery);
  const inputRef = useRef(null);

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  function handleSubmit(e) {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || loading) return;
    onSubmit(trimmed);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  function handleClear() {
    setQuery('');
    inputRef.current?.focus();
  }

  return (
    <form onSubmit={handleSubmit} className="w-full" role="search" aria-label="Legal question search">
      <div className="relative group">
        <div className={`relative flex flex-col sm:flex-row sm:items-center rounded-2xl bg-[var(--surface-secondary)] border border-[var(--surface-border)] shadow-xl transition-all duration-200 focus-within:border-[var(--gold-400)] focus-within:ring-2 focus-within:ring-[var(--gold-500)]/15 focus-within:shadow-[0_8px_30px_rgba(0,0,0,0.6)] ${
          isCompact ? 'p-1.5' : 'p-2 sm:p-2.5'
        } gap-2 sm:gap-0`}>
          
          {/* Input text row */}
          <div className="flex items-center flex-1 min-w-0 w-full">
            {/* Search Icon with subtle warm gold tone */}
            <div className="pl-3 sm:pl-3.5 pr-2.5 text-[var(--gold-400)] shrink-0 flex items-center justify-center">
              <Search className={`${isCompact ? 'h-4.5 w-4.5' : 'h-5 w-5'}`} aria-hidden="true" />
            </div>

            {/* Input field */}
            <input
              ref={inputRef}
              id="legal-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question about Indian law (e.g. Section 103 BNS, Zero FIR, Electronic records)..."
              disabled={loading}
              className={`flex-1 min-w-0 bg-transparent px-1.5 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none disabled:opacity-50 font-normal leading-normal ${
                isCompact ? 'py-2 text-sm sm:text-base' : 'py-2.5 sm:py-3 text-sm sm:text-base'
              }`}
              aria-label="Legal question input"
              autoComplete="off"
              spellCheck="false"
            />

            {/* Keyboard shortcut hint when empty */}
            {!query && !loading && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-code text-[var(--text-muted)] bg-[var(--navy-900)] border border-[var(--surface-border)] mr-2 shrink-0 select-none">
                <span>Enter</span>
                <CornerDownLeft className="h-3 w-3" />
              </span>
            )}

            {/* Clear Button */}
            {query && !loading && (
              <button
                type="button"
                onClick={handleClear}
                className="p-1.5 mr-1 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                aria-label="Clear query text"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Action Button */}
          <div className="flex items-center justify-end sm:justify-center shrink-0 pr-0.5 w-full sm:w-auto">
            <button
              type="submit"
              disabled={!query.trim() || loading}
              className={`w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--gold-500)] to-[var(--gold-400)] text-[var(--navy-950)] font-bold shadow-md hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0 cursor-pointer ${
                isCompact ? 'px-4 py-2 text-xs sm:text-sm' : 'px-5 py-2.5 sm:py-3 text-xs sm:text-sm'
              }`}
              aria-label="Submit legal question"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--navy-950)] border-t-transparent" />
                  <span>Synthesizing…</span>
                </>
              ) : (
                <>
                  <span>Research Law</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
