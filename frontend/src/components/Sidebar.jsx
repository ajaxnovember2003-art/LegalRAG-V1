import { useState, useEffect } from 'react';
import { 
  Clock, 
  Trash2, 
  BookOpen, 
  ArrowRight, 
  Bookmark, 
  BookmarkX,
  ChevronLeft, 
  ChevronRight,
  X,
  Sparkles,
  Search,
  Check
} from 'lucide-react';
import Modal from './Modal';
import { Link } from 'react-router-dom';
import { formatTimeAgo, truncateText } from '../utils/formatters';

const POPULAR_LOOKUPS = [
  {
    topic: 'Punishment for murder',
    section: 'Sec 103 BNS',
    query: 'What is the punishment for murder under Section 103 of BNS 2023?'
  },
  {
    topic: 'Zero FIR procedure',
    section: 'Sec 173 BNSS',
    query: 'What is the procedure for zero FIR under BNSS 2023?'
  },
  {
    topic: 'Electronic records proof',
    section: 'Sec 63 BSA',
    query: 'How is electronic evidence made admissible under Section 63 of BSA 2023?'
  },
  {
    topic: 'Bail in non-bailable offence',
    section: 'Sec 480 BNSS',
    query: 'What are the conditions for grant of bail under Section 480 BNSS?'
  }
];

