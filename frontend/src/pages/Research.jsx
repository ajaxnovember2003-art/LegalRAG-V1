import { useState, useEffect } from 'react';
import { Pause, Play } from 'lucide-react';
import { Link } from 'react-router-dom';

const PIPELINE_STAGES = [
  {
    id: 0,
    number: '1',
    title: 'Statutory Passage Preparation',
    summary: 'Ingests and segments PDFs of the three Acts into sentence-based passages of about 1,800 characters with up to 300 characters of overlap, keeping page references.',
    specs: [
      { label: 'Corpus Scope', val: 'Bharatiya Nyaya Sanhita, BNSS, and BSA (2023 Enactments)' },
      { label: 'Chunking Strategy', val: 'Whole sentences, about 1,800 characters, up to 300 overlap' },
      { label: 'Metadata Preservation', val: 'Act name, Section number, PDF page, and Part/Chapter' }
    ],
    techDetails: 'PyMuPDF text extraction with a custom sentence-based chunker, generating indexed statutory chunks stored with page numbers.'
  },
  {
    id: 1,
    number: '2',
    title: 'Dual-Stream Retrieval',
    summary: 'Executes parallel dense vector search (sentence-transformers) and sparse BM25 lexical keyword search across all cataloged criminal statutes.',
    specs: [
      { label: 'Lexical Stream', val: 'BM25Okapi for exact statutory sections (e.g., "Section 103 BNS")' },
      { label: 'Semantic Stream', val: 'Dense embeddings for conceptual meaning & colloquial queries' },
      { label: 'Candidate Pool', val: 'Retrieves top-50 candidate passages from each stream' }
    ],
    techDetails: 'BM25Okapi lexical index (k1=1.5, b=0.75) alongside ChromaDB 384-dimensional cosine vector space, ensuring zero loss of specific numerical section citations.'
  },
  {
    id: 2,
    number: '3',
    title: 'Rank Fusion & Cross-Attention',
    summary: 'Merges lexical and semantic candidate lists using Reciprocal Rank Fusion (RRF), then performs deep joint query-passage cross-attention to isolate operative provisions.',
    specs: [
      { label: 'Rank Fusion', val: 'Reciprocal Rank Fusion (constant k=60) normalizes different score scales' },
      { label: 'Cross-Encoder', val: 'ms-marco-MiniLM-L-6-v2 evaluates full query-passage interaction' },
      { label: 'Filtration', val: 'Separates substantive operative provisions from index/TOC pages' }
    ],
    techDetails: 'RRF algorithm: R(d) = sum(1 / (60 + rank_i(d))). Cross-encoder jointly encodes [query, passage] through multi-head self-attention layers to compute relevance logits.'
  },
  {
    id: 3,
    number: '4',
    title: 'Window Expansion & Citation Check',
    summary: 'Expands contiguous statutory sections (±1 chunk) to capture adjacent provisos and exceptions, then checks that each cited section appears in the retrieved passages.',
    specs: [
      { label: 'Context Expansion', val: 'Attaches contiguous chunks to prevent missing statutory exceptions' },
      { label: 'Strict Grounding', val: 'Instructs the model to quote and cite the retrieved sections' },
      { label: 'Abstention Policy', val: 'Instructed to abstain if evidence is insufficient or question falls outside corpus' }
    ],
    techDetails: 'Context window expansion (±1 contiguous chunk ID) with Google Gemini Flash legal synthesis prompt, followed by independent regex and metadata citation audit.'
  }
];

