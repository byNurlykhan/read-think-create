import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ePub, {
  type Book as EpubBook,
  type Location,
  type NavItem,
  type Rendition,
} from 'epubjs';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { errorMessage } from '../lib/errors';
import type { Bookmark } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

const DAY_THEME = {
  body: {
    background: '#FFFFFF',
    color: '#1D2340',
    'line-height': '1.75',
  },
  a: { color: '#2F54EB' },
  h1: { color: '#2F54EB' },
  h2: { color: '#2F54EB' },
  '.note': { background: '#F2F4FF', color: '#1D2340' },
  '::selection': { background: '#DDE5FF', color: '#1D2340' },
};

const NIGHT_THEME = {
  body: {
    background: '#10162E',
    color: '#E7E9FF',
    'line-height': '1.75',
  },
  a: { color: '#AFC4FF' },
  h1: { color: '#FFFFFF' },
  h2: { color: '#FFFFFF' },
  '.note': { background: '#1A2347', color: '#E7E9FF', 'border-left-color': '#F5A524' },
  '::selection': { background: '#2F54EB', color: '#FFFFFF' },
};

function clampFontSize(value: number): number {
  return Math.min(32, Math.max(16, Math.round(value)));
}

function readStoredFontSize(): number {
  try {
    const raw = Number(localStorage.getItem('rtc-reader-font-v1'));
    return Number.isFinite(raw) && raw > 0 ? clampFontSize(raw) : 20;
  } catch {
    return 20;
  }
}

function readStoredNight(): boolean {
  try {
    return localStorage.getItem('rtc-reader-night-v1') === '1';
  } catch {
    return false;
  }
}

interface FlatTocItem {
  href: string;
  label: string;
  depth: number;
}

function flattenToc(items: NavItem[], depth = 0): FlatTocItem[] {
  const rows: FlatTocItem[] = [];
  for (const item of items) {
    rows.push({ href: item.href, label: item.label?.trim() || 'Бөлім', depth });
    if (item.subitems?.length) rows.push(...flattenToc(item.subitems, depth + 1));
  }
  return rows;
}

