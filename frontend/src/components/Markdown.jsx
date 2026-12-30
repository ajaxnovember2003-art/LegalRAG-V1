import { createContext, useContext } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const ProofContext = createContext({ proofs: [] });

/** The backend marks citations and quotes with "#proof-N" links; show those as buttons. */
function ProofLink({ href = '', children }) {
  const { proofs, onOpenProof } = useContext(ProofContext);
  const proof = proofs[href.match(/^#proof-(\d+)$/)?.[1]];
  if (!proof) return <a href={href}>{children}</a>;

  const colour = {
    found: 'text-[var(--gold-300)]',
    mentioned: 'text-slate-300',
  }[proof.status] || 'text-amber-300';
  const pill = proof.kind === 'quote'
    ? 'text-xs font-code font-normal not-italic px-1.5 py-0.5 rounded border border-current'
    : '';
  const warning = proof.status === 'not_retrieved' && (
    <span className="text-xs font-code font-normal not-italic text-amber-300"> ({proof.label})</span>
  );

  if (!proof.section_num) return <span className={`${colour} ${pill}`}>{children}</span>;
  return (
    <>
      <button
        type="button"
        onClick={() => onOpenProof(proof)}
        title={`Open Section ${proof.section_num}, ${proof.statute_short}`}
        className={`${colour} ${pill} text-left cursor-pointer underline underline-offset-4 decoration-dotted hover:decoration-solid`}
      >
        {children}
      </button>
      {warning}
    </>
  );
}

const COMPONENTS = { a: ProofLink };

export default function Markdown({ children, className = '', proofs = [], onOpenProof }) {
  return (
    <ProofContext.Provider value={{ proofs, onOpenProof }}>
      <div className={`markdown ${className}`}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>{children}</ReactMarkdown>
      </div>
    </ProofContext.Provider>
  );
}
