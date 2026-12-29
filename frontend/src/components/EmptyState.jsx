import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Check, FileText, Scale, ShieldCheck, BookOpen, Layers, Sparkles, Zap, Eye } from 'lucide-react';

const SUGGESTIONS = [
  {
    label: 'Section 103 BNS (Murder punishment)',
    act: 'BNS 2023',
    q: 'What is the punishment for murder under Section 103 of BNS 2023?'
  },
  {
    label: 'Section 173 BNSS (Zero FIR procedure)',
    act: 'BNSS 2023',
    q: 'What is the procedure for zero FIR under BNSS 2023?'
  },
  {
    label: 'Section 63 BSA (Electronic evidence)',
    act: 'BSA 2023',
    q: 'How is electronic evidence made admissible under Section 63 of BSA 2023?'
  },
  {
    label: 'Section 480 BNSS (Bail conditions)',
    act: 'BNSS 2023',
    q: 'What are the conditions for grant of bail under Section 480 BNSS?'
  }
];

export default function EmptyState({ children, onSelectExample }) {
  const [showExample, setShowExample] = useState(false);

  return (
    <div className="w-full flex flex-col items-center justify-center text-center animate-fade-in pt-4 pb-8 sm:pt-8 sm:pb-12 max-w-4xl mx-auto relative">
      
      {/* Ambient background orbs */}
      <div className="hero-orb hero-orb-gold w-[400px] h-[400px] -top-40 -right-20 z-0" />
      <div className="hero-orb hero-orb-blue w-[300px] h-[300px] top-20 -left-40 z-0" style={{ animationDelay: '-2s' }} />

      {/* Premium Logo Mark */}
      <div className="relative z-10 mb-5">
        <div className="relative">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-[var(--gold-500)]/25 to-[var(--gold-600)]/10 border border-[var(--gold-500)]/35 flex items-center justify-center shadow-lg mx-auto animate-float">
            <Scale className="h-8 w-8 sm:h-10 sm:w-10 text-[var(--gold-400)]" strokeWidth={1.5} />
          </div>
          {/* Pulse ring behind */}
          <div className="absolute inset-0 rounded-2xl animate-pulse-ring mx-auto" style={{ width: '80px', height: '80px', left: '50%', transform: 'translateX(-50%)' }} />
        </div>
      </div>

      {/* Legal Status Pill */}
      <div className="relative z-10 inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass border border-[var(--gold-500)]/25 text-[var(--gold-400)] text-xs font-medium mb-5 shadow-xs">
        <div className="status-dot status-dot-success" />
        <span className="font-code text-[11px] tracking-wide">Bharatiya Nyaya Sanhita • BNSS • BSA — Live Corpus</span>
      </div>

      {/* Hero Headline with Gradient Text */}
      <h1 className="relative z-10 text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white mb-4 leading-[1.1]">
        Indian Statutory
        <br />
        <span className="gradient-text">Intelligence</span>
      </h1>
      
      <p className="relative z-10 text-sm sm:text-base text-[var(--text-secondary)] max-w-xl mx-auto leading-relaxed mb-8 font-normal">
        Synthesize legal questions with strictly verified section citations, Official Gazette grounding, and historical colonial law transitions.
      </p>

      {/* Primary Search Input */}
      <div className="relative z-10 w-full max-w-3xl mx-auto mb-6 text-left search-glow">
        {children}
      </div>

      {/* Curated Legal Inquiries Suggestions */}
      <div className="relative z-10 w-full max-w-3xl mx-auto mb-8">
        <div className="text-[11px] font-code uppercase tracking-wider text-[var(--text-muted)] mb-3 font-semibold flex items-center justify-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-[var(--gold-400)]" />
          <span>Suggested Inquiries</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 stagger-children">
          {SUGGESTIONS.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onSelectExample && onSelectExample(s.q)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl glass hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] hover:border-[var(--gold-400)]/50 text-xs font-medium text-slate-200 hover:text-white transition-all cursor-pointer shadow-xs group"
            >
              <span className="text-[10px] font-code font-bold text-[var(--gold-400)] bg-[var(--navy-950)] px-1.5 py-0.5 rounded border border-[var(--surface-border)]">
                {s.act}
              </span>
              <span>{s.label}</span>
              <ArrowRight className="h-3 w-3 text-[var(--gold-400)] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </button>
          ))}
        </div>
      </div>

      {/* 3 Value Pillars - with glassmorphism */}
      <div className="relative z-10 w-full max-w-3xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8 text-left stagger-children">
        <div className="p-4 rounded-xl glass hover:bg-[var(--surface-elevated)]/50 transition-all group">
          <div className="flex items-center gap-2.5 text-xs font-bold text-white mb-2">
            <div className="w-8 h-8 rounded-lg bg-[var(--gold-500)]/15 border border-[var(--gold-500)]/25 flex items-center justify-center group-hover:border-[var(--gold-400)]/50 transition-colors">
              <BookOpen className="h-4 w-4 text-[var(--gold-400)]" />
            </div>
            <span>Official Gazette Grounded</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed pl-[42px]">
            Directly indexed from official Government of India Gazette PDF publications (1 July 2024).
          </p>
        </div>

        <div className="p-4 rounded-xl glass hover:bg-[var(--surface-elevated)]/50 transition-all group">
          <div className="flex items-center gap-2.5 text-xs font-bold text-white mb-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center group-hover:border-emerald-400/50 transition-colors">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            </div>
            <span>Strict Verification Audit</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed pl-[42px]">
            Every cited section number is parsed and cross-checked against retrieved statutory passages.
          </p>
        </div>

        <div className="p-4 rounded-xl glass hover:bg-[var(--surface-elevated)]/50 transition-all group">
          <div className="flex items-center gap-2.5 text-xs font-bold text-white mb-2">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/25 flex items-center justify-center group-hover:border-sky-400/50 transition-colors">
              <Layers className="h-4 w-4 text-sky-400" />
            </div>
            <span>Colonial Concordance</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed pl-[42px]">
            Provides authoritative mappings between old penal codes (IPC, CrPC, IEA) and new 2023 Sanhitas.
          </p>
        </div>
      </div>

      {/* Optional Sample Answer Preview */}
      <div className="relative z-10 w-full max-w-2xl mx-auto text-left">
        <div className="flex justify-center mb-3">
          <button
            type="button"
            onClick={() => setShowExample(!showExample)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] text-xs text-slate-300 hover:text-white transition-all cursor-pointer group"
          >
            <Eye className="h-3.5 w-3.5 text-[var(--gold-400)]" />
            <span>{showExample ? 'Hide preview example' : 'View preview legal synthesis'}</span>
            {showExample ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Collapsible Sample Answer */}
        {showExample && (
          <div className="p-5 sm:p-6 rounded-2xl glass-elevated text-xs sm:text-sm text-slate-200 space-y-3.5 animate-fade-in-scale">
            <div className="flex items-center justify-between border-b border-[var(--surface-border)] pb-2.5 text-xs font-code text-[var(--gold-400)]">
              <span className="font-semibold">Query: Punishment for murder under Section 103 BNS</span>
              <button
                type="button"
                onClick={() => onSelectExample && onSelectExample("What is the punishment for murder under Section 103 of BNS 2023?")}
                className="text-[var(--gold-400)] hover:underline flex items-center gap-1 cursor-pointer font-sans text-xs font-bold group"
              >
                <Zap className="h-3 w-3" />
                <span>Run live query</span>
                <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>

            <div className="statutory-blockquote text-xs sm:text-sm space-y-2">
              <p>
                <strong className="text-white">Section 103(1), Bharatiya Nyaya Sanhita, 2023:</strong> Whoever commits murder shall be punished with <span className="text-emerald-300 font-bold">death or imprisonment for life</span>, and shall also be liable to fine.
              </p>
              <p>
                <strong className="text-white">Section 103(2), Bharatiya Nyaya Sanhita, 2023:</strong> When a group of five or more persons acting in concert commits murder on the ground of race, caste, sex, place of birth, language, or personal belief, each person shall be punished with death or imprisonment for life, and fine.
              </p>
            </div>

            <div className="pt-2 border-t border-[var(--surface-border)] flex items-center justify-between text-[11px] font-code text-[var(--text-muted)]">
              <span>Verified Citation: Section 103 BNS (Official Gazette of India, p. 34)</span>
              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                <Check className="h-3 w-3" /> Fully Grounded
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
