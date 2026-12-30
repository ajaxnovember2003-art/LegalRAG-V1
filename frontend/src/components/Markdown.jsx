import { createContext, useContext } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertTriangle, Check } from 'lucide-react';
import { actKey } from '../utils/formatters';

const ProofContext = createContext({ proofs: [] });

/** The backend marks citations and quotes with "#proof-N" links; show those as buttons. */
function ProofLink({ href = '', children }) {
  const { proofs, onOpenProof, openProof } = useContext(ProofContext);
  const proof = proofs[href.match(/^#proof-(\d+)$/)?.[1]];
  if (!proof) return <a href={href} className="link">{children}</a>;

  const isQuote = proof.kind === 'quote';
  const isWarning = !['found', 'mentioned'].includes(proof.status);
  const Icon = isWarning ? AlertTriangle : Check;
  const label = isQuote ? <><Icon className="h-3.5 w-3.5" aria-hidden="true" />{children}</> : children;
  const style = `cite ${isQuote ? 'check' : ''} ${isWarning ? 'warn' : ''}`;

  if (!proof.section_num) return <span className="check text-warn">{label}</span>;
  return (
    <>
      <button
        type="button"
        data-act={actKey(proof.statute_code)}
        aria-current={proof === openProof || undefined}
        onClick={() => onOpenProof(proof)}
        title={`Open Section ${proof.section_num}, ${proof.statute_short}`}
        className={style}
      >
        {label}
      </button>
      {proof.status === 'not_retrieved' && <span className="text-sm font-normal text-warn"> ({proof.label})</span>}
    </>
  );
}

const COMPONENTS = { a: ProofLink };

export default function Markdown({ children, className = '', proofs = [], onOpenProof, openProof }) {
  return (
    <ProofContext.Provider value={{ proofs, onOpenProof, openProof }}>
      <div className={`markdown ${className}`}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>{children}</ReactMarkdown>
      </div>
    </ProofContext.Provider>
  );
}
