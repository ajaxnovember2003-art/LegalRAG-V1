import { AlertTriangle, RefreshCw, Terminal, KeyRound } from 'lucide-react';

export default function ErrorState({ error, onRetry }) {
  if (!error) return null;

  const errorMessage = typeof error === 'string' ? error : error?.message || 'An unknown error occurred.';

  const isGeminiKeyMissing = 
    typeof errorMessage === 'string' && errorMessage.includes('GEMINI_API_KEY');

  const isConnectionRefused = 
    typeof errorMessage === 'string' && 
    (errorMessage.includes('offline') || errorMessage.includes('Cannot connect') || errorMessage.includes('Network Error'));

  return (
    <div className="legal-card border-red-500/40 bg-[var(--surface-secondary)] animate-fade-in p-5 sm:p-6 shadow-xl" role="alert">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 shrink-0">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="text-base font-bold text-white">
            Query Processing Notice
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
            {errorMessage}
          </p>

          {isGeminiKeyMissing && (
            <div className="mt-3.5 p-3.5 rounded-xl bg-[var(--navy-950)] border border-[var(--surface-border)]">
              <div className="flex items-center gap-2 text-xs text-[var(--gold-400)] font-bold mb-1">
                <KeyRound className="h-3.5 w-3.5" />
                <span>Configure Gemini API Key</span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mb-2">
                Add your key to the <code className="text-[var(--gold-300)] font-code">.env</code> file in the project root:
              </p>
              <code className="block font-code text-xs text-slate-200 bg-[var(--navy-900)] p-2.5 rounded-lg border border-[var(--surface-border)] select-all mb-2">
                GEMINI_API_KEY=your_gemini_api_key_here
              </code>
              <p className="text-[11px] text-[var(--text-muted)]">
                Then click <strong>Retry Query</strong> below to re-run your search.
              </p>
            </div>
          )}

          {isConnectionRefused && (
            <div className="mt-3.5 p-3.5 rounded-xl bg-[var(--navy-950)] border border-[var(--surface-border)]">
              <div className="flex items-center gap-2 text-xs text-[var(--gold-400)] font-bold mb-1">
                <Terminal className="h-3.5 w-3.5" />
                <span>Start LegalRAG Backend</span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mb-2">
                Ensure the FastAPI backend is running on port 8000:
              </p>
              <code className="block font-code text-xs text-slate-200 bg-[var(--navy-900)] p-2.5 rounded-lg border border-[var(--surface-border)] select-all">
                python -m src.api
              </code>
            </div>
          )}

          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[var(--gold-500)] to-[var(--gold-400)] text-[var(--navy-950)] text-xs sm:text-sm font-bold shadow-md hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry Query</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
