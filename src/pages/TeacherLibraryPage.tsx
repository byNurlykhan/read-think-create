import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookCover, Card, EmptyState, PageHeader, SectionTitle } from '../components/ui';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { GENRES, genreLabel } from '../lib/constants';
import { formatDateKey, localDateKey } from '../lib/date';
import { errorMessage } from '../lib/errors';
import { formatBytes } from '../lib/image';
import type { GenreId } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useTeacherData } from '../state/TeacherDataContext';

export function TeacherLibraryPage() {
  const { backend } = useAuth();
  const { snapshot, refresh, selectedClass } = useTeacherData();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const activeClass = selectedClass ?? snapshot.classes[0] ?? null;
  const books = activeClass
    ? snapshot.books
        .filter((book) => book.classId === activeClass.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];

  const fileRef = useRef<HTMLInputElement>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pages, setPages] = useState(0);
  const [genre, setGenre] = useState<GenreId>('story');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openAdd = () => {
    setTitle('');
    setAuthor('');
    setPages(0);
    setGenre('story');
    setDescription('');
    setFile(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = '';
    setAddOpen(true);
  };

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeClass) return;
    setError(null);
    if (!title.trim() || author.trim().length < 2 || pages < 1) {
      setError('Кітап атын, авторын және бет санын толтырыңыз.');
      return;
    }
    if (!file) {
      setError('EPUB файлын таңдаңыз.');
      return;
    }
    setAdding(true);
    try {
      await backend.addBook({
        classId: activeClass.id,
        title: title.trim(),
        author: author.trim(),
        pages,
        genre,
        description: description.trim(),
        file,
      });
      await refresh();
      showToast('Кітап кітапханаға қосылды!');
      setAddOpen(false);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (bookId: string, bookTitle: string) => {
    if (
      !window.confirm(
        `«${bookTitle}» кітабын жоюға сенімдісің бе? Оқушылардың оқу барысы мен осы кітапқа қатысты аяқталған жазбалары жойылады.`,
      )
    ) {
      return;
    }
    setDeletingId(bookId);
    try {
      await backend.deleteBook(bookId);
      await refresh();
      showToast('Кітап жойылды.');
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  if (!activeClass) {
    return (
      <div>
        <PageHeader
          eyebrow="Кітапхана"
          title="Сынып кітапханасы"
          subtitle="EPUB кітаптарды қосып, оқушыларға оқуға мүмкіндік беріңіз."
        />
        <Card>
          <EmptyState
            icon="library"
            title="Алдымен сынып құрыңыз"
            text="Кітап қосу үшін алдымен «Шолу» бөлімінде сынып құру керек."
            action={
              <Button onClick={() => navigate('/teacher')} leftIcon={<Icon name="arrowLeft" size={18} />}>
                Шолуға өту
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="teacher-library-page">
      <PageHeader
        eyebrow="Кітапхана"
        title="Сынып кітапханасы"
        subtitle={`${activeClass.name} · оқушылар осы жердегі EPUB кітаптарды қосымшаның ішінде оқи алады.`}
        actions={
          <Button onClick={openAdd} leftIcon={<Icon name="plus" size={18} />}>
            EPUB кітап қосу
          </Button>
        }
      />

      <Card className="teacher-library-card">
        <SectionTitle
          title="Электрондық кітаптар"
          subtitle="Оқу қаріпі, түнгі режим, бетбелгі және оқу пайызы автоматты жұмыс істейді"
          action={<span className="count-chip">{books.length} кітап</span>}
        />
        {books.length === 0 ? (
          <EmptyState
            icon="library"
            title="Кітапхана әзірге бос"
            text="Бірінші EPUB кітапты қосыңыз. Ол оқушылардың кітапханасында дереу пайда болады. Қосымшаның public/books қалтасында екі үлгі EPUB бар."
            action={
              <Button onClick={openAdd} leftIcon={<Icon name="plus" size={18} />}>
                EPUB кітап қосу
              </Button>
            }
          />
        ) : (
          <div className="teacher-book-grid">
            {books.map((book) => (
              <article key={book.id} className="teacher-book-card">
                <BookCover book={book} />
                <div className="teacher-book-card__body">
                  <h3>{book.title}</h3>
                  <p>{book.author}</p>
                  <div className="teacher-book-card__meta">
                    <span>{genreLabel(book.genre)}</span>
                    <span>{book.pages} бет</span>
                  </div>
                  {book.description ? <p className="teacher-book-card__desc">{book.description}</p> : null}
                  <div className="teacher-book-card__foot">
                    <small>
                      {formatDateKey(localDateKey(new Date(book.createdAt)))} қосылды
                    </small>
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={deletingId === book.id}
                      onClick={() => void handleDelete(book.id, book.title)}
                      leftIcon={<Icon name="trash" size={17} />}
                    >
                      Жою
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      <p className="teacher-note">
        <Icon name="info" size={18} />
        Қолдау көрсетілетін формат: EPUB (.epub), көлемі 60 МБ-қа дейін. Кітап қосылған
        соң оқушы оны ашқанда оқу пайызы, бетбелгі мен қаріп баптаулары автоматты
        сақталады.
      </p>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="EPUB кітап қосу" size="md">
        <form className="form-stack" onSubmit={handleAdd}>
          <div className="form-grid form-grid--two">
            <div className="field">
              <label className="field__label" htmlFor="teacher-book-title">
                Кітап аты
              </label>
              <input
                id="teacher-book-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={160}
                placeholder="Мысалы: Жұлдызды кітапхана"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="teacher-book-author">
                Автор
              </label>
              <input
                id="teacher-book-author"
                className="input"
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                maxLength={100}
                placeholder="Автордың аты-жөні"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="teacher-book-pages">
                Бет саны
              </label>
              <input
                id="teacher-book-pages"
                className="input"
                type="number"
                min={1}
                max={5000}
                value={pages === 0 ? '' : pages}
                onChange={(event) => setPages(Number(event.target.value) || 0)}
                placeholder="Мысалы: 120"
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="teacher-book-genre">
                Жанр
              </label>
              <select
                id="teacher-book-genre"
                className="input"
                value={genre}
                onChange={(event) => setGenre(event.target.value as GenreId)}
              >
                {GENRES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="teacher-book-description">
              Қысқаша сипаттама
            </label>
            <textarea
              id="teacher-book-description"
              className="input"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={700}
              placeholder="Кітап туралы бір-екі сөйлем (міндетті емес)"
            />
          </div>
          <div className="field">
            <span className="field__label">EPUB файлы</span>
            <input
              ref={fileRef}
              type="file"
              accept=".epub,application/epub+zip"
              className="file-input-hidden"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setError(null);
              }}
            />
            <div className="book-file-pick">
              <Button
                variant="secondary"
                onClick={() => fileRef.current?.click()}
                leftIcon={<Icon name="upload" size={18} />}
              >
                Файл таңдау
              </Button>
              <span>
                {file ? `${file.name} · ${formatBytes(file.size)}` : 'Файл таңдалмады (.epub)'}
              </span>
            </div>
            <p className="field__hint">Тек .epub форматы, көлемі 60 МБ-қа дейін.</p>
          </div>
          {error ? (
            <div className="form-error" role="alert">
              <Icon name="alert" size={20} />
              <span>{error}</span>
            </div>
          ) : null}
          <div className="modal-actions">
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              Бас тарту
            </Button>
            <Button
              type="submit"
              loading={adding}
              disabled={!file || !title.trim() || author.trim().length < 2 || pages < 1}
              leftIcon={<Icon name="upload" size={18} />}
            >
              Кітапханаға қосу
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
