import { Link } from 'react-router-dom';

const SUGGESTIONS = [
  { act: 'bns', section: 'BNS 103', q: 'What is the punishment for murder under Section 103 of BNS 2023?' },
  { act: 'bnss', section: 'BNSS 173', q: 'What is the procedure for zero FIR under BNSS 2023?' },
  { act: 'bsa', section: 'BSA 63', q: 'How is electronic evidence made admissible under Section 63 of BSA 2023?' },
  { act: 'bnss', section: 'BNSS 480', q: 'What are the conditions for grant of bail under Section 480 BNSS?' },
];

const ACTS = [
  { act: 'bns', short: 'BNS', name: 'Bharatiya Nyaya Sanhita', about: 'Offences and punishments. Replaced the IPC.' },
  { act: 'bnss', short: 'BNSS', name: 'Bharatiya Nagarik Suraksha Sanhita', about: 'Police and court procedure. Replaced the CrPC.' },
  { act: 'bsa', short: 'BSA', name: 'Bharatiya Sakshya Adhiniyam', about: 'Evidence. Replaced the Evidence Act.' },
];

export default function EmptyState({ children, onSelectExample }) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 pt-8 sm:pt-16 pb-12">
      <h1 className="text-[1.75rem] sm:text-4xl font-bold tracking-tight">Ask about India’s new criminal laws</h1>
      <p className="mt-3 mb-6 max-w-[60ch] text-muted sm:text-lg">
        Every citation opens the Act beside the answer, so you can check the words yourself.
      </p>

      {children}

      <ul className="mt-4 divide-y divide-line">
        {SUGGESTIONS.map(({ act, section, q }) => (
          <li key={q} data-act={act}>
            <button
              type="button"
              onClick={() => onSelectExample(q)}
              className="w-full flex items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-(--act-wash)"
            >
              <span className="act-tag w-20 text-center shrink-0">{section}</span>
              {q}
            </button>
          </li>
        ))}
      </ul>

      <nav aria-label="Browse an Act" className="mt-10 grid sm:grid-cols-3 rounded-xl overflow-hidden">
        {ACTS.map(({ act, short, name, about }) => (
          <Link
            key={act}
            to={`/statutes/${act}-2023`}
            data-act={act}
            className="on-colour bg-(--act) text-white p-5 hover:brightness-110 focus-visible:-outline-offset-4"
          >
            <span className="block text-2xl font-bold">{short}</span>
            <span className="block mt-1 font-medium leading-snug">{name}</span>
            <span className="block mt-2 text-sm">{about}</span>
          </Link>
        ))}
      </nav>
      <p className="mt-3 text-sm text-muted">
        In force from 1 July 2024. LegalRAG checks that cited sections appear in the passages it found and that quotes
        match them. It does not prove every statement.
      </p>

      <details className="mt-8">
        <summary className="py-2 font-medium">See an example answer</summary>
        <div data-act="bns" className="mt-2 rounded-xl bg-(--act-wash) p-5 space-y-3">
          <p className="font-semibold">What is the punishment for murder?</p>
          <p>
            <strong className="font-semibold">Section 103(1), Bharatiya Nyaya Sanhita, 2023:</strong> Whoever commits murder shall be punished with death or imprisonment for life, and shall also be liable to fine.
          </p>
          <p>
            <strong className="font-semibold">Section 103(2), Bharatiya Nyaya Sanhita, 2023:</strong> When a group of five or more persons acting in concert commits murder on the ground of race, caste or community, sex, place of birth, language, personal belief or any other similar ground each member of such group shall be punished with death or with imprisonment for life, and shall also be liable to fine.
          </p>
          <p className="text-sm text-muted">Source: Section 103 BNS (PDF pages 125–126)</p>
          <button type="button" onClick={() => onSelectExample(SUGGESTIONS[0].q)} className="btn">Ask this question live</button>
        </div>
      </details>
    </div>
  );
}
