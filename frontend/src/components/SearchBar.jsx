import { useEffect, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';

export default function SearchBar({ onSubmit, loading, initialQuery = '' }) {
  const [query, setQuery] = useState(initialQuery);
  const inputRef = useRef(null);

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery);
  }, [initialQuery]);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed && !loading) onSubmit(trimmed);
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      aria-label="Ask a legal question"
      className="flex items-center gap-1 rounded-xl border border-[#8ba3a7] bg-white p-1.5 focus-within:border-rail focus-within:ring-2 focus-within:ring-rail/25"
    >
      <input
        ref={inputRef}
        id="legal-search-input"
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Ask about the BNS, BNSS or BSA"
        disabled={loading}
        aria-label="Your question"
        autoComplete="off"
        className="flex-1 min-w-0 h-11 px-3 bg-transparent outline-none disabled:text-muted"
      />
      {query && !loading && (
        <button
          type="button"
          onClick={() => {
            setQuery('');
            inputRef.current?.focus();
          }}
          aria-label="Clear question"
          className="btn btn-icon"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      <button type="submit" disabled={!query.trim() || loading} className="btn btn-primary h-11 px-5">
        {loading ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Asking</> : 'Ask'}
      </button>
    </form>
  );
}
