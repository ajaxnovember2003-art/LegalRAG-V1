import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function ErrorState({ error, onRetry }) {
  if (!error) return null;

  const message = (typeof error === 'string' ? error : error.message) || 'An unknown error occurred.';
  const keyMissing = message.includes('GEMINI_API_KEY');
  const offline = ['offline', 'Cannot connect', 'Network Error'].some((text) => message.includes(text));

  return (
    <div role="alert" className="rounded-xl bg-bad-wash p-5 sm:p-6">
      <h1 className="flex items-center gap-2 text-lg font-semibold text-bad">
        <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" /> Your question was not answered
      </h1>
      <p className="mt-2">{message}</p>

      {keyMissing && (
        <div className="mt-4">
          <p>Add your Gemini key to the <code>.env</code> file in the project root, then try again:</p>
          <code className="mt-2 block rounded-lg bg-white p-3 text-sm select-all">GEMINI_API_KEY=your_gemini_api_key_here</code>
        </div>
      )}
      {offline && (
        <div className="mt-4">
          <p>Start the backend on port 8000, then try again:</p>
          <code className="mt-2 block rounded-lg bg-white p-3 text-sm select-all">python -m src.api</code>
        </div>
      )}

      {onRetry && (
        <button type="button" onClick={onRetry} className="btn btn-primary mt-5">
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}