const DESIGN_DECISIONS = [
  {
    title: 'Why use keyword and semantic search together?',
    what: 'Runs sparse BM25 lexical indexing in parallel with dense neural embeddings for every legal query.',
    why: 'Semantic embeddings understand user intent but frequently miss exact section numerals like "Section 103". BM25 is strong at matching section numbers.',
    benefit: 'Exact section numbers and plain-language questions can both find the right passage.'
  },
  {
    title: 'Why combine results using Reciprocal Rank Fusion?',
    what: 'Merges candidate rankings using position-based harmonic scoring rather than raw similarity scores.',
    why: 'BM25 produces unbounded scores, while vector cosine similarity ranges from -1 to 1. RRF normalizes heterogeneous scales without distortion.',
    benefit: 'Sections found by both searches rise towards the top.'
  },
  {
    title: 'Why rerank with deep cross-attention?',
    what: 'Feeds the legal query and candidate statutory passage simultaneously into a cross-encoder neural network.',
    why: 'Bi-encoders encode queries and passages separately into single vectors, missing subtle legal nuances and exceptions. Cross-attention reads every word together.',
    benefit: 'Pushes less relevant passages down and favours operative penal sections over incidental definitions.'
  },
  {
    title: 'Why expand adjacent statutory windows?',
    what: 'Automatically retrieves chunks located immediately before and after the top-ranked statutory section.',
    why: 'In Indian criminal statutes, general rules are often immediately qualified by essential provisos and exceptions in the subsequent paragraph.',
    benefit: 'Reduces the risk of citing an offence while missing its defences or exceptions.'
  },
  {
    title: 'Why perform independent citation verification?',
    what: 'Finds each section cited in the answer and checks that it appears in the retrieved passages. It also compares quotations word for word with the retrieved text, and flags figures the passages never mention.',
    why: 'Large Language Models are prone to hallucinating plausible-sounding section numbers or confusing old IPC sections with new BNS sections.',
    benefit: 'Catches many wrong citations. An exact quote can still be misinterpreted, so it cannot prove that a statement is true.'
  },
  {
    title: 'Why distinguish operative sections from table of contents?',
    what: 'Filters out index and table of contents pages using structural heuristic filters.',
    why: 'Index pages frequently match search keywords because they list all sections, but contain no substantive penal law.',
    benefit: 'Ensures the AI synthesizes actual legal text rather than summarizing an index table.'
  }
];

const TECHNICAL_SPECS = [
  {
    category: 'Ingestion & Indexing',
    items: [
      { key: 'Source Documents', value: 'PDFs of BNS 2023, BNSS 2023 and BSA 2023' },
      { key: 'Text Extraction', value: 'PyMuPDF with precise page-boundary and chapter heading tracking' },
      { key: 'Chunk Size / Overlap', value: 'About 1,800 characters / up to 300 characters, split at sentences' },
      { key: 'Lexical Engine', value: 'BM25Okapi' },
      { key: 'Dense Vector Engine', value: 'ChromaDB persistent vector store with cosine distance metric' }
    ]
  },
  {
    category: 'Retrieval & Reranking',
    items: [
      { key: 'Embedding Model', value: 'sentence-transformers/all-MiniLM-L6-v2 (384 dimensions)' },
      { key: 'RRF Parameter', value: 'k = 60 reciprocal rank fusion smoothing constant' },
      { key: 'Reranker Model', value: 'cross-encoder/ms-marco-MiniLM-L-6-v2 (joint attention scoring)' },
      { key: 'Window Expansion', value: '±1 contiguous chunk offset expansion around operative provisions' },
      { key: 'Top-K Retrieval', value: 'Top 50 lexical + 50 dense candidates fused into top 5 reranked sections' }
    ]
  },
  {
    category: 'Synthesis & Guardrails',
    items: [
      { key: 'Primary LLM', value: 'Gemini 3.5 Flash-Lite, with slower Gemini models as backup' },
      { key: 'Fallback Architecture', value: 'Shows the retrieved passages, clearly marked, when Gemini is unavailable' },
      { key: 'Citation Format', value: 'Section [N], [Statute Name] (PDF page [P])' },
      { key: 'Abstention Policy', value: 'Instructed to say when the passages do not answer the question' }
    ]
  }
];