export function ReaderPage() {
  const { bookId } = useParams<{ bookId: string }>();
  const { backend } = useAuth();
  const { snapshot, refresh } = useStudentData();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const book = useMemo(
    () => snapshot.books.find((item) => item.id === bookId) ?? null,
    [snapshot.books, bookId],
  );
  const initialProgress = useMemo(
    () => snapshot.progress.find((item) => item.bookId === bookId) ?? null,
    // Only the first progress record matters for the initial opening position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookId],
  );
  const bookDataRef = useRef(book);
  bookDataRef.current = book;
  const initialBookmarks = useMemo<Bookmark[]>(
    () => initialProgress?.bookmarks ?? [],
    [initialProgress],
  );

  const viewerRef = useRef<HTMLDivElement>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const epubBookRef = useRef<EpubBook | null>(null);
  const percentRef = useRef(initialProgress?.percent ?? 0);
  const cfiRef = useRef<string | null>(initialProgress?.cfi ?? null);
  const bookmarksRef = useRef<Bookmark[]>(initialBookmarks);
  const initializedRef = useRef(false);
  const trackingReadyRef = useRef(false);
  const sessionStartRef = useRef<number | null>(null);
  const sessionStartPercentRef = useRef(0);
  const maxPercentRef = useRef(0);
  const saveTimerRef = useRef<number | null>(null);
  const finalizedRef = useRef(false);
  const leavingRef = useRef(false);
  const locationRef = useRef<Location | null>(null);

  const [percent, setPercent] = useState(initialProgress?.percent ?? 0);
  const [chapter, setChapter] = useState('');
  const [toc, setToc] = useState<NavItem[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(initialBookmarks);
  const [fontSize, setFontSize] = useState(readStoredFontSize);
  const [night, setNight] = useState(readStoredNight);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const tocRows = useMemo(() => flattenToc(toc), [toc]);

  const saveProgressNow = useCallback(
    async (nextPercent: number, nextCfi: string | null) => {
      await backend.saveProgress({
        bookId: bookId ?? '',
        percent: nextPercent,
        cfi: nextCfi,
        bookmarks: bookmarksRef.current,
      });
    },
    [backend, bookId],
  );

  const finalize = useCallback(async () => {
    if (finalizedRef.current) return;
    finalizedRef.current = true;
    try {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (initializedRef.current) {
        await saveProgressNow(percentRef.current, cfiRef.current);
        const secondsSinceStart = sessionStartRef.current
          ? (Date.now() - sessionStartRef.current) / 1000
          : 0;
        const minutes = Math.max(0, Math.round(secondsSinceStart / 60));
        const deltaPercent = Math.max(0, maxPercentRef.current - sessionStartPercentRef.current);
        const pages = Math.max(
          0,
          Math.round((deltaPercent / 100) * (bookDataRef.current?.pages ?? 0)),
        );
        const shouldLog = pages > 0 || minutes >= 2;
        if (shouldLog) {
          await backend.addReadingSession(minutes, pages);
        }
        await refresh().catch(() => undefined);
      }
    } catch (caught) {
      finalizedRef.current = false;
      throw caught;
    }
  }, [backend, refresh, saveProgressNow]);

  const finalizeRef = useRef(finalize);
  useEffect(() => {
    finalizeRef.current = finalize;
  }, [finalize]);

  useEffect(() => {
    if (!book || !viewerRef.current) {
      if (!book) {
        setLoading(false);
        setError('Бұл кітап сынып кітапханасында табылмады.');
      }
      return;
    }
    let cancelled = false;
    let epubBook: EpubBook | null = null;
    let rendition: Rendition | null = null;

    (async () => {
      try {
        const data = await backend.getBookFile(book);
        if (cancelled) return;
        epubBook = ePub(data);
        epubBookRef.current = epubBook;
        await epubBook.ready;
        try {
          await epubBook.locations.generate(1400);
        } catch {
          // Locations improve percentage precision; reading still works without them.
        }
        if (cancelled || !viewerRef.current) return;
        rendition = epubBook.renderTo(viewerRef.current, {
          width: '100%',
          height: '100%',
          flow: 'paginated',
          spread: 'none',
          allowScriptedContent: false,
        });
        renditionRef.current = rendition;
        rendition.themes.register('day', DAY_THEME);
        rendition.themes.register('night', NIGHT_THEME);
        rendition.themes.select('day');
        rendition.themes.fontSize('20px');
        setToc(epubBook.navigation.toc ?? []);

        const handler = (location: Location) => {
          if (!location?.start) return;
          locationRef.current = location;
          cfiRef.current = location.start.cfi;
          let nextPercent: number;
          if (location.atEnd) {
            nextPercent = 100;
          } else {
            const raw = epubBook?.locations.percentageFromCfi(location.start.cfi) ?? 0;
            nextPercent = Math.max(0, Math.min(99, Math.round(raw * 100)));
          }
          if (Number.isFinite(nextPercent)) {
            percentRef.current = nextPercent;
            setPercent(nextPercent);
          }
          let label = '';
          try {
            label = epubBook?.navigation.get(location.start.href)?.label?.trim() ?? '';
          } catch {
            label = '';
          }
          setChapter(label || `Бөлім ${location.start.index + 1}`);
          setAtStart(Boolean(location.atStart));
          setAtEnd(Boolean(location.atEnd));
          if (trackingReadyRef.current) {
            maxPercentRef.current = Math.max(maxPercentRef.current, percentRef.current);
          }
          if (initializedRef.current) {
            if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = window.setTimeout(() => {
              void saveProgressNow(percentRef.current, cfiRef.current).catch(() => undefined);
            }, 1200);
          }
        };
        rendition.on('relocated', handler);

        const completed = Boolean(initialProgress?.completedAt);
        let target: string | undefined;
        if (!completed) {
          if (initialProgress?.cfi) target = initialProgress.cfi;
          else if (
            initialProgress &&
            initialProgress.percent > 0 &&
            initialProgress.percent < 100
          ) {
            try {
              target = epubBook.locations.cfiFromPercentage(initialProgress.percent / 100);
            } catch {
              target = undefined;
            }
          }
        }

        try {
          await rendition.display(target);
        } catch {
          await rendition.display();
        }
        if (cancelled) return;
        await new Promise((resolve) => window.setTimeout(resolve, 80));
        if (cancelled) return;

        if (locationRef.current) {
          const cfi = locationRef.current.start.cfi;
          cfiRef.current = cfi;
          let nextPercent = locationRef.current.atEnd
            ? 100
            : Math.round(epubBook.locations.percentageFromCfi(cfi) * 100);
          nextPercent = Math.max(0, Math.min(nextPercent, locationRef.current.atEnd ? 100 : 99));
          percentRef.current = nextPercent;
          setPercent(nextPercent);
        } else if (initialProgress && !completed) {
          percentRef.current = initialProgress.percent;
          setPercent(initialProgress.percent);
        }

        initializedRef.current = true;
        trackingReadyRef.current = true;
        sessionStartRef.current = Date.now();
        sessionStartPercentRef.current = percentRef.current;
        maxPercentRef.current = percentRef.current;
        setLoading(false);

        try {
          rendition.themes.select(night ? 'night' : 'day');
          rendition.themes.fontSize(`${fontSize}px`);
        } catch {
          // theme application is best-effort
        }
      } catch (caught) {
        if (!cancelled) {
          setError(errorMessage(caught, 'Кітапты ашу мүмкін болмады.'));
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      try {
        rendition?.destroy();
      } catch {
        // ignore
      }
      try {
        epubBook?.destroy();
      } catch {
        // ignore
      }
      renditionRef.current = null;
      epubBookRef.current = null;
    };
    // The book object is only needed for the initial opening; progress/bookmark updates
    // must not restart the reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, backend]);

  useEffect(() => {
    try {
      localStorage.setItem('rtc-reader-font-v1', String(fontSize));
    } catch {
      // ignore storage failures
    }
    const rendition = renditionRef.current;
    if (rendition) {
      try {
        rendition.themes.fontSize(`${fontSize}px`);
      } catch {
        // ignore
      }
    }
  }, [fontSize]);

  useEffect(() => {
    try {
      localStorage.setItem('rtc-reader-night-v1', night ? '1' : '0');
    } catch {
      // ignore storage failures
    }
    const rendition = renditionRef.current;
    if (rendition) {
      try {
        rendition.themes.select(night ? 'night' : 'day');
        rendition.themes.fontSize(`${fontSize}px`);
      } catch {
        // ignore
      }
    }
  }, [night, fontSize]);

  useEffect(
    () => () => {
      void finalizeRef.current().catch(() => undefined);
    },
    [],
  );

  const handlePrevious = () => {
    if (!renditionRef.current) return;
    void renditionRef.current.prev().catch(() => undefined);
  };

  const handleNext = () => {
    if (!renditionRef.current) return;
    void renditionRef.current.next().catch(() => undefined);
  };

  const goTo = async (target: string) => {
    if (!renditionRef.current) return;
    try {
      await renditionRef.current.display(target);
      setSettingsOpen(false);
    } catch {
      showToast('Бұл бөлімді ашу мүмкін болмады.', 'error');
    }
  };

  const addBookmark = async () => {
    const cfi = cfiRef.current;
    if (!cfi) {
      showToast('Бетбелгі қоятын бет анықталмады. Кітап толық ашылған соң қайталап көр.', 'error');
      return;
    }
    const exists = bookmarksRef.current.some((item) => item.cfi === cfi);
    if (exists) {
      showToast('Бұл бетте бетбелгі бар. Оны тізімнен жоюға болады.');
      return;
    }
    const bookmark: Bookmark = {
      cfi,
      label: chapter || `Оқу орны ${percentRef.current}%`,
      percent: percentRef.current,
      createdAt: new Date().toISOString(),
    };
    const next = [...bookmarksRef.current, bookmark];
    bookmarksRef.current = next;
    setBookmarks(next);
    try {
      await saveProgressNow(percentRef.current, cfi);
      showToast('Бетбелгі қосылды.');
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    }
  };

  const removeBookmark = async (bookmark: Bookmark) => {
    const next = bookmarksRef.current.filter((item) => item.cfi !== bookmark.cfi);
    bookmarksRef.current = next;
    setBookmarks(next);
    try {
      await saveProgressNow(percentRef.current, cfiRef.current);
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    }
  };

  const handleClose = async () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    try {
      await finalize();
      navigate('/library');
    } catch (caught) {
      leavingRef.current = false;
      finalizedRef.current = false;
      setLeaving(false);
      showToast(errorMessage(caught, 'Оқу барысын сақтау мүмкін болмады.'), 'error');
    }
  };

  if (!book) {
    return (
      <div className="reader-shell">
        <header className="reader-header">
          <button type="button" className="reader-icon-btn" onClick={() => navigate('/library')} aria-label="Кітапханаға оралу">
            <Icon name="arrowLeft" size={24} />
          </button>
          <div className="reader-header__title">
            <strong>Кітап табылмады</strong>
          </div>
          <span className="reader-header__spacer" />
        </header>
        <div className="reader-error">
          <span>
            <Icon name="alert" size={38} />
          </span>
          <h2>Бұл кітап кітапханада жоқ</h2>
          <p>Ол жойылған болуы мүмкін. Кітапханаға оралып, басқа кітапты таңда.</p>
          <Button onClick={() => navigate('/library')} leftIcon={<Icon name="library" size={19} />}>
            Кітапханаға оралу
          </Button>
        </div>
      </div>
    );
  }

  const isBookmarked = bookmarks.some((item) => item.cfi === cfiRef.current);

  return (
    <div className={`reader-shell ${night ? 'is-night' : ''}`.trim()}>
      <header className="reader-header">
        <button
          type="button"
          className="reader-icon-btn"
          onClick={() => void handleClose()}
          aria-label="Кітапханаға оралу және оқуды сақтау"
          disabled={leaving}
        >
          <Icon name="arrowLeft" size={24} />
        </button>
        <div className="reader-header__title">
          <strong>{book.title}</strong>
          <span>{chapter || book.author}</span>
        </div>
        <div className="reader-header__actions">
          <span className="reader-percent">{percent}%</span>
          <button
            type="button"
            className={`reader-icon-btn ${isBookmarked ? 'is-active' : ''}`.trim()}
            onClick={() => void addBookmark()}
            aria-label={isBookmarked ? 'Бұл бетте бетбелгі бар' : 'Осы бетке бетбелгі қою'}
            disabled={loading || Boolean(error)}
          >
            <Icon name="bookmark" size={22} filled={isBookmarked} />
          </button>
          <button
            type="button"
            className="reader-icon-btn"
            onClick={() => setSettingsOpen(true)}
            aria-label="Оқу баптауларын ашу"
            disabled={loading || Boolean(error)}
          >
            <Icon name="settings" size={22} />
          </button>
        </div>
      </header>
      <div className="reader-progressline" aria-hidden="true">
        <span style={{ width: `${percent}%` }} />
      </div>

      <div className="reader-body">
        <div ref={viewerRef} className="reader-viewer" />
        {loading ? (
          <div className="reader-overlay">
            <span className="reader-overlay__mark">
              <Icon name="bookOpen" size={38} />
            </span>
            <span className="spinner spinner--brand" aria-hidden="true" />
            <p>Кітап дайындалып жатыр...</p>
          </div>
        ) : null}
        {error ? (
          <div className="reader-overlay reader-overlay--error">
            <span>
              <Icon name="alert" size={38} />
            </span>
            <h2>Кітапты ашу мүмкін болмады</h2>
            <p>{error}</p>
            <Button onClick={() => navigate('/library')}>Кітапханаға оралу</Button>
          </div>
        ) : null}
        {leaving ? (
          <div className="reader-overlay">
            <span className="spinner spinner--brand" aria-hidden="true" />
            <p>Оқу барысы сақталуда...</p>
          </div>
        ) : null}
      </div>

      <footer className="reader-footer">
        <Button
          variant="secondary"
          onClick={handlePrevious}
          disabled={atStart || loading || Boolean(error)}
          leftIcon={<Icon name="chevronLeft" size={18} />}
        >
          Алдыңғы бет
        </Button>
        <span className="reader-footer__chapter">{chapter || 'Оқу'}</span>
        <Button
          variant="secondary"
          onClick={handleNext}
          disabled={atEnd || loading || Boolean(error)}
          rightIcon={<Icon name="chevronRight" size={18} />}
        >
          Келесі бет
        </Button>
      </footer>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Оқу баптаулары"
        size="md"
        footer={
          <Button onClick={() => setSettingsOpen(false)} fullWidth>
            Дайын
          </Button>
        }
      >
        <div className="reader-settings">
          <section className="reader-setting">
            <h3>Қаріп өлшемі</h3>
            <div className="font-stepper">
              <Button
                variant="secondary"
                onClick={() => setFontSize((value) => clampFontSize(value - 2))}
                disabled={fontSize <= 16}
                aria-label="Қаріпті кішірейту"
              >
                A−
              </Button>
              <strong>{fontSize} px</strong>
              <Button
                variant="secondary"
                onClick={() => setFontSize((value) => clampFontSize(value + 2))}
                disabled={fontSize >= 32}
                aria-label="Қаріпті үлкейту"
              >
                A+
              </Button>
            </div>
            <p>Мәтін өлшемі 16–32 px аралығында реттеледі.</p>
          </section>

          <section className="reader-setting">
            <h3>Оқу режимі</h3>
            <div className="reader-theme-switch" role="group" aria-label="Оқу режимі">
              <button
                type="button"
                className={!night ? 'is-active' : ''}
                onClick={() => setNight(false)}
                aria-pressed={!night}
              >
                <Icon name="sun" size={20} />
                Күндізгі
              </button>
              <button
                type="button"
                className={night ? 'is-active' : ''}
                onClick={() => setNight(true)}
                aria-pressed={night}
              >
                <Icon name="moon" size={20} />
                Түнгі
              </button>
            </div>
          </section>

          <section className="reader-setting">
            <div className="reader-setting__head">
              <h3>Бетбелгілер</h3>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void addBookmark()}
                leftIcon={<Icon name="plus" size={17} />}
              >
                Осы бетті белгілеу
              </Button>
            </div>
            {bookmarks.length === 0 ? (
              <p className="reader-setting__empty">
                Әзірге бетбелгі жоқ. Оқып жүрген бетіңді белгілеп қойсаң, кейін тез
                таба аласың.
              </p>
            ) : (
              <ul className="reader-bookmark-list">
                {[...bookmarks]
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  .map((bookmark) => (
                    <li key={bookmark.cfi}>
                      <button type="button" onClick={() => void goTo(bookmark.cfi)}>
                        <Icon name="bookmark" size={19} />
                        <span>
                          <strong>{bookmark.label}</strong>
                          <small>{bookmark.percent}%</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        aria-label="Бетбелгіні жою"
                        onClick={() => void removeBookmark(bookmark)}
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </section>

          <section className="reader-setting">
            <h3>Мазмұны</h3>
            {tocRows.length === 0 ? (
              <p className="reader-setting__empty">Бұл кітапта мазмұн тізімі жоқ.</p>
            ) : (
              <div className="reader-toc">
                {tocRows.map((row, index) => (
                  <button
                    key={`${row.href}-${index}`}
                    type="button"
                    style={{ paddingLeft: `${12 + row.depth * 16}px` }}
                    onClick={() => void goTo(row.href)}
                  >
                    <Icon name="list" size={17} />
                    <span>{row.label}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </Modal>
    </div>
  );
}
