import Modal from './Modal';

export default function TermsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <Modal
      onClose={onClose}
      className="flex items-center justify-center p-3 sm:p-6 bg-ink/60"
      aria-labelledby="terms-modal-title"
    >
      <div className="w-full max-w-2xl max-h-full overflow-y-auto rounded-xl bg-white p-6 sm:p-8">
        <h2 id="terms-modal-title" className="text-2xl font-bold tracking-tight">Legal notice</h2>

        <h3 className="mt-6 font-semibold">For research, not legal advice</h3>
        <p className="mt-1">
          LegalRAG is an automated research tool. It does not provide legal representation, a formal legal opinion or a consultation with an advocate. Check statutory provisions against official Gazette of India publications before relying on them in legal proceedings.
        </p>

        <h3 className="mt-5 font-semibold">Which laws it covers</h3>
        <ul className="mt-1 list-disc pl-5 space-y-1">
          <li>Bharatiya Nyaya Sanhita (BNS), 2023, which repealed the Indian Penal Code, 1860</li>
          <li>Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023, which repealed the Code of Criminal Procedure, 1973</li>
          <li>Bharatiya Sakshya Adhiniyam (BSA), 2023, which repealed the Indian Evidence Act, 1872</li>
        </ul>

        <h3 className="mt-5 font-semibold">How answers are written</h3>
        <p className="mt-1">
          Answers are written by an AI model from retrieved passages of the three Acts, and link to those passages. LegalRAG checks that cited sections appear in the passages, not that every statement is correct. It is designed to say when the passages do not answer a question, but it can still make mistakes.
        </p>

        <h3 className="mt-5 font-semibold">Your questions</h3>
        <p className="mt-1">
          Your question and the retrieved passages are sent to Google Gemini to write the answer. Past and saved questions are stored only in this browser.
        </p>

        <button type="button" onClick={onClose} className="btn btn-primary mt-7">I understand</button>
      </div>
    </Modal>
  );
}
