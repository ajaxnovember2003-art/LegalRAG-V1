import { useState } from 'react';
import { useLegalRAG } from '../hooks/useLegalRAG';
import SearchBar from '../components/SearchBar';
import QuerySuggestions from '../components/QuerySuggestions';
import AnswerCard from '../components/AnswerCard';
import SourcesPanel from '../components/SourcesPanel';
import RetrievalTrace from '../components/RetrievalTrace';
import EvidencePanel from '../components/EvidencePanel';
import DocumentViewer from '../components/DocumentViewer';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';

export default function Home({ selectedHistoryQuery }) {
  const {
    query,
    result,
    loading,
    error,
    ask,
    clear,
  } = useLegalRAG();

  const [activeDocument, setActiveDocument] = useState(null);

  // Handle submitting query from SearchBar
  const handleSubmit = (queryString) => {
    ask(queryString);
  };

  // Handle retry
  const handleRetry = () => {
    if (query) {
      ask(query);
    }
  };

  // Inspect source passage in modal
  const handleInspectDocument = (source) => {
    setActiveDocument(source);
  };

  const hasActiveResult = Boolean(result || loading || error);

  return (
    <div className="w-full max-w-5xl 2xl:max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-10">
      {!hasActiveResult ? (
        <EmptyState onSelectExample={handleSubmit}>
          <SearchBar
            onSubmit={handleSubmit}
            loading={loading}
            initialQuery={selectedHistoryQuery}
          />
        </EmptyState>
      ) : (
        <div className="space-y-6 animate-fade-in">
          {/* Top Search Bar */}
          <section aria-label="Search Legal Knowledge Base">
            <SearchBar
              onSubmit={handleSubmit}
              loading={loading}
              initialQuery={selectedHistoryQuery || query}
              isCompact={true}
            />
          </section>

          {/* Loading state */}
          {loading && <LoadingState query={query} />}

          {/* Error state */}
          {error && !loading && (
            <ErrorState error={error} onRetry={handleRetry} />
          )}

          {/* Active Results Display */}
          {!loading && result && (
            <div className="space-y-6">
              <AnswerCard
                result={result}
                onSelectSource={handleInspectDocument}
                onSelectQuery={handleSubmit}
              />

              <EvidencePanel
                sources={result.sources}
                onSelectSource={handleInspectDocument}
              />

              <RetrievalTrace
                stages={result.pipeline_stages}
                processingTime={result.processing_time_seconds}
                sourcesCount={result.sources?.length}
              />

              <SourcesPanel
                sources={result.sources}
                onViewDocument={handleInspectDocument}
              />
            </div>
          )}
        </div>
      )}

      {/* Full Document / Passage Inspector Modal */}
      {activeDocument && (
        <DocumentViewer
          source={activeDocument}
          onClose={() => setActiveDocument(null)}
        />
      )}
    </div>
  );
}