export default function Research() {
  const [viewMode, setViewMode] = useState('flow'); // 'flow' (2D default) | 'isometric' (3D) | 'frontal' (3D tilt)
  const [selectedLayerId, setSelectedLayerId] = useState(0);
  const [isSimulating, setIsSimulating] = useState(false);

  // Play once from the first step to the last.
  useEffect(() => {
    if (!isSimulating) return undefined;
    if (selectedLayerId === PIPELINE_STAGES.length - 1) {
      setIsSimulating(false);
      return undefined;
    }
    const timer = setTimeout(() => setSelectedLayerId(selectedLayerId + 1), 2000);
    return () => clearTimeout(timer);
  }, [isSimulating, selectedLayerId]);

  const selectedLayer = PIPELINE_STAGES[selectedLayerId];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
      <h1 className="text-[1.75rem] sm:text-3xl font-bold tracking-tight">How LegalRAG works</h1>
      <p className="mt-3 max-w-[68ch] sm:text-lg text-muted">
        LegalRAG finds relevant passages in the Acts, asks an AI model to answer from them, and then checks the citations. This lowers the risk of made-up law but does not remove it, so check the linked source.
      </p>
      <p className="mt-3 max-w-[68ch]">
        General chatbots can confuse repealed British colonial laws (IPC 1860, CrPC 1973) with the new 2023 criminal codes. LegalRAG retrieves passages from the new Acts, combines keyword and semantic rankings, and checks that cited sections appear in those passages.
      </p>

      <section aria-label="Steps from question to answer" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold tracking-tight">Four steps</h2>
          <div className="flex flex-wrap gap-2">
            {[['flow', 'List'], ['isometric', '3D stack'], ['frontal', '3D tilt']].map(([mode, label]) => (
              <button key={mode} type="button" aria-pressed={viewMode === mode} onClick={() => setViewMode(mode)} className="btn">{label}</button>
            ))}
            <button type="button" onClick={() => {
              if (!isSimulating) setSelectedLayerId(0);
              setIsSimulating(!isSimulating);
            }} className="btn btn-primary">
              {isSimulating ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isSimulating ? 'Pause' : 'Play the steps'}
            </button>
          </div>
        </div>

        <div className="mt-5 grid lg:grid-cols-[5fr_6fr] rounded-xl overflow-hidden">
          <div className={`on-colour bg-rail text-white p-3 sm:p-4 min-w-0 ${viewMode === 'flow' ? '' : 'stack-3d grid place-items-center min-h-96 overflow-hidden'}`}>
            <div className={`w-full space-y-1 ${{ isometric: 'is-stack max-w-xs', frontal: 'is-tilt max-w-xs' }[viewMode] || ''}`}>
              {(viewMode === 'flow' ? PIPELINE_STAGES : [...PIPELINE_STAGES].reverse()).map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  aria-pressed={selectedLayerId === stage.id}
                  onClick={() => setSelectedLayerId(stage.id)}
                  style={viewMode === 'flow' ? undefined : { transform: `translateZ(${stage.id * 28}px)` }}
                  className={`w-full flex items-baseline gap-3 rounded-lg px-4 py-4 text-left font-semibold ${
                    selectedLayerId === stage.id ? 'bg-gold text-ink' : viewMode === 'flow' ? 'hover:bg-rail-up' : 'bg-rail-up'
                  }`}
                >
                  <span className="tabular-nums">{stage.number}</span> {stage.title}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-wash p-5 sm:p-7 min-w-0">
            <h3 className="text-xl font-semibold">{selectedLayer.title}</h3>
            <p className="mt-2">{selectedLayer.summary}</p>
            <dl className="mt-5 space-y-3">
              {selectedLayer.specs.map((item) => (
                <div key={item.label}>
                  <dt className="font-semibold">{item.label}</dt>
                  <dd className="text-muted">{item.val}</dd>
                </div>
              ))}
            </dl>
            <details className="mt-4">
              <summary className="py-2 font-medium">Technical detail</summary>
              <p className="mt-1 text-[0.9375rem] text-muted">{selectedLayer.techDetails}</p>
            </details>
          </div>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight">Why it is built this way</h2>
        <p className="mt-2 max-w-[65ch] text-muted">
          Each choice is meant to reduce made-up citations and make answers easier to check.
        </p>
        <div className="mt-5 divide-y divide-line border-y border-line">
          {DESIGN_DECISIONS.map((item, i) => (
            <details key={item.title} open={i === 0}>
              <summary className="py-4 text-lg font-semibold">{item.title}</summary>
              <div className="pb-6 grid md:grid-cols-3 gap-x-8 gap-y-4">
                {[['What it does', item.what], ['Why', item.why], ['What you get', item.benefit]].map(([label, text]) => (
                  <div key={label}>
                    <h3 className="font-semibold text-rail">{label}</h3>
                    <p className="mt-1 text-[0.9375rem]">{text}</p>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      </section>

      <details className="mt-14">
        <summary className="py-2 text-2xl font-bold tracking-tight">Technical specifications</summary>
        <div className="mt-4 space-y-8">
          {TECHNICAL_SPECS.map((group) => (
            <section key={group.category}>
              <h3 className="text-lg font-semibold">{group.category}</h3>
              <dl className="mt-2 divide-y divide-line border-y border-line">
                {group.items.map((spec) => (
                  <div key={spec.key} className="py-2.5 sm:grid sm:grid-cols-[14rem_1fr] gap-4">
                    <dt className="font-medium">{spec.key}</dt>
                    <dd className="text-muted">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </details>

      <div className="mt-14 flex flex-wrap items-center gap-4">
        <Link to="/" className="btn btn-primary h-11 px-5">Ask a question</Link>
        <p className="text-muted">Then open a citation to see the check for yourself.</p>
      </div>
    </div>
  );
}
