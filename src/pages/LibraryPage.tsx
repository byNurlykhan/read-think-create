import { Link } from 'react-router-dom';
import {
  BookCover,
  Card,
  Chip,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionTitle,
  StatusBadge,
} from '../components/ui';
import { Icon } from '../components/Icon';
import { GENRES, genreLabel } from '../lib/constants';
import { formatDateKey, localDateKey } from '../lib/date';
import { useStudentData } from '../state/StudentDataContext';

export function LibraryPage() {
  const { snapshot } = useStudentData();
  const { books, progress, readingEntries } = snapshot;
  const sortedEntries = [...readingEntries].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  return (
    <div className="library-page">
      <PageHeader
        eyebrow="Оқу әлемі"
        title="Кітапхана"
        subtitle="Электрондық кітапты оқы немесе қағаз кітап туралы әсеріңді жаз."
        actions={
          <>
            <Link to="/gallery" className="btn btn--secondary btn--md">
              <Icon name="image" size={19} />
              <span>Галерея</span>
            </Link>
            <Link to="/books/new" className="btn btn--primary btn--md">
              <Icon name="plus" size={19} />
              <span>Физикалық кітап қосу</span>
            </Link>
          </>
        }
      />

      <Card className="library-section">
        <SectionTitle
          title="Электрондық кітаптар"
          subtitle="Сынып кітапханасындағы EPUB кітаптар"
          action={<span className="count-chip">{books.length} кітап</span>}
        />
        {books.length === 0 ? (
          <EmptyState
            icon="library"
            title="Кітапхана әзірге бос"
            text="Сынып жетекшісі EPUB кітап қосқан соң, олар осы жерде пайда болады. Әзірге физикалық кітап туралы жазба қосуға болады."
            action={
              <Link to="/books/new" className="btn btn--primary btn--md">
                Физикалық кітап қосу
              </Link>
            }
          />
        ) : (
          <div className="book-grid">
            {books.map((book) => {
              const itemProgress = progress.find((item) => item.bookId === book.id);
              const completed = Boolean(itemProgress?.completedAt);
              const started = Boolean(itemProgress && itemProgress.percent > 0);
              return (
                <article key={book.id} className="book-card">
                  <div className="book-card__cover">
                    <BookCover book={book} progress={itemProgress?.percent} />
                    {completed ? (
                      <span className="book-card__done">
                        <Icon name="check" size={16} />
                        Аяқталды
                      </span>
                    ) : null}
                  </div>
                  <div className="book-card__body">
                    <div className="book-card__tags">
                      <Chip tone={book.genre === 'fairy' ? 'amber' : book.genre === 'poem' ? 'green' : 'lavender'}>
                        {genreLabel(book.genre)}
                      </Chip>
                    </div>
                    <h3>{book.title}</h3>
                    <p className="book-card__author">{book.author}</p>
                    {started && itemProgress ? (
                      <ProgressBar value={itemProgress.percent} showValue />
                    ) : null}
                    <div className="book-card__meta">
                      <span>
                        <Icon name="book" size={16} />
                        {book.pages} бет
                      </span>
                      {started && itemProgress && !completed ? (
                        <span>{Math.round(itemProgress.percent)}% оқылды</span>
                      ) : null}
                    </div>
                    <Link
                      to={`/read/${book.id}`}
                      className={`btn ${completed ? 'btn--secondary' : 'btn--primary'} btn--md book-card__btn`}
                    >
                      <Icon name="bookOpen" size={18} />
                      <span>
                        {completed
                          ? 'Қайта оқу'
                          : started
                            ? 'Жалғастыру'
                            : 'Оқуды бастау'}
                      </span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="library-section">
        <SectionTitle
          title="Менің физикалық кітаптарым"
          subtitle="Қағаз кітап туралы 3 сұраққа жауап берген жазбалар"
          action={
            <Link to="/books/new" className="text-link">
              <Icon name="plus" size={18} />
              Қосу
            </Link>
          }
        />
        {sortedEntries.length === 0 ? (
          <EmptyState
            icon="book"
            title="Әзірге физикалық кітап жазбаң жоқ"
            text="Қағаз кітап оқыдың ба? Оның атын, авторын және бет санын жазып, үш сұраққа жауап бер. Мұғалім бекіткен соң ұпай аласың."
            action={
              <Link to="/books/new" className="btn btn--primary btn--md">
                Бірінші кітапты қосу
              </Link>
            }
          />
        ) : (
          <div className="entry-list">
            {sortedEntries.map((entry) => (
              <article key={entry.id} className="entry-card">
                <div className="entry-card__main">
                  <span className={`entry-card__icon ${entry.status === 'approved' ? 'is-approved' : ''}`.trim()}>
                    <Icon name="book" size={24} />
                  </span>
                  <div className="entry-card__text">
                    <div className="entry-card__title-row">
                      <h3>{entry.title}</h3>
                      <StatusBadge status={entry.status} />
                    </div>
                    <p>
                      {entry.author} · {entry.pages} бет · {genreLabel(entry.genre)}
                    </p>
                    <div className="entry-card__meta">
                      <span>
                        <Icon name="calendar" size={16} />
                        {formatDateKey(localDateKey(new Date(entry.createdAt)))}
                      </span>
                      {entry.status === 'approved' ? (
                        <span className="xp-earned">
                          <Icon name="star" size={16} filled />
                          +{entry.xpAwarded} ұпай
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
                <details className="entry-card__details">
                  <summary>Үш сұраққа жауабым</summary>
                  <div className="entry-card__answers">
                    <div>
                      <strong>Басты кейіпкер кім?</strong>
                      <p>{entry.answers.hero}</p>
                    </div>
                    <div>
                      <strong>Саған қай сәт ұнады?</strong>
                      <p>{entry.answers.favoriteMoment}</p>
                    </div>
                    <div>
                      <strong>Сен оның орнында не істер едің?</strong>
                      <p>{entry.answers.wouldDo}</p>
                    </div>
                  </div>
                </details>
                {entry.status === 'approved' ? (
                  <Link
                    to={`/review/new?book=${encodeURIComponent(entry.title)}`}
                    className="btn btn--secondary btn--sm entry-card__action"
                  >
                    <Icon name="pen" size={17} />
                    <span>Пікір жазу</span>
                  </Link>
                ) : entry.status === 'pending' ? (
                  <p className="entry-card__note">
                    <Icon name="clock" size={17} />
                    Мұғалім бекіткен соң ұпай мен жапырақ қосылады.
                  </p>
                ) : (
                  <p className="entry-card__note entry-card__note--muted">
                    Бұл жазба қабылданбады. Сынып жетекшісінен себебін сұрауға болады.
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </Card>

      <p className="library-note">
        <Icon name="info" size={18} />
        Кітап жанры: {GENRES.map((genre) => genre.label).join(', ')}.
      </p>
    </div>
  );
}
