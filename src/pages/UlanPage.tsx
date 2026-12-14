import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { CertificateModal } from '../components/CertificateModal';
import { GuardedTextarea } from '../components/GuardedTextarea';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import {
  Card,
  Chip,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionTitle,
  StatusBadge,
} from '../components/ui';
import { JUNIOR_JOURNALIST_THRESHOLD } from '../lib/constants';
import { shortDate } from '../lib/date';
import { schoolName, ulanConfig } from '../lib/env';
import { AppError, errorMessage } from '../lib/errors';
import { countWords, getAchievementFacts } from '../lib/progress';
import { sendArticleToUlan } from '../lib/ulan';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

export function UlanPage() {
  const { backend } = useAuth();
  const { snapshot, refresh } = useStudentData();
  const { showToast } = useToast();
  const { student, classInfo, readingEntries, books, progress, articles } = snapshot;

  const bookOptions = useMemo(() => {
    const options: { value: string; title: string; bookId: string | null }[] = [];
    for (const entry of readingEntries.filter((item) => item.status === 'approved')) {
      options.push({ value: `entry:${entry.id}`, title: entry.title, bookId: null });
    }
    for (const book of books) {
      const started = progress.some(
        (item) => item.bookId === book.id && (item.percent > 0 || item.completedAt),
      );
      if (started) {
        options.push({ value: `book:${book.id}`, title: book.title, bookId: book.id });
      }
    }
    return options;
  }, [books, progress, readingEntries]);

  const [choice, setChoice] = useState(bookOptions[0]?.value ?? 'none');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const facts = getAchievementFacts(snapshot);
  const certificateReady = facts.approvedArticles >= JUNIOR_JOURNALIST_THRESHOLD;
  const selectedOption = bookOptions.find((option) => option.value === choice) ?? null;
  const words = countWords(body);
  const canSubmit = title.trim().length >= 3 && body.trim().length >= 50;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!canSubmit) {
      setError('Тақырып кемінде 3, мақала мәтіні кемінде 50 таңба болуы керек.');
      return;
    }
    setSubmitting(true);
    try {
      await backend.submitArticle({
        bookId: choice === 'none' ? null : selectedOption?.bookId ?? null,
        title: title.trim(),
        body: body.trim(),
      });
      await refresh();
      showToast('Мақалаң мұғалім тексеруіне жіберілді. Бекітілген соң Ұланға жібере аласың.');
      setTitle('');
      setBody('');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendToUlan = async (article: (typeof articles)[number]) => {
    setSendingId(article.id);
    try {
      const book = article.bookId ? books.find((item) => item.id === article.bookId) : null;
      const result = await sendArticleToUlan({
        articleId: article.id,
        studentName: student.fullName,
        className: classInfo.name,
        schoolName,
        title: article.title,
        body: article.body,
        bookTitle: book?.title ?? '',
      });
      if (result.simulated && backend.mode !== 'demo') {
        throw new AppError(
          'UNKNOWN',
          '«Ұлан» газетіне жіберу әлі бапталмаған. Әкімші VITE_ULAN_WEBHOOK_URL мәнін орнатуы керек.',
        );
      }
      await backend.markArticleSubmittedToUlan(article.id);
      await refresh();
      showToast(
        result.simulated
          ? 'Демо режим: мақала «Ұланға жіберілді» деп белгіленді.'
          : 'Мақалаң «Ұлан» газетіне сәтті жіберілді!',
      );
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setSendingId(null);
    }
  };

  const sortedArticles = [...articles].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  return (
    <div className="ulan-page">
      <PageHeader
        backTo="/feed"
        eyebrow="Журналистикаға қадам"
        title="«Ұлан» газеті"
        subtitle="Оқыған кітабың туралы мақала жазып, өз атыңнан «Ұлан» газетіне жібер. Тұрақты автор болсаң — «Жас тілшісі» куәлігі сенікі!"
      />

      <div className="ulan-layout">
        <div className="ulan-main">
          <Card className="form-card">
            <SectionTitle
              title="Жаңа мақала"
              subtitle="Өз атыңнан жаз — оқырмандар сенің ойыңды естиді"
            />
            <form className="form-stack" onSubmit={handleSubmit}>
              <div className="field">
                <label className="field__label" htmlFor="ulan-book">
                  Қай кітап туралы?
                </label>
                <select
                  id="ulan-book"
                  className="input"
                  value={choice}
                  onChange={(event) => setChoice(event.target.value)}
                >
                  {bookOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.title}
                    </option>
                  ))}
                  <option value="none">Жалпы оқу туралы</option>
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="ulan-title">
                  Мақала тақырыбы
                </label>
                <input
                  id="ulan-title"
                  className="input"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Мысалы: Кітап — менің досым"
                  maxLength={140}
                  autoComplete="off"
                />
              </div>
              <div className="field">
                <div className="field__label-row">
                  <label className="field__label" htmlFor="ulan-body">
                    Мақала мәтіні
                  </label>
                  <span className="char-count">
                    {body.trim().length} таңба · {words} сөз
                  </span>
                </div>
                <GuardedTextarea
                  id="ulan-body"
                  value={body}
                  onChange={setBody}
                  rows={9}
                  maxLength={5000}
                  placeholder="Оқырмандарға не айтқың келеді? Ойыңды еркін жеткіз..."
                />
              </div>
              {error ? (
                <div className="form-error" role="alert">
                  <Icon name="alert" size={20} />
                  <span>{error}</span>
                </div>
              ) : null}
              <div className="form-actions">
                <Button
                  type="submit"
                  loading={submitting}
                  disabled={!canSubmit}
                  leftIcon={<Icon name="send" size={19} />}
                >
                  Мұғалімге жіберу
                </Button>
              </div>
              <p className="form-footnote">
                <Icon name="info" size={17} />
                Мақала алдымен мұғалім тексеруіне түседі. Бекітілген соң оны «Ұлан»
                газетіне жіберу батырмасы пайда болады.
              </p>
            </form>
          </Card>

          <Card className="ulan-articles">
            <SectionTitle
              title="Менің мақалаларым"
              subtitle="Барлық жіберген мақалаларың мен олардың мәртебесі"
              action={
                <Chip tone={facts.approvedArticles >= JUNIOR_JOURNALIST_THRESHOLD ? 'green' : 'amber'} icon="feather">
                  {facts.approvedArticles} бекітілген
                </Chip>
              }
            />
            {sortedArticles.length === 0 ? (
              <EmptyState
                icon="feather"
                title="Әзірге мақалаң жоқ"
                text="Алғашқы мақалаңды жоғарыдағы өрістерді толтырып жаз. Бекітілген 3 мақала — «Жас тілшісі» куәлігіне жол."
              />
            ) : (
              <div className="ulan-article-list">
                {sortedArticles.map((article) => (
                  <article key={article.id} className="ulan-article">
                    <div className="ulan-article__head">
                      <div>
                        <h3>{article.title}</h3>
                        <p>{shortDate(article.createdAt)}</p>
                      </div>
                      <StatusBadge status={article.status} />
                    </div>
                    <p className="ulan-article__text">{article.body}</p>
                    <div className="ulan-article__foot">
                      {article.submittedToUlanAt ? (
                        <Chip tone="green" icon="checkCircle">
                          Ұланға жіберілді · {shortDate(article.submittedToUlanAt)}
                        </Chip>
                      ) : article.status === 'approved' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={sendingId === article.id}
                          onClick={() => void handleSendToUlan(article)}
                          leftIcon={<Icon name="feather" size={17} />}
                        >
                          Ұланға жіберу
                        </Button>
                      ) : article.status === 'pending' ? (
                        <span className="ulan-article__note">
                          <Icon name="clock" size={17} />
                          Мұғалім тексеруде
                        </span>
                      ) : (
                        <span className="ulan-article__note ulan-article__note--muted">
                          Мақала қабылданбады
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </Card>
        </div>

        <aside className="ulan-side">
          <Card className="ulan-certificate">
            <span className="ulan-certificate__seal">✒</span>
            <p className="eyebrow">Марапат</p>
            <h2>«Жас тілшісі» куәлігі</h2>
            <p>
              «Ұлан» газетіне ұсынылатын 3 мақалаң бекітілсе, осы куәлікке ие боласың.
              Оны басып шығаруға немесе PDF етіп сақтауға болады.
            </p>
            <div className="ulan-certificate__progress">
              <div>
                <strong>{facts.approvedArticles}</strong>
                <span>/ {JUNIOR_JOURNALIST_THRESHOLD} мақала</span>
              </div>
              <ProgressBar
                value={
                  (Math.min(facts.approvedArticles, JUNIOR_JOURNALIST_THRESHOLD) /
                    JUNIOR_JOURNALIST_THRESHOLD) *
                  100
                }
                tone="amber"
              />
            </div>
            {certificateReady ? (
              <Button
                variant="amber"
                fullWidth
                onClick={() => setCertificateOpen(true)}
                leftIcon={<Icon name="award" size={19} />}
              >
                Куәлікті көру
              </Button>
            ) : (
              <p className="ulan-certificate__hint">
                <Icon name="info" size={17} />
                Бекітілген мақалалар саны 3-ке жеткенде куәлік дайын болады.
              </p>
            )}
          </Card>

          <Card className="ulan-tips">
            <SectionTitle title="Жақсы мақала қалай жазылады?" />
            <ol>
              <li>
                <strong>Қызықты баста.</strong> Оқырманды бірінші сөйлеммен баурап ал.
              </li>
              <li>
                <strong>Нақты мысал келтір.</strong> Кітаптан ұнаған сәтіңді сипатта.
              </li>
              <li>
                <strong>Өз ойыңды айт.</strong> Бұл кітап саған нені үйретті?
              </li>
              <li>
                <strong>Оқырманға сұрақ қой.</strong> Оларды да кітап оқуға шақыр.
              </li>
            </ol>
          </Card>

          {!ulanConfig.url ? (
            <div className="demo-hint">
              <Icon name="info" size={19} />
              <p>
                {backend.mode === 'demo'
                  ? 'Демо режимде «Ұланға жіберу» имитацияланады. Нақты жіберу үшін Google Apps Script мекенжайын баптаңыз.'
                  : '«Ұлан» байланысы әлі бапталмаған. Әкімші VITE_ULAN_WEBHOOK_URL мәнін орнатуы керек.'}
              </p>
            </div>
          ) : null}
        </aside>
      </div>

      <CertificateModal
        open={certificateOpen}
        onClose={() => setCertificateOpen(false)}
        studentName={student.fullName}
        className={classInfo.name}
      />
    </div>
  );
}
