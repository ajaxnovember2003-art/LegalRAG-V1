import { Shield, X, Scale, FileText, Check } from 'lucide-react';
import Modal from './Modal';

export default function TermsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <Modal
      onClose={onClose}
      className="flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      aria-labelledby="terms-modal-title"
    >
      <div 
        className="relative w-full max-w-2xl rounded-2xl bg-[var(--surface-primary)] border border-[var(--surface-border)] shadow-2xl p-6 sm:p-7 overflow-y-auto max-h-[90vh] animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[var(--navy-900)] transition-colors cursor-pointer"
          aria-label="Close dialog"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5 border-b border-[var(--surface-border)] pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--gold-500)]/15 border border-[var(--gold-400)]/30 text-[var(--gold-400)] shrink-0">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <h2 id="terms-modal-title" className="text-lg font-bold text-white">Terms of Use & Legal Disclaimer</h2>
            <p className="text-xs text-[var(--text-muted)] font-code">Codified Indian Criminal Law Reform (BNS, BNSS, BSA 2023)</p>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200">
            <strong className="block mb-1 font-bold text-amber-300">1. Informational & Research Use Only — Not Formal Legal Advice</strong>
            LegalRAG is an automated statutory intelligence and research retrieval system. It does not provide legal representation, formal legal opinion, or advocate-client consultation. Users must verify statutory provisions against official Gazette of India publications before relying upon them in legal proceedings.
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-1">2. Statutory Scope & Repealed Colonial Codes</h3>
            LegalRAG indexes the tripartite criminal statutes enacted by the Parliament of India in 2023:
            <ul className="list-disc list-inside mt-1.5 space-y-1 text-slate-400">
              <li><strong>Bharatiya Nyaya Sanhita (BNS, 2023)</strong> — Repealed Indian Penal Code (IPC, 1860)</li>
              <li><strong>Bharatiya Nagarik Suraksha Sanhita (BNSS, 2023)</strong> — Repealed Code of Criminal Procedure (CrPC, 1973)</li>
              <li><strong>Bharatiya Sakshya Adhiniyam (BSA, 2023)</strong> — Repealed Indian Evidence Act (IEA, 1872)</li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-1">3. How Answers Are Grounded</h3>
            Answers are written by an AI model from retrieved passages of the three Acts, and link to those passages. LegalRAG checks that cited sections appear in the passages, not that every statement is correct. It is designed to say when the passages do not answer a question, but it can still make mistakes.
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-1">4. Privacy & Research Data Handling</h3>
            Your question and the retrieved passages are sent to Google Gemini to write the answer. History and bookmarks are stored locally in your browser storage.
          </div>
        </div>

        {/* Footer action */}
        <div className="mt-6 pt-4 border-t border-[var(--surface-border)] flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-[var(--gold-500)] to-[var(--gold-400)] text-[var(--navy-950)] font-bold text-xs sm:text-sm hover:brightness-105 transition-all cursor-pointer shadow-md"
          >
            I Understand & Agree
          </button>
        </div>
      </div>
    </Modal>
  );
}
