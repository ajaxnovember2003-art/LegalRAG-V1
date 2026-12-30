const STAGE_DETAILS = [
  'Searches the three Acts by meaning (sentence-transformers) and by keyword (BM25) at the same time.',
  'Merges the two ranked lists with Reciprocal Rank Fusion (k = 60) and keeps the top 50.',
  'Scores each passage against the question with a cross-encoder (ms-marco-MiniLM-L-6-v2) and keeps the top 5.',
  'Adds the passage before and after each one, so provisos and exceptions are not lost.',
  'Sends the passages to Google Gemini, which writes the answer and cites sections.',
  'Compares every cited section and quotation with the retrieved passages.',
];

export default function RetrievalTrace({ stages = [], processingTime }) {
  if (!stages?.length) return null;

  return (
    <section aria-label="Steps">
      <h2 className="text-xl font-semibold">Steps</h2>
      {processingTime != null && <p className="mt-1 text-muted">{stages.length} steps in {processingTime}s</p>}
      <ol className="mt-4 list-decimal pl-6 space-y-3 marker:font-semibold marker:text-rail">
        {stages.map((name, i) => (
          <li key={name} className="pl-1">
            <span className="font-medium">{name}</span>
            <span className="block text-[0.9375rem] text-muted">{STAGE_DETAILS[i]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
