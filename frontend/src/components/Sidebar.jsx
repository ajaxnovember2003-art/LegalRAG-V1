import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  BookOpen, ExternalLink, Info, Menu, MessageSquareText, PanelLeftClose, PanelLeftOpen, Search, Trash2, Waypoints, X,
} from 'lucide-react';
import Modal from './Modal';
import { formatTimeAgo } from '../utils/formatters';

const PAGES = [
  { to: '/', label: 'Ask', icon: MessageSquareText, end: true },
  { to: '/statutes', label: 'The three Acts', icon: BookOpen },
  { to: '/how-it-works', label: 'How it works', icon: Waypoints },
];

const SAVED_KEY = 'legalrag_bookmarks';

function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
  } catch {
    return [];
  }
}

export default function Sidebar({
  recentSearches = [],
  onSelectQuery,
  onClearHistory,
  onDeleteQuery,
  onOpenDisclaimer,
  activeQuery = '',
  compact = false,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState('recent'); // 'recent' | 'saved'
  const [saved, setSaved] = useState(loadSaved);
  const [confirmClear, setConfirmClear] = useState(false);
  const [filter, setFilter] = useState('');

  useEffect(() => setCollapsed(compact), [compact]);

  useEffect(() => {
    const refresh = () => setSaved(loadSaved());
    window.addEventListener('legalrag-saved', refresh);
    return () => window.removeEventListener('legalrag-saved', refresh);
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

  const removeSaved = (question) => {
    const next = saved.filter((item) => item.question !== question);
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    setSaved(next);
  };

  const closeDrawer = () => setDrawerOpen(false);
  const all = tab === 'recent' ? recentSearches : saved;
  const items = all.filter((item) => item.question.toLowerCase().includes(filter.trim().toLowerCase()));
  const current = activeQuery.trim().toLowerCase();

  const pageLinks = (iconsOnly) => (
    <nav aria-label="Main" className="space-y-1">
      {PAGES.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={closeDrawer}
          title={iconsOnly ? label : undefined}
          aria-label={iconsOnly ? label : undefined}
          className={({ isActive }) =>
            `flex items-center gap-2.5 h-11 rounded-lg font-medium ${iconsOnly ? 'justify-center' : 'px-3'} ${
              isActive ? 'bg-gold text-ink' : 'text-white hover:bg-rail-up'
            }`
          }
        >
          <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
          {!iconsOnly && label}
        </NavLink>
      ))}
    </nav>
  );

  const content = (
    <div className="on-colour h-full flex flex-col bg-rail text-rail-ink">
      <div className="flex items-center justify-between pl-5 pr-3 pt-4 pb-3">
        <Link to="/" onClick={closeDrawer} className="text-xl font-bold tracking-tight text-white">LegalRAG</Link>
        <button
          type="button"
          onClick={() => (drawerOpen ? closeDrawer() : setCollapsed(true))}
          aria-label={drawerOpen ? 'Close menu' : 'Collapse sidebar'}
          className="h-10 w-10 grid place-items-center rounded-lg hover:bg-rail-up hover:text-white"
        >
          {drawerOpen ? <X className="h-5 w-5" /> : <PanelLeftClose className="h-4.5 w-4.5" />}
        </button>
      </div>

      <div className="px-3">{pageLinks(false)}</div>

      <div className="mt-6 px-3 flex gap-1" role="group" aria-label="Your questions">
        {[['recent', 'Recent'], ['saved', `Saved (${saved.length})`]].map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={`h-9 px-3 rounded-lg text-sm font-medium ${tab === key ? 'bg-rail-up text-white' : 'hover:text-white'}`}
          >
            {label}
          </button>
        ))}
        {tab === 'recent' && recentSearches.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className={`ml-auto h-9 px-2 rounded-lg text-sm hover:text-white ${confirmClear ? 'bg-white text-bad hover:text-bad font-medium' : ''}`}
          >
            {confirmClear ? 'Clear all?' : 'Clear'}
          </button>
        )}
      </div>

      {all.length > 5 && (
        <label className="relative mx-3 mt-2 block">
          <span className="sr-only">Filter questions</span>
          <Search className="absolute left-3 top-2.5 h-4 w-4" aria-hidden="true" />
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter questions"
            className="w-full h-9 pl-9 pr-2 rounded-lg bg-rail-up text-sm text-white placeholder:text-rail-ink"
          />
        </label>
      )}

      <ul className="mt-2 flex-1 min-h-0 overflow-y-auto px-3 pb-3 space-y-0.5">
        {items.map((item) => {
          const isCurrent = current === item.question.trim().toLowerCase();
          return (
            <li key={item.question} className={`group relative rounded-lg ${isCurrent ? 'bg-rail-up' : 'hover:bg-rail-up/60'}`}>
              <button
                type="button"
                aria-current={isCurrent || undefined}
                title={item.question}
                onClick={() => {
                  onSelectQuery(item.question);
                  closeDrawer();
                }}
                className="w-full rounded-lg py-2 pl-3 pr-10 text-left text-sm leading-snug"
              >
                <span className="line-clamp-2 text-white">{item.question}</span>
                <span className="block mt-0.5 text-[0.8125rem]">{formatTimeAgo(item.timestamp)}</span>
              </button>
              <button
                type="button"
                onClick={() => (tab === 'recent' ? onDeleteQuery(item.question) : removeSaved(item.question))}
                aria-label={`Remove "${item.question}"`}
                className="absolute right-1 top-1 h-9 w-9 grid place-items-center rounded-lg hover:text-white lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          );
        })}
        {items.length === 0 && (
          <li className="px-3 py-2 text-sm">
            {filter.trim()
              ? 'No questions match.'
              : tab === 'recent' ? 'Questions you ask appear here.' : 'Use Save on an answer to keep its question here.'}
          </li>
        )}
      </ul>

      <div className="border-t border-rail-up px-3 py-2 flex gap-1 text-sm">
        <button
          type="button"
          onClick={() => {
            closeDrawer();
            onOpenDisclaimer();
          }}
          className="h-10 px-3 inline-flex items-center gap-1.5 rounded-lg hover:bg-rail-up hover:text-white"
        >
          <Info className="h-4 w-4" aria-hidden="true" /> Legal notice
        </button>
        <a
          href="https://github.com/ajaxnovember2003-art"
          target="_blank"
          rel="noopener noreferrer"
          className="h-10 px-3 inline-flex items-center gap-1.5 rounded-lg hover:bg-rail-up hover:text-white"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" /> GitHub
        </a>
      </div>
    </div>
  );

  return (
    <>
      <header className="on-colour lg:hidden shrink-0 flex items-center justify-between h-14 pl-4 pr-2 bg-rail">
        <Link to="/" className="text-lg font-bold tracking-tight text-white">LegalRAG</Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu and past questions"
          className="h-11 w-11 grid place-items-center rounded-lg text-white hover:bg-rail-up"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {collapsed ? (
        <aside aria-label="Sidebar" className="on-colour hidden lg:block w-16 shrink-0 bg-rail px-2 pt-4">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="mb-3 h-11 w-full grid place-items-center rounded-lg text-white hover:bg-rail-up"
          >
            <PanelLeftOpen className="h-4.5 w-4.5" />
          </button>
          {pageLinks(true)}
        </aside>
      ) : (
        <aside aria-label="Sidebar" className="hidden lg:block w-65 shrink-0">{content}</aside>
      )}

      {drawerOpen && (
        <Modal onClose={closeDrawer} className="flex" aria-label="Menu and past questions">
          <div className="fixed inset-0 bg-ink/60" onClick={closeDrawer} aria-hidden="true" />
          <div className="relative w-80 max-w-[85vw] h-full animate-drawer">{content}</div>
        </Modal>
      )}
    </>
  );
}
