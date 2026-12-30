import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Copy, X } from 'lucide-react';
import { getStatutes, getStatuteSections, getHistoricalMappings, getSectionDetail } from '../services/api';
import Modal from '../components/Modal';
import { actKey } from '../utils/formatters';

const PAGE_SIZE = 60;

const QUICK_TOPIC_FILTERS = [
  { label: 'All topics', query: '' },
  { label: 'Definitions', query: 'Section 2' },
  { label: 'Murder', query: 'murder' },
  { label: 'Theft', query: 'theft' },
  { label: 'Bail', query: 'bail' },
  { label: 'Electronic records', query: 'electronic' },
  { label: 'Arrest', query: 'arrest' }
];

export default function Document({ onSelectQuery }) {
  const { actCode, sectionSlug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Active view: 'sections' | 'mappings'
  const [activeTab, setActiveTab] = useState('sections');
  const [selectedStatute, setSelectedStatute] = useState(actCode || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTopicFilter, setActiveTopicFilter] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);

  // Historical concordance search & filter
  const [concordanceSearch, setConcordanceSearch] = useState('');
  const [concordanceTypeFilter, setConcordanceTypeFilter] = useState('ALL');

  // Data state
  const [statutes, setStatutes] = useState([]);
  const [sectionsData, setSectionsData] = useState({ total: 0, sections: [] });
  const [mappings, setMappings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Selected section for detailed modal
  const [inspectSection, setInspectSection] = useState(null);
  const [loadingSectionDetail, setLoadingSectionDetail] = useState(false);
  const [copiedSection, setCopiedSection] = useState(null);
  const [copiedModalText, setCopiedModalText] = useState(false);

  const searchInputRef = useRef(null);

  // Load Statutes and Mappings on mount
  useEffect(() => {
    async function loadInitial() {
      setLoading(true);
      setError(null);
      try {
        const [statutesRes, mappingsRes] = await Promise.all([
          getStatutes().catch(() => []),
          getHistoricalMappings().catch(() => []),
        ]);
        setStatutes(statutesRes);
        setMappings(mappingsRes);
      } catch (err) {
        setError('Failed to connect to the statutory catalog.');
      } finally {
        setLoading(false);
      }
    }
    loadInitial();
  }, []);

  // Synchronize statute selection with URL parameter
  useEffect(() => {
    if (actCode) {
      setSelectedStatute(actCode);
    } else {
      setSelectedStatute('all');
    }
  }, [actCode]);

  // Load sections based on selected statute and search query with debouncing
  useEffect(() => {
    let isCancelled = false;
    setIsSearching(true);

    async function fetchSections() {
      try {
        const res = await getStatuteSections(selectedStatute, searchQuery, PAGE_SIZE, 0);
        if (!isCancelled) {
          setLoadMoreFailed(false);
          setSectionsData(res);
          setError(null);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Error fetching sections:', err);
          setError('The Acts could not be loaded. Check that the backend is running, then refresh this page.');
        }
      } finally {
        if (!isCancelled) {
          setIsSearching(false);
        }
      }
    }

    const timer = setTimeout(fetchSections, 200);
    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [selectedStatute, searchQuery]);

  const handleLoadMore = async () => {
    const current = sectionsData;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    try {
      const next = await getStatuteSections(selectedStatute, searchQuery, PAGE_SIZE, current.sections.length);
      // Drop this page if a new search replaced the list while it was loading.
      setSectionsData((latest) =>
        latest === current ? { ...next, sections: [...current.sections, ...next.sections] } : latest
      );
    } catch {
      setLoadMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  };

  // Also drop the section from the URL, or the next list change would reopen it.
  const closeInspect = () => {
    setInspectSection(null);
    if (sectionSlug || location.search) {
      navigate(actCode ? `/statutes/${actCode}` : '/statutes', { replace: true });
    }
  };

  // Handle URL slug or query param section inspection
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const targetSec = sectionSlug 
      ? sectionSlug.replace('section-', '') 
      : searchParams.get('section');

    if (targetSec) {
      const code = (selectedStatute && selectedStatute !== 'all') ? selectedStatute : (actCode || 'bns-2023');
      setLoadingSectionDetail(true);
      getSectionDetail(code, targetSec)
        .then((sec) => {
          if (sec) {
            setInspectSection(sec);
          } else if (sectionsData.sections.length > 0) {
            const match = sectionsData.sections.find(
              (s) => s.section_number === targetSec || s.slug === `section-${targetSec}`
            );
            if (match) setInspectSection(match);
          }
        })
        .catch(() => {
          if (sectionsData.sections.length > 0) {
            const match = sectionsData.sections.find(
              (s) => s.section_number === targetSec || s.slug === `section-${targetSec}`
            );
            if (match) setInspectSection(match);
          }
        })
        .finally(() => {
          setLoadingSectionDetail(false);
        });
    }
  }, [sectionSlug, location.search, actCode, selectedStatute, sectionsData]);

  // Press / to focus search
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === '/' && !inspectSection && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inspectSection]);

  const handleCopyCitation = (sec) => {
    const citation = `Section ${sec.section_number}, ${sec.statute_name || sec.statute_short} (${sec.gazette_page || 'page not available'})`;
    navigator.clipboard.writeText(citation);
    setCopiedSection(`${sec.statute_code}-${sec.section_number}`);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const handleCopyModalText = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedModalText(true);
    setTimeout(() => setCopiedModalText(false), 2000);
  };

  // Navigate to previous or next section in inspection modal
  const handleNavigateSection = async (direction) => {
    if (!inspectSection || sectionsData.sections.length === 0) return;
    const currentIndex = sectionsData.sections.findIndex(
      (s) => s.section_number === inspectSection.section_number && s.statute_code === inspectSection.statute_code
    );

    let nextTarget = null;
    if (currentIndex >= 0) {
      if (direction === 'prev' && currentIndex > 0) {
        nextTarget = sectionsData.sections[currentIndex - 1];
      } else if (direction === 'next' && currentIndex < sectionsData.sections.length - 1) {
        nextTarget = sectionsData.sections[currentIndex + 1];
      }
    }

    if (nextTarget) {
      setLoadingSectionDetail(true);
      try {
        const fullDetail = await getSectionDetail(nextTarget.statute_code, nextTarget.section_number);
        setInspectSection(fullDetail || nextTarget);
      } catch {
        setInspectSection(nextTarget);
      } finally {
        setLoadingSectionDetail(false);
      }
    }
  };

  // Filtered concordance mappings
  const filteredMappings = useMemo(() => {
    let result = mappings;
    if (selectedStatute !== 'all') {
      result = result.filter((m) => m.statute_code === selectedStatute);
    }
    if (concordanceTypeFilter !== 'ALL') {
      result = result.filter((m) => m.correspondence === concordanceTypeFilter);
    }
    if (concordanceSearch.trim()) {
      const q = concordanceSearch.toLowerCase().trim();
      result = result.filter(
        (m) =>
          m.new_section?.toLowerCase().includes(q) ||
          m.old_section?.toLowerCase().includes(q) ||
          m.new_title?.toLowerCase().includes(q) ||
          m.old_title?.toLowerCase().includes(q) ||
          m.notes?.toLowerCase().includes(q) ||
          m.new_statute?.toLowerCase().includes(q) ||
          m.old_statute?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [mappings, selectedStatute, concordanceTypeFilter, concordanceSearch]);

  // Total sections across all statutes
  const totalCatalogedCount = useMemo(() => {
    if (statutes.length > 0) {
      return statutes.reduce((sum, act) => sum + (act.cataloged_sections_count || 0), 0);
    }
    return null;
  }, [statutes]);

  const clearSearch = () => {
    setSearchQuery('');
    setActiveTopicFilter('');
  };

  const history = inspectSection?.historical_mapping;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.75rem] sm:text-3xl font-bold tracking-tight">The three Acts</h1>
          <p className="mt-2 max-w-[60ch] text-muted">
            Read {totalCatalogedCount ? `${totalCatalogedCount} listed` : 'the'} sections, or find which new section replaced an old one.
          </p>
        </div>
        <div className="flex gap-2" role="group" aria-label="View">
          <button type="button" aria-pressed={activeTab === 'sections'} onClick={() => setActiveTab('sections')} className="btn">Sections</button>
          <button type="button" aria-pressed={activeTab === 'mappings'} onClick={() => setActiveTab('mappings')} className="btn">Old law to new</button>
        </div>
      </div>

      {/* Act picker: the chosen Act is solid, the rest are tinted. */}
      <div className="mt-6 grid grid-cols-2 lg:grid-cols-[0.7fr_1fr_1.2fr_1fr] gap-px rounded-xl overflow-hidden" role="group" aria-label="Choose an Act">
        {[{ code: 'all', short_name: 'All', full_name: 'All three Acts' }, ...statutes].map((act) => {
          const isSelected = selectedStatute === act.code;
          return (
            <button
              key={act.code}
              type="button"
              data-act={actKey(act.code)}
              aria-pressed={isSelected}
              onClick={() => {
                setSelectedStatute(act.code);
                navigate(act.code === 'all' ? '/statutes' : `/statutes/${act.code}`);
              }}
              className={`p-4 text-left transition-colors focus-visible:-outline-offset-4 ${
                isSelected ? 'on-colour bg-(--act) text-white' : 'bg-(--act-wash) hover:brightness-95'
              }`}
            >
              <span className={`block text-lg font-bold ${isSelected ? '' : 'text-(--act)'}`}>{act.short_name}</span>
              <span className="block text-sm leading-snug">{act.full_name}</span>
              {act.replaces && <span className="block mt-1 text-sm">Replaced the {act.replaces}</span>}
              {act.cataloged_sections_count != null && (
                <span className="block mt-1 text-sm font-medium">{act.cataloged_sections_count} sections</span>
              )}
            </button>
          );
        })}
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg warn p-4">{error}</p>}

      {activeTab === 'sections' && (
        <section aria-label="Sections" className="mt-6">
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setActiveTopicFilter('');
            }}
            placeholder="Section number, title or word, such as 103 or bail"
            aria-label="Search sections"
            className="field h-12 text-base"
          />
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Topics">
            {QUICK_TOPIC_FILTERS.map((topic) => {
              const isActive = activeTopicFilter === topic.label || (!activeTopicFilter && searchQuery === topic.query);
              return (
                <button
                  key={topic.label}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setSearchQuery(topic.query);
                    setActiveTopicFilter(topic.label);
                  }}
                  className="btn"
                >
                  {topic.label}
                </button>
              );
            })}
          </div>

          <p role="status" className="mt-5 text-sm text-muted">
            {isSearching ? 'Searching...' : !error && `${sectionsData.total} ${sectionsData.total === 1 ? 'section' : 'sections'} found`}
          </p>

          <ul className="mt-2 divide-y divide-line border-y border-line">
            {sectionsData.sections.map((sec) => (
              <li
                key={`${sec.statute_code}-${sec.section_number}`}
                data-act={actKey(sec.statute_code)}
                className="flex items-start gap-1 hover:bg-(--act-wash)"
              >
                <button
                  type="button"
                  onClick={() => setInspectSection(sec)}
                  className="flex-1 min-w-0 sm:grid sm:grid-cols-[5.5rem_1fr] gap-4 rounded-lg px-2 py-4 text-left focus-visible:-outline-offset-2"
                >
                  <span className="flex sm:block items-baseline gap-2 text-(--act)">
                    <span className="block text-xl font-bold tabular-nums leading-tight">{sec.section_number}</span>
                    <span className="block text-sm font-medium">{sec.statute_short.replace(' 2023', '')}</span>
                  </span>
                  <span className="block min-w-0">
                    <span className="block font-semibold">{sec.title}</span>
                    <span className="mt-1 line-clamp-2 text-[0.9375rem] text-muted">{sec.excerpt}</span>
                    <span className="block mt-1 text-sm text-muted">{sec.gazette_page || 'Page not available'}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyCitation(sec)}
                  title="Copy citation"
                  aria-label={`Copy citation for Section ${sec.section_number}, ${sec.statute_short}`}
                  className="btn btn-icon mt-3 mr-1 shrink-0"
                >
                  {copiedSection === `${sec.statute_code}-${sec.section_number}` ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </li>
            ))}
          </ul>

          {sectionsData.sections.length < sectionsData.total && (
            <div className="mt-6 text-center">
              <p className="text-sm text-muted">Showing {sectionsData.sections.length} of {sectionsData.total} sections</p>
              {loadMoreFailed && <p role="alert" className="mt-2 text-warn">Could not load more sections. Please try again.</p>}
              <button type="button" onClick={handleLoadMore} disabled={loadingMore || isSearching} className="btn mt-3">
                {loadingMore ? 'Loading...' : 'Load more'}
              </button>
            </div>
          )}

          {sectionsData.sections.length === 0 && !isSearching && !error && (
            <div className="py-12 text-center">
              <p className="font-medium">No sections match.</p>
              <p className="mt-1 text-muted">Try a section number such as 103, or a word such as theft or bail.</p>
              <button
                type="button"
                onClick={() => {
                  clearSearch();
                  setSelectedStatute('all');
                }}
                className="btn mt-4"
              >
                Clear search
              </button>
            </div>
          )}
        </section>
      )}

      {activeTab === 'mappings' && (
        <section aria-label="Old law to new" className="mt-6">
          <p className="max-w-[70ch] text-muted">
            The 2023 Acts repeal the Indian Penal Code (1860), Code of Criminal Procedure (1973) and Indian Evidence Act (1872). These are matching sections with short notes. Check them against the Acts before relying on them.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              type="search"
              value={concordanceSearch}
              onChange={(e) => setConcordanceSearch(e.target.value)}
              placeholder="Old or new section, such as 302 or 103"
              aria-label="Search old and new sections"
              className="field flex-1 min-w-64"
            />
            {[
              { label: 'All', val: 'ALL' },
              { label: 'Direct match', val: 'DIRECT_CORRESPONDENCE' },
              { label: 'Changed', val: 'SUBSTANTIVELY_MODIFIED' },
              { label: 'New', val: 'NEW_PROVISION' },
            ].map((option) => (
              <button
                key={option.val}
                type="button"
                aria-pressed={concordanceTypeFilter === option.val}
                onClick={() => setConcordanceTypeFilter(option.val)}
                className="btn"
              >
                {option.label}
              </button>
            ))}
          </div>

          <ul className="mt-5 divide-y divide-line border-y border-line">
            {filteredMappings.map((map, idx) => (
              <li key={idx} data-act={actKey(map.statute_code)} className="py-5">
                <div className="grid sm:grid-cols-[1fr_auto_1fr] items-center gap-x-5 gap-y-2">
                  <div className="text-muted">
                    <p className="font-semibold">{map.old_statute} Section {map.old_section}</p>
                    <p className="text-[0.9375rem]">{map.old_title}</p>
                  </div>
                  <ArrowRight className="h-5 w-5 rotate-90 sm:rotate-0 text-(--act)" aria-label="is now" />
                  <div>
                    <p className="font-semibold text-(--act)">{map.new_statute} Section {map.new_section}</p>
                    <p className="text-[0.9375rem]">{map.new_title}</p>
                  </div>
                </div>
                <p className="mt-3 max-w-[75ch] text-[0.9375rem]">
                  <span className="font-semibold">{map.correspondence_label}.</span> {map.notes}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onSelectQuery && onSelectQuery(`Explain how ${map.new_statute} Section ${map.new_section} compares to ${map.old_statute} Section ${map.old_section}.`);
                    navigate('/');
                  }}
                  className="link mt-2 py-1 text-[0.9375rem]"
                >
                  Ask how they differ
                </button>
              </li>
            ))}
          </ul>

          {filteredMappings.length === 0 && (
            <div className="py-12 text-center">
              <p className="font-medium">No old or new sections match.</p>
              <button
                type="button"
                onClick={() => {
                  setConcordanceSearch('');
                  setConcordanceTypeFilter('ALL');
                }}
                className="btn mt-4"
              >
                Clear search
              </button>
            </div>
          )}
        </section>
      )}

      {inspectSection && (
        <Modal
          onClose={closeInspect}
          className="flex items-center justify-center p-3 sm:p-6 bg-ink/60"
          aria-labelledby="modal-section-title"
        >
          <div data-act={actKey(inspectSection.statute_code)} className="w-full max-w-3xl max-h-full flex flex-col rounded-xl bg-white overflow-hidden">
            <div className="on-colour flex items-start justify-between gap-3 bg-(--act) text-white pl-6 pr-3 py-4">
              <div className="min-w-0">
                <h2 id="modal-section-title" className="text-xl font-bold">
                  Section {inspectSection.section_number}, {inspectSection.statute_short}
                </h2>
                <p className="mt-0.5">{inspectSection.title}</p>
              </div>
              <button type="button" onClick={closeInspect} aria-label="Close section" className="h-11 w-11 shrink-0 grid place-items-center rounded-lg hover:bg-white/20">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div tabIndex={0} aria-label="Section text" className="flex-1 min-h-0 overflow-y-auto px-6 py-5 focus-visible:-outline-offset-2">
              {history && (
                <div className="mb-5 rounded-lg bg-(--act-wash) p-4 text-[0.9375rem]">
                  <p className="font-semibold">
                    Replaces {history.old_statute} Section {history.old_section} ({history.correspondence_label})
                  </p>
                  {history.notes && <p className="mt-1">{history.notes}</p>}
                </div>
              )}
              <p className="max-w-[72ch] whitespace-pre-wrap">{inspectSection.section_text}</p>
              {inspectSection.may_include_next && (
                <p className="mt-3 text-warn">This extract may run into the next section.</p>
              )}
              <p className="mt-5 text-sm text-muted break-words">
                {inspectSection.gazette_page || 'Page not available'}, {inspectSection.source_file || inspectSection.statute_code}
                {inspectSection.chunk_id != null && `, chunk ${inspectSection.chunk_id}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 sm:px-6 py-3">
              <button type="button" onClick={() => handleNavigateSection('prev')} aria-label="Previous section" className="btn">
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <button type="button" onClick={() => handleNavigateSection('next')} aria-label="Next section" className="btn">
                Next <ChevronRight className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => handleCopyModalText(inspectSection.section_text)} className="btn sm:ml-auto">
                {copiedModalText ? 'Copied' : 'Copy text'}
              </button>
              <button type="button" onClick={() => handleCopyCitation(inspectSection)} className="btn">
                {copiedSection === `${inspectSection.statute_code}-${inspectSection.section_number}` ? 'Copied' : 'Copy citation'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const q = `Explain Section ${inspectSection.section_number} of ${inspectSection.statute_short} (${inspectSection.title}) in detail.`;
                  setInspectSection(null);
                  onSelectQuery && onSelectQuery(q);
                  navigate('/');
                }}
                className="btn btn-primary"
              >
                Ask about this section
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
