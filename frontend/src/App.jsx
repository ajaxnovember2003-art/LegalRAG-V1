import { useCallback, useEffect, useRef, useState } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useLegalRAG } from './hooks/useLegalRAG';
import Sidebar from './components/Sidebar';
import Research from './pages/Research';
import Document from './pages/Document';
import SearchBar from './components/SearchBar';
import AnswerCard from './components/AnswerCard';
import SourcesPanel from './components/SourcesPanel';
import RetrievalTrace from './components/RetrievalTrace';
import DocumentViewer from './components/DocumentViewer';
import LoadingState from './components/LoadingState';
import ErrorState from './components/ErrorState';
import EmptyState from './components/EmptyState';
import TermsModal from './components/TermsModal';
import Modal from './components/Modal';
import ProofPane from './components/ProofPane';

function useMedia(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

export default function App() {
  const navigate = useNavigate();
  const {
    loading,
    result,
    error,
    recentSearches,
    submitQuery,
    clearHistory,
    deleteHistoryItem,
  } = useLegalRAG();

  const [activeDocument, setActiveDocument] = useState(null);
  const [activeQueryText, setActiveQueryText] = useState('');
  const [isDisclaimerOpen, setIsDisclaimerOpen] = useState(false);

  const isWide = useMedia('(min-width: 1024px)'); // room for the Act beside the answer
  const isRoomy = useMedia('(min-width: 1280px)'); // and for the side rail as well
  const page = useLocation().pathname.split('/')[1];
  const mainRef = useRef(null);

  useEffect(() => {
    mainRef.current.scrollTop = 0;
  }, [page]);

  const [openProof, setOpenProof] = useState(null);
  const proofOpener = useRef(null);
  const showBeside = isWide && Boolean(result && openProof);

  // Show the first proof without a click, but only where it does not cover the answer.
  useEffect(() => {
    const { proofs = [], is_abstention } = result?.verification || {};
    proofOpener.current = null;
    setOpenProof(
      (isWide && !is_abstention && proofs.find((p) => p.kind === 'section' && p.status === 'found')) || null
    );
  }, [result]);

  // A pane opened beside the answer must not turn into a pop-up when the window narrows.
  useEffect(() => {
    if (!isWide) setOpenProof(null);
  }, [isWide]);

  const handleOpenProof = useCallback((proof) => {
    proofOpener.current = document.activeElement;
    setOpenProof(proof);
  }, []);

  const closeProof = () => {
    setOpenProof(null);
    if (isWide) proofOpener.current?.focus();
  };

  const handleSelectQuery = (question) => {
    setActiveQueryText(question);
    submitQuery(question);
    navigate('/');
  };

  const ask = (question) => {
    setActiveQueryText(question);
    submitQuery(question);
  };

  const searchBar = <SearchBar onSubmit={ask} loading={loading} initialQuery={activeQueryText} />;
  const directory = <Document onSelectQuery={handleSelectQuery} />;

  const workspace = result || loading || error ? (
    <div className="h-full flex print-flow">
      <div className="flex-1 min-w-0 flex flex-col print-flow">
        <div className="flex-1 min-h-0 overflow-y-auto print-flow">
          <div className="max-w-4xl mx-auto px-4 sm:px-8 xl:px-12 py-6 sm:py-10">
            {loading && <LoadingState query={activeQueryText} />}

            {error && !loading && (
              <ErrorState error={error} onRetry={() => activeQueryText && submitQuery(activeQueryText)} />
            )}

            {!loading && result && (
              <>
                <AnswerCard
                  result={result}
                  onSelectQuery={handleSelectQuery}
                  onOpenProof={handleOpenProof}
                  openProof={openProof}
                />
                <details className="mt-8 border-t border-line pt-4 no-print">
                  <summary className="py-2 font-semibold">How this answer was found</summary>
                  <div className="mt-4 space-y-10">
                    <RetrievalTrace stages={result.pipeline_stages} processingTime={result.processing_time_seconds} />
                    <SourcesPanel sources={result.sources} onViewDocument={setActiveDocument} />
                  </div>
                </details>
              </>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-line bg-white no-print">
          <div className="max-w-4xl mx-auto px-4 sm:px-8 xl:px-12 py-3">
            {searchBar}
            <p className="mt-2 text-[0.8125rem] text-muted">
              For research only, not legal advice. AI can make mistakes, so check the linked section.
            </p>
          </div>
        </div>
      </div>

      {showBeside && (
        <div className="w-[25rem] xl:w-[27.5rem] 2xl:w-[34rem] shrink-0 no-print">
          <ProofPane proof={openProof} onClose={closeProof} />
        </div>
      )}
      {!isWide && result && openProof && (
        <Modal onClose={closeProof} className="bg-rail/70 pt-10" aria-label="Text of the Act">
          <ProofPane proof={openProof} onClose={closeProof} />
        </Modal>
      )}
      {activeDocument && <DocumentViewer source={activeDocument} onClose={() => setActiveDocument(null)} />}
    </div>
  ) : (
    <EmptyState onSelectExample={handleSelectQuery}>{searchBar}</EmptyState>
  );

  return (
    <div className="h-dvh flex flex-col lg:flex-row print-flow">
      <Sidebar
        recentSearches={recentSearches}
        onSelectQuery={handleSelectQuery}
        onClearHistory={clearHistory}
        onDeleteQuery={deleteHistoryItem}
        onOpenDisclaimer={() => setIsDisclaimerOpen(true)}
        activeQuery={activeQueryText}
        compact={showBeside && !isRoomy}
      />

      <main ref={mainRef} className="flex-1 min-w-0 min-h-0 overflow-y-auto print-flow">
        <Routes>
          <Route path="/" element={workspace} />
          <Route path="/how-it-works" element={<Research />} />
          <Route path="/research" element={<Research />} />
          <Route path="/statutes" element={directory} />
          <Route path="/statutes/:actCode" element={directory} />
          <Route path="/statutes/:actCode/:sectionSlug" element={directory} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <TermsModal isOpen={isDisclaimerOpen} onClose={() => setIsDisclaimerOpen(false)} />
    </div>
  );
}
