import { 
  Scale, 
  Copy, 
  Check, 
  Clock, 
  FileText, 
  BookOpen, 
  ShieldCheck, 
  AlertTriangle, 
  ThumbsUp, 
  ThumbsDown, 
  Flag, 
  Printer, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Bookmark,
  BookmarkCheck,
  Sparkles,
  ArrowRight,
  Info,
  CheckCircle2,
  XCircle,
  Share2
} from 'lucide-react';
import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { formatSourceName, formatPageRange } from '../utils/formatters';
import { submitReport } from '../services/api';

export default function AnswerCard({ result, onSelectSource, onSelectQuery }) {
  const [copiedType, setCopiedType] = useState(null); // 'text' | 'markdown' | 'citation'
  const [userRating, setUserRating] = useState(null); // 'up' | 'down'
  const [reportState, setReportState] = useState(false);
  const [reportFeedback, setReportFeedback] = useState('');
  const [reportStatus, setReportStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [reportError, setReportError] = useState('');
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showVerificationDetails, setShowVerificationDetails] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [activeSectionId, setActiveSectionId] = useState(null);

  if (!result) return null;

  const { 
    answer = '', 
    sources = [], 
    processing_time_seconds, 
    question = '',
    verification,
    follow_ups = []
  } = result;

  // Determine Grounding & Verification State honestly
  const isAbstention = 
    verification?.is_abstention ||
    answer.toLowerCase().includes('insufficient evidence') ||
    answer.toLowerCase().includes('outside the scope') ||
    answer.toLowerCase().includes('does not contain');

  const isVerified = 
    !isAbstention && 
    verification?.overall_status === 'verified' &&
    (verification?.supported_sections_count >= 1 || sources.length > 0);

  const isPartiallyVerified = 
    !isAbstention && 
    !isVerified && 
    (verification?.overall_status === 'partially_verified' || (verification?.supported_sections_count > 0));

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Copy plain text
  const handleCopyText = () => {
    navigator.clipboard.writeText(answer);
    setCopiedType('text');
    showToast('Analysis copied to clipboard');
    setTimeout(() => setCopiedType(null), 2000);
  };

  // Copy markdown with full citations
  const handleCopyMarkdown = () => {
    const citationList = (verification?.citations?.length ? verification.citations : sources).map((s, idx) => 
      `- [${idx + 1}] **${s.statute_name || s.statute_short || formatSourceName(s.source)}** (${s.section || 'Section'}, ${s.gazette_page || formatPageRange(s) || 'Gazette'}): "${(s.evidence_snippet || s.text || '').slice(0, 160)}..."`
    ).join('\n');

    const markdownText = `# Legal Research: ${question}\n\n## Grounded Statutory Analysis\n${answer}\n\n## Verified Gazette Citations\n${citationList}\n\n---\n*Verified by LegalRAG Indian Statutory Research System. In force from 1 July 2024.*`;

    navigator.clipboard.writeText(markdownText);
    setCopiedType('markdown');
    showToast('Markdown with Gazette citations copied');
    setTimeout(() => setCopiedType(null), 2000);
  };

  // Print answer
  const handlePrint = () => {
    window.print();
  };

  // Toggle Bookmark
  const handleToggleBookmark = () => {
    try {
      const saved = JSON.parse(localStorage.getItem('legalrag_bookmarks') || '[]');
      if (isBookmarked) {
        const filtered = saved.filter((b) => b.question !== question);
        localStorage.setItem('legalrag_bookmarks', JSON.stringify(filtered));
        setIsBookmarked(false);
        showToast('Removed from saved research');
      } else {
        const item = { question, timestamp: new Date().toISOString() };
        localStorage.setItem('legalrag_bookmarks', JSON.stringify([item, ...saved]));
        setIsBookmarked(true);
        showToast('Saved to research sessions');
      }
    } catch {
      setIsBookmarked(!isBookmarked);
    }
  };

  // Open or close the report form, clearing the outcome of an earlier attempt
  const handleToggleReport = () => {
    setReportState(!reportState);
    if (reportStatus !== 'saving') setReportStatus('idle');
  };

  // Save the report; success is shown only once the backend has stored it
  const handleReportSubmit = async (e) => {
    e.preventDefault();
    const note = reportFeedback.trim();
    if (!note || reportStatus === 'saving') return;

    setReportStatus('saving');
    try {
      await submitReport({
        question,
        answer,
        citations: verification?.citations ?? [],
        note,
      });
      setReportFeedback('');
      setReportState(false);
      setReportStatus('saved');
    } catch (err) {
      setReportError(
        err?.response
          ? 'Your report was not saved. Please try again.'
          : 'Could not confirm that your report was saved. Check that the backend is running, then try again.'
      );
      setReportStatus('error');
    }
  };

  // Parse structured markdown sections into clean visually distinct panels
  const parsedSections = useMemo(() => {
    if (!answer) return [];

    // Split on markdown headers (H1-H4)
    const rawBlocks = answer.split(/(?=(?:^|\n)#{1,4}\s*(?:ANSWER SUMMARY|EXECUTIVE SUMMARY|DIRECT ANSWER|STATUTORY PROVISIONS|LEGAL ANALYSIS|DETAILED LEGAL EXPLANATION|ELEMENTS & CONDITIONS|CONDITIONS|ILLUSTRATIVE EXAMPLES|APPLICATION|RELATED PROVISIONS|HISTORICAL CONCORDANCE|EXCEPTIONS & QUALIFICATIONS|EXCEPTIONS|LIMITATIONS & UNCERTAINTIES|LIMITATIONS|SOURCES & CITATIONS|LAW SAYS|INFERENCE))/gi);

    if (rawBlocks.length <= 1) {
      return [{ id: 'sec-block-0', title: null, content: answer.trim() }];
    }

    const sections = [];
    rawBlocks.forEach((block, idx) => {
      const clean = block.trim();
      if (!clean) return;

      const headerMatch = clean.match(/^#{1,4}\s*([^:\n]+):?\n([\s\S]*)$/);
      if (headerMatch) {
        sections.push({
          id: `sec-block-${idx}`,
          title: headerMatch[1].trim(),
          content: headerMatch[2].trim(),
        });
      } else {
        sections.push({
          id: `sec-block-${idx}`,
          title: null,
          content: clean,
        });
      }
    });

    return sections;
  }, [answer]);

  const scrollToSection = (id) => {
    setActiveSectionId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <article className="legal-card p-5 sm:p-7 relative overflow-hidden animate-fade-in" aria-label="Grounded Statutory Synthesis">
      
      {/* Toast Notification Alert */}
      {toastMessage && (
        <div className="absolute top-3 right-5 z-20 px-3.5 py-1.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--gold-400)]/40 text-xs font-semibold text-[var(--gold-300)] shadow-xl animate-fade-in flex items-center gap-2">
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ─── Top Header: Status, Query & Grouped Action Toolbar ─────── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--surface-border)] pb-4 mb-4">
        
        {/* Left: Title & Verification Status */}
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
              <Scale className="h-5 w-5 text-[var(--gold-400)] shrink-0" />
              <span>Grounded Legal Synthesis</span>
            </h2>

            {/* Verification Status Pill - Strictly Honest */}
            {isAbstention ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-code font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Abstention: Insufficient Grounding</span>
              </span>
            ) : isVerified ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-code font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>Verified Statutory Grounding</span>
              </span>
            ) : isPartiallyVerified ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-code font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Partially Grounded Citations</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-code font-medium bg-blue-500/15 text-blue-300 border border-blue-500/30">
                <Info className="h-3.5 w-3.5" />
                <span>Synthesis Completed</span>
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm text-slate-300 italic font-sans truncate max-w-2xl leading-normal">
            "{question}"
          </p>
        </div>

        {/* Right: Grouped Action Toolbar */}
        <div className="flex items-center gap-1.5 self-end sm:self-start flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleToggleBookmark}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
              isBookmarked
                ? 'bg-[var(--gold-500)]/20 border-[var(--gold-400)] text-[var(--gold-300)] font-semibold'
                : 'bg-[var(--navy-900)] hover:bg-[var(--surface-elevated)] border-[var(--surface-border)] text-slate-300 hover:text-white'
            }`}
            title="Save research session to history"
          >
            {isBookmarked ? <BookmarkCheck className="h-3.5 w-3.5 text-[var(--gold-400)]" /> : <Bookmark className="h-3.5 w-3.5" />}
            <span>{isBookmarked ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyText}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--navy-900)] hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Copy plain text response"
          >
            {copiedType === 'text' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedType === 'text' ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--navy-900)] hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Copy formatted markdown with Gazette citations"
          >
            <FileText className="h-3.5 w-3.5 text-[var(--gold-400)]" />
            <span className="hidden sm:inline">Markdown</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--navy-900)] hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Print or export as PDF"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Print</span>
          </button>
        </div>
      </div>

      {/* ─── Compact Grounding Verification Audit Summary ───────────── */}
      {verification && verification.checks && (
        <div className="mb-5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--surface-border)] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowVerificationDetails(!showVerificationDetails)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-left cursor-pointer hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-2.5 text-xs font-code">
              {isVerified ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : isAbstention ? (
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              ) : (
                <Info className="h-4 w-4 text-sky-400 shrink-0" />
              )}
              <span className="font-bold text-slate-200">Statutory Grounding Audit:</span>
              <span className="text-[var(--gold-300)] font-semibold">
                {verification.supported_sections_count} of {verification.total_cited_sections} sections confirmed against Official Gazette
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-code text-[var(--gold-400)]">
              <span>{showVerificationDetails ? 'Hide audit checks' : 'Inspect audit checks'}</span>
              {showVerificationDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </div>
          </button>

          {showVerificationDetails && (
            <div className="p-4 border-t border-[var(--surface-border)] bg-[var(--navy-950)] text-xs space-y-2.5 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {verification.checks.map((ck) => (
                  <div key={ck.id} className="p-3 rounded-lg bg-[var(--navy-900)] border border-[var(--surface-border)] flex items-start gap-2.5">
                    {ck.passed ? (
                      <span className="h-4 w-4 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                        ✓
                      </span>
                    ) : (
                      <span className="h-4 w-4 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                        !
                      </span>
                    )}
                    <div>
                      <p className="font-semibold text-slate-200">{ck.name}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{ck.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── Compact Table of Contents (TOC) Bar ────────────────────── */}
      {parsedSections.length >= 3 && (
        <nav 
          className="mb-5 py-2 px-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--surface-border)] overflow-x-auto select-none"
          aria-label="Answer Table of Contents"
        >
          <div className="flex items-center gap-1.5 min-w-max text-xs">
            <span className="text-[11px] font-code font-bold uppercase tracking-wider text-[var(--gold-400)] mr-1 flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" />
              <span>Jump to:</span>
            </span>
            {parsedSections.map((sec, idx) => {
              if (!sec.title) return null;
              const shortTitle = sec.title
                .replace(/\([^)]*\)/g, '')
                .replace(/&/g, '+')
                .trim();
              const isActive = activeSectionId === sec.id;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => scrollToSection(sec.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--gold-500)] text-[var(--navy-950)] font-bold shadow-xs'
                      : 'text-slate-300 hover:text-white bg-[var(--navy-900)] hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)]'
                  }`}
                >
                  {shortTitle}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* ─── Grounded Answer Content with Refined Legal Sections ────── */}
      <div className="space-y-4 mb-6">
        {parsedSections.map((sec, idx) => {
          if (!sec.title) {
            return (
              <div 
                key={idx} 
                id={sec.id}
                className="p-5 rounded-xl bg-[var(--surface-secondary)]/80 border border-[var(--surface-border)] text-sm sm:text-base leading-relaxed text-slate-200 whitespace-pre-wrap font-sans"
              >
                {sec.content}
              </div>
            );
          }

          const titleUpper = sec.title.toUpperCase();
          const isSummary = titleUpper.includes('SUMMARY') || titleUpper.includes('DIRECT ANSWER');
          const isLawSays = titleUpper.includes('STATUTORY PROVISIONS') || titleUpper.includes('LAW SAYS') || titleUpper.includes('OPERATIVE');
          const isElements = titleUpper.includes('LEGAL ANALYSIS') || titleUpper.includes('ELEMENTS') || titleUpper.includes('CONDITIONS') || titleUpper.includes('EXPLANATION');
          const isExamples = titleUpper.includes('EXAMPLES') || titleUpper.includes('APPLICATION') || titleUpper.includes('ILLUSTRATION');
          const isRelated = titleUpper.includes('RELATED') || titleUpper.includes('CONCORDANCE');
          const isExceptions = titleUpper.includes('EXCEPTIONS') || titleUpper.includes('QUALIFICATIONS');
          const isLimitations = titleUpper.includes('LIMITATIONS') || titleUpper.includes('UNCERTAINTIES');

          let cardContainerStyles = 'bg-[var(--surface-secondary)]/60 border-[var(--surface-border)]';
          let headerBadgeStyles = 'badge-neutral';

          if (isSummary) {
            cardContainerStyles = 'bg-[var(--surface-elevated)] border-[var(--gold-500)]/40 shadow-xs ring-1 ring-[var(--gold-500)]/15';
            headerBadgeStyles = 'badge-gold font-bold';
          } else if (isLawSays) {
            cardContainerStyles = 'bg-[var(--navy-900)] border-[var(--gold-500)]/30 border-l-4 border-l-[var(--gold-400)]';
            headerBadgeStyles = 'badge-gold font-bold';
          } else if (isElements) {
            cardContainerStyles = 'bg-[var(--surface-secondary)]/80 border-slate-700/80';
            headerBadgeStyles = 'badge-neutral text-slate-200';
          } else if (isExamples) {
            cardContainerStyles = 'bg-[var(--surface-secondary)]/80 border-emerald-500/25';
            headerBadgeStyles = 'badge-emerald';
          } else if (isRelated) {
            cardContainerStyles = 'bg-[var(--surface-secondary)]/80 border-indigo-500/25';
            headerBadgeStyles = 'badge-neutral text-indigo-300';
          } else if (isExceptions) {
            cardContainerStyles = 'bg-amber-950/20 border-amber-500/35';
            headerBadgeStyles = 'badge-amber font-bold';
          } else if (isLimitations) {
            cardContainerStyles = 'bg-slate-900/60 border-slate-700/60';
            headerBadgeStyles = 'badge-neutral text-slate-400';
          }

          return (
            <section
              key={idx}
              id={sec.id}
              className={`rounded-2xl p-5 sm:p-6 border transition-all ${cardContainerStyles}`}
              aria-label={sec.title}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className={`text-xs font-code uppercase tracking-wider px-2.5 py-1 rounded-md ${headerBadgeStyles}`}>
                  {sec.title}
                </span>

                {isLawSays && (
                  <span className="text-[11px] font-code text-[var(--gold-400)] hidden sm:inline-flex items-center gap-1">
                    <BookOpen className="h-3 w-3" />
                    <span>Official Gazette Operative Text</span>
                  </span>
                )}
                {isExceptions && (
                  <span className="text-[11px] font-code text-amber-400 hidden sm:inline-flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    <span>Statutory Proviso & Exception</span>
                  </span>
                )}
                {isExamples && (
                  <span className="text-[11px] font-code text-emerald-400 hidden sm:inline-flex items-center gap-1">
                    <Sparkles className="h-3 w-3" />
                    <span>Illustrative Case Application</span>
                  </span>
                )}
              </div>

              <div className={`text-sm sm:text-base leading-relaxed text-slate-200 font-sans whitespace-pre-wrap ${
                isLawSays ? 'statutory-blockquote' : ''
              }`}>
                {sec.content}
              </div>
            </section>
          );
        })}
      </div>

      {/* ─── Verified Citations Strip (Progressive Disclosure) ──────── */}
      {verification?.citations && verification.citations.length > 0 && (
        <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-[var(--navy-950)] border border-[var(--surface-border)]">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--surface-border)]">
            <span className="text-xs font-code font-bold uppercase text-[var(--gold-400)] tracking-wider flex items-center gap-1.5">
              <BookOpen className="h-4 w-4" />
              <span>Verified Statutory Citations ({verification.citations.length})</span>
            </span>
            <span className="text-[11px] text-[var(--text-muted)] font-code hidden sm:inline">
              Click any citation to inspect the source passage
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {verification.citations.map((c, i) => {
              const matchingSource = sources.find((s) => s.chunk_id === c.chunk_id);
              const dirUrl = c.section_num 
                ? `/statutes/${c.statute_code}/section-${c.section_num}`
                : `/statutes/${c.statute_code}`;

              return (
                <div
                  key={i}
                  className="p-3 rounded-xl bg-[var(--surface-secondary)] hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] hover:border-[var(--gold-400)]/40 text-left transition-all flex flex-col justify-between"
                >
                  <div 
                    onClick={() => {
                      if (matchingSource && onSelectSource) {
                        onSelectSource(matchingSource);
                      }
                    }}
                    className="cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs font-code text-[var(--gold-400)] font-bold mb-1.5">
                      <span>{c.section} • {c.statute_short}</span>
                      <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                    </div>
                    <p className="text-xs text-slate-300 line-clamp-2 italic leading-relaxed font-sans">
                      "{c.evidence_snippet}"
                    </p>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-[var(--surface-border)]/60 flex items-center justify-between text-[11px] font-code text-[var(--text-muted)]">
                    <span>{c.gazette_page}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-emerald-400 font-semibold">{c.status_label}</span>
                      <Link
                        to={dirUrl}
                        className="text-sky-400 hover:text-sky-300 flex items-center gap-0.5 hover:underline font-medium"
                        title="Open section in Statutes Directory"
                      >
                        <span>Directory</span>
                        <ArrowRight className="h-2.5 w-2.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── Contextual Follow-up Legal Inquiries ───────────────────── */}
      {follow_ups && follow_ups.length > 0 && (
        <div className="mb-6 p-4 rounded-2xl bg-[var(--surface-secondary)]/50 border border-[var(--surface-border)]">
          <div className="flex items-center gap-1.5 mb-2.5 text-xs font-code font-bold text-[var(--gold-400)] uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Suggested Research Questions</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {follow_ups.map((q, idx) => (
              <button
                key={idx}
                onClick={() => onSelectQuery && onSelectQuery(q)}
                className="px-3 py-1.5 rounded-xl bg-[var(--navy-900)] hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] hover:border-[var(--gold-400)]/40 text-xs text-slate-300 hover:text-white transition-all cursor-pointer flex items-center gap-2 text-left group"
              >
                <span>{q}</span>
                <ArrowRight className="h-3 w-3 text-[var(--gold-400)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Feedback & Latency Footer ───────────────────────────────── */}
      <div className="pt-3.5 border-t border-[var(--surface-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        
        {/* Left: Feedback controls */}
        <div className="flex items-center gap-3">
          <span className="text-[var(--text-muted)] text-xs">Was this legal synthesis grounded?</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                setUserRating('up');
                showToast('Marked as verified and grounded');
              }}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                userRating === 'up'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-[var(--navy-900)] text-slate-400 border-[var(--surface-border)] hover:text-white'
              }`}
              title="Accurate and grounded"
              aria-label="Thumbs up"
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => {
                setUserRating('down');
                showToast('Marked as citation discrepancy');
              }}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                userRating === 'down'
                  ? 'bg-red-500/20 text-red-300 border-red-500/40'
                  : 'bg-[var(--navy-900)] text-slate-400 border-[var(--surface-border)] hover:text-white'
              }`}
              title="Citation or legal discrepancy"
              aria-label="Thumbs down"
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={handleToggleReport}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--navy-900)] text-slate-400 border border-[var(--surface-border)] hover:text-amber-400 text-xs cursor-pointer ml-1"
              title="Report citation discrepancy"
            >
              <Flag className="h-3 w-3" />
              <span>Report Issue</span>
            </button>
          </div>
        </div>

        {/* Right: Latency & Official Gazette Note */}
        <div className="flex items-center gap-3 text-xs font-code text-[var(--text-muted)]">
          {processing_time_seconds != null && (
            <span className="flex items-center gap-1 text-[var(--gold-400)] font-semibold">
              <Clock className="h-3.5 w-3.5" />
              {processing_time_seconds}s
            </span>
          )}
          <span>•</span>
          <span>Official Gazette (1 July 2024)</span>
        </div>
      </div>

      {/* Inline Report Form */}
      {reportState && (
        <form onSubmit={handleReportSubmit} className="mt-3 p-4 rounded-xl bg-[var(--navy-950)] border border-amber-500/30 text-xs animate-fade-in space-y-2">
          <label className="block text-slate-200 font-semibold">
            Report citation or statutory discrepancy for benchmark review:
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              required
              maxLength={2000}
              aria-label="Describe the problem"
              value={reportFeedback}
              onChange={(e) => setReportFeedback(e.target.value)}
              placeholder="e.g. Proviso wording differs from Gazette chunk..."
              className="flex-1 px-3 py-2 rounded-lg bg-[var(--navy-900)] border border-[var(--surface-border)] text-white focus:outline-none focus:border-[var(--gold-400)] text-xs"
            />
            <button
              type="submit"
              disabled={reportStatus === 'saving'}
              className="px-4 py-2 rounded-lg bg-amber-500 text-[var(--navy-950)] font-bold cursor-pointer hover:bg-amber-400 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {reportStatus === 'saving' ? 'Saving…' : 'Submit Report'}
            </button>
          </div>
          {reportStatus === 'error' && (
            <p role="alert" className="text-red-300">{reportError}</p>
          )}
        </form>
      )}
      {reportStatus === 'saved' && (
        <p role="status" className="mt-3 text-xs text-emerald-300">
          Report saved. Thank you.
        </p>
      )}
    </article>
  );
}