export default function Sidebar({ 
  recentSearches = [], 
  onSelectQuery, 
  onClearHistory, 
  onDeleteQuery,
  activeQuery = '',
  mobileOpen = false,
  onCloseMobile,
  compact = false
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState('recent'); // 'recent' | 'saved'
  const [bookmarks, setBookmarks] = useState([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [sidebarFilter, setSidebarFilter] = useState('');

  useEffect(() => setCollapsed(compact), [compact]);

  // Load saved bookmarks from localStorage
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('legalrag_bookmarks') || '[]');
      setBookmarks(saved);
    } catch {
      setBookmarks([]);
    }
  }, []);

  const handleClear = () => {
    if (confirmClear) {
      onClearHistory();
      setConfirmClear(false);
    } else {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 4000);
    }
  };

  const handleRemoveBookmark = (e, question) => {
    e.stopPropagation();
    try {
      const updated = bookmarks.filter((b) => b.question !== question);
      localStorage.setItem('legalrag_bookmarks', JSON.stringify(updated));
      setBookmarks(updated);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteHistory = (e, question) => {
    e.stopPropagation();
    if (onDeleteQuery) {
      onDeleteQuery(question);
    }
  };

  // Filter items if user types in search
  const filteredRecent = recentSearches.filter((item) => 
    !sidebarFilter.trim() || item.question.toLowerCase().includes(sidebarFilter.toLowerCase())
  );

  const filteredBookmarks = bookmarks.filter((item) => 
    !sidebarFilter.trim() || item.question.toLowerCase().includes(sidebarFilter.toLowerCase())
  );

  // ─── Collapsed Rail on Desktop ──────────────────────────────
  if (collapsed) {
    return (
      <aside 
        className="hidden lg:flex w-14 flex-col items-center py-4 border-r border-[var(--surface-border)] bg-[var(--surface-primary)] justify-between select-none shrink-0 transition-all duration-300"
        aria-label="Collapsed sidebar"
      >
        <div className="flex flex-col items-center gap-3 w-full px-2">
          <button
            onClick={() => setCollapsed(false)}
            className="p-2 rounded-lg text-slate-400 hover:text-[var(--gold-400)] hover:bg-white/[0.04] transition-colors cursor-pointer"
            title="Expand sidebar (Search history)"
            aria-label="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            onClick={() => { setCollapsed(false); setActiveTab('recent'); }}
            className={`p-2 rounded-lg transition-colors cursor-pointer w-full flex justify-center ${
              activeTab === 'recent' 
                ? 'text-[var(--gold-400)] bg-[var(--gold-500)]/15 border border-[var(--gold-500)]/20' 
                : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
            }`}
            title="Recent Searches"
          >
            <Clock className="h-4 w-4" />
          </button>

          <button
            onClick={() => { setCollapsed(false); setActiveTab('saved'); }}
            className={`p-2 rounded-lg transition-colors cursor-pointer w-full flex justify-center ${
              activeTab === 'saved' 
                ? 'text-[var(--gold-400)] bg-[var(--gold-500)]/15 border border-[var(--gold-500)]/20' 
                : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
            }`}
            title={`Saved Research (${bookmarks.length})`}
          >
            <Bookmark className="h-4 w-4" />
          </button>
        </div>

        <Link
          to="/statutes"
          className="p-2 rounded-lg text-slate-400 hover:text-[var(--gold-400)] hover:bg-white/[0.04] transition-colors"
          title="Browse Statutes Directory"
        >
          <BookOpen className="h-4 w-4" />
        </Link>
      </aside>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full select-none bg-[var(--surface-primary)]">
      {/* Top Header & Tab Controls */}
      <div className="p-3 border-b border-[var(--surface-border)] space-y-2">
        <div className="flex items-center justify-between gap-2">
          {/* Segmented Tab Controls */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--navy-900)] border border-[var(--surface-border)] text-xs flex-1">
            <button
              onClick={() => setActiveTab('recent')}
              className={`flex-1 py-1.5 px-2 rounded-md font-medium text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'recent'
                  ? 'bg-[var(--gold-500)]/20 text-[var(--gold-300)] font-semibold shadow-xs border border-[var(--gold-500)]/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Clock className="h-3 w-3" />
              <span>Recent</span>
            </button>

            <button
              onClick={() => setActiveTab('saved')}
              className={`flex-1 py-1.5 px-2 rounded-md font-medium text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'saved'
                  ? 'bg-[var(--gold-500)]/20 text-[var(--gold-300)] font-semibold shadow-xs border border-[var(--gold-500)]/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Bookmark className="h-3 w-3" />
              <span>Saved ({bookmarks.length})</span>
            </button>
          </div>

          {/* Collapse button on desktop, Close on mobile */}
          <button
            onClick={() => {
              if (onCloseMobile) onCloseMobile();
              setCollapsed(true);
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent hover:border-[var(--surface-border)] transition-colors cursor-pointer shrink-0"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4 hidden lg:block" />
            <X className="h-4 w-4 lg:hidden" />
          </button>
        </div>

        {/* Quick Filter Input */}
        {(recentSearches.length > 5 || bookmarks.length > 5) && (
          <div className="relative">
            <Search className="h-3 w-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={sidebarFilter}
              onChange={(e) => setSidebarFilter(e.target.value)}
              placeholder="Filter history..."
              className="w-full pl-7 pr-6 py-1 rounded-md bg-[var(--navy-900)] border border-[var(--surface-border)] text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[var(--gold-400)]/60"
            />
            {sidebarFilter && (
              <button
                onClick={() => setSidebarFilter('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-3 overflow-y-auto space-y-4">
        
        {/* TAB 1: RECENT SEARCHES */}
        {activeTab === 'recent' && (
          <div>
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-code uppercase tracking-wider text-[var(--text-muted)] font-semibold flex items-center gap-1">
                <span>Recent Queries ({recentSearches.length})</span>
              </span>

              {recentSearches.length > 0 && (
                <button
                  onClick={handleClear}
                  className={`text-xs px-2 py-0.5 rounded transition-all cursor-pointer font-code ${
                    confirmClear 
                      ? 'bg-red-500/20 text-red-300 border border-red-500/50 animate-pulse font-semibold' 
                      : 'text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10'
                  }`}
                  title={confirmClear ? "Click again to confirm clear" : "Clear all history"}
                >
                  {confirmClear ? 'Confirm clear?' : 'Clear all'}
                </button>
              )}
            </div>

            {filteredRecent.length > 0 ? (
              <ul className="space-y-1" role="list">
                {filteredRecent.map((item, i) => {
                  const isActive = activeQuery && activeQuery.trim().toLowerCase() === item.question.trim().toLowerCase();

                  return (
                    <li key={`${item.question}-${i}`} className="group relative">
                      <button
                        onClick={() => {
                          onSelectQuery(item.question);
                          if (onCloseMobile) onCloseMobile();
                        }}
                        className={`w-full rounded-lg px-2.5 py-2 pr-7 text-left transition-all border cursor-pointer text-xs ${
                          isActive
                            ? 'bg-[var(--surface-elevated)] border-[var(--gold-400)]/60 text-white shadow-xs'
                            : 'bg-transparent hover:bg-[var(--surface-elevated)] border-transparent hover:border-[var(--surface-border)] text-slate-300 hover:text-white'
                        }`}
                        title={item.question}
                      >
                        <p className="font-medium line-clamp-2 leading-relaxed">
                          {truncateText(item.question, 72)}
                        </p>
                        <div className="mt-1 flex items-center justify-between font-code text-xs text-[var(--text-muted)]">
                          <span>{formatTimeAgo(item.timestamp)}</span>
                          {isActive && (
                            <span className="text-[var(--gold-400)] font-semibold">Active</span>
                          )}
                        </div>
                      </button>

                      {onDeleteQuery && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteHistory(e, item.question)}
                          title="Delete from history"
                          className="absolute right-1.5 top-2 p-1 rounded text-slate-400 hover:text-red-400 hover:bg-red-500/15 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          aria-label="Remove search"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="space-y-3 px-1 py-2">
                <p className="text-xs text-[var(--text-muted)] italic">
                  {sidebarFilter ? 'No matching searches.' : 'No recent searches.'}
                </p>

                {!sidebarFilter && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-xs font-code uppercase tracking-wider text-[var(--gold-400)] font-bold block mb-1">
                      Quick Legal Lookups
                    </span>
                    {POPULAR_LOOKUPS.map((item, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          onSelectQuery(item.query);
                          if (onCloseMobile) onCloseMobile();
                        }}
                        className="group w-full rounded-lg p-2 text-left transition-all bg-[var(--surface-secondary)] hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] hover:border-[var(--gold-400)]/40 cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs font-code text-[var(--gold-400)] font-bold">
                          <span>{item.section}</span>
                          <ArrowRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <p className="text-xs text-slate-200 truncate mt-0.5">
                          {item.topic}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SAVED RESEARCH SESSIONS */}
        {activeTab === 'saved' && (
          <div>
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-code uppercase tracking-wider text-[var(--gold-400)] font-semibold flex items-center gap-1">
                <Bookmark className="h-3 w-3" />
                <span>Saved Research</span>
              </span>
              <span className="text-xs font-code text-[var(--text-muted)]">
                {bookmarks.length} saved
              </span>
            </div>

            {filteredBookmarks.length > 0 ? (
              <ul className="space-y-1" role="list">
                {filteredBookmarks.map((b, i) => (
                  <li key={`${b.question}-${i}`} className="group relative">
                    <button
                      onClick={() => {
                        onSelectQuery(b.question);
                        if (onCloseMobile) onCloseMobile();
                      }}
                      className="w-full rounded-lg px-2.5 py-2 pr-7 text-left transition-all bg-[var(--navy-900)]/70 hover:bg-[var(--surface-elevated)] border border-[var(--gold-500)]/20 hover:border-[var(--gold-400)]/40 cursor-pointer text-xs"
                      title={b.question}
                    >
                      <p className="font-medium text-slate-200 line-clamp-2 leading-relaxed group-hover:text-white">
                        {truncateText(b.question, 72)}
                      </p>
                      <p className="mt-1 font-code text-xs text-[var(--gold-400)]">
                        {formatTimeAgo(b.timestamp)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleRemoveBookmark(e, b.question)}
                      title="Remove bookmark"
                      className="absolute right-1.5 top-2 p-1 rounded text-slate-400 hover:text-red-400 hover:bg-red-500/15 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      aria-label="Remove bookmark"
                    >
                      <BookmarkX className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4 rounded-xl bg-[var(--navy-900)] border border-[var(--surface-border)] text-center text-xs text-[var(--text-muted)] space-y-1.5">
                <Bookmark className="h-5 w-5 mx-auto text-slate-400" />
                <p className="font-medium text-slate-300">No saved research sessions.</p>
                <p className="text-xs text-slate-400">
                  Click the "Save" icon on any grounded answer in the Workspace to bookmark it here for later reference.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Directory Quick-Link Footer */}
      <div className="p-3 border-t border-[var(--surface-border)] bg-[var(--navy-950)]">
        <Link
          to="/statutes"
          onClick={() => { if (onCloseMobile) onCloseMobile(); }}
          className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-slate-300 hover:text-white bg-[var(--navy-900)] hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] transition-colors"
        >
          <span className="flex items-center gap-2">
            <BookOpen className="h-3.5 w-3.5 text-[var(--gold-400)]" />
            <span className="font-medium">Statutes Directory</span>
          </span>
          <ArrowRight className="h-3 w-3 text-slate-400" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar (lg+) */}
      <aside 
        className="hidden lg:flex w-64 flex-col border-r border-[var(--surface-border)] bg-[var(--surface-primary)] select-none shrink-0 transition-all duration-300"
        aria-label="Sidebar navigation and history"
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <Modal onClose={onCloseMobile} className="flex" aria-label="Research history">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity animate-fade-in"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          {/* Drawer content */}
          <div className="relative w-72 max-w-[85vw] bg-[var(--surface-primary)] border-r border-[var(--surface-border)] h-full shadow-2xl animate-slide-left z-10 flex flex-col">
            {sidebarContent}
          </div>
        </Modal>
      )}
    </>
  );
}
