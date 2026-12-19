import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { GuardedTextarea } from '../components/GuardedTextarea';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { Card, PageHeader, ProgressBar } from '../components/ui';
import { formatDateKey, localDateKey } from '../lib/date';
import { errorMessage } from '../lib/errors';
import { NOTE_TASKS, type NoteTask, type TaskBlock } from '../lib/tasks';
import type { NoteKind } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

const BLOCKS: { id: TaskBlock; title: string; lead: string; tone: string }[] = [
  { id: 'read', title: 'Read', lead: 'Оқы да, кітаптың ішіне үңіл', tone: 'blue' },
  { id: 'think', title: 'Think', lead: 'Оқығаның туралы ойлан', tone: 'amber' },
  { id: 'create', title: 'Create', lead: 'Кітаптан шабыт алып, өзің жаса', tone: 'green' },
];

export function TasksPage() {
  const { snapshot } = useStudentData();
  const [openKind, setOpenKind] = useState<NoteKind | null>(null);

  const bookTitles = useMemo(() => {
    const titles = new Set<string>();
    snapshot.books.forEach((book) => titles.add(book.title));
    snapshot.readingEntries.forEach((entry) => titles.add(entry.title));
    return Array.from(titles);
  }, [snapshot.books, snapshot.readingEntries]);

  const myImages = snapshot.media.filter(
    (item) => item.studentId === snapshot.student.id && item.kind !== 'audio',
  );

  return (
    <div className="tasks-page">
      <PageHeader
        eyebrow="Бір шығарма, үш оқу әрекеті"
        title="Тапсырмалар"
        subtitle="Кітапты қолыңа ал да, оқып отырып осында түрте бер. Әр жазбаға 1 ұпай."
      />

      <datalist id="task-book-titles">
        {bookTitles.map((title) => (
          <option key={title} value={title} />
        ))}
      </datalist>

      <div className="task-blocks">
        {BLOCKS.map((block) => (
          <section key={block.id} className={`task-block task-block--${block.tone}`}>
            <header className="task-block__head">
              <h2>{block.title}</h2>
              <p>{block.lead}</p>
            </header>

            {block.id === 'read'
              ? snapshot.quizzes.map((quiz) => {
                  const attempts = snapshot.quizAttempts.filter((a) => a.quizId === quiz.id);
                  const best = attempts.reduce((max, a) => Math.max(max, a.score), 0);
                  return (
                    <Link key={quiz.id} to={`/quiz/${quiz.id}`} className="card task-card task-card--link">
                      <span className="task-card__head">
                        <span className="task-card__icon">
                          <Icon name={attempts.length ? 'checkCircle' : 'list'} size={24} />
                        </span>
                        <span className="task-card__title">
                          <strong>Тест. {quiz.title}</strong>
                          <small>
                            {attempts.length
                              ? `Ең жақсы нәтиже ${best} / ${quiz.questions.length}`
                              : `${quiz.questions.length} сұрақ${quiz.bookTitle ? `, «${quiz.bookTitle}»` : ''}`}
                          </small>
                        </span>
                        <Icon name="chevronRight" size={20} />
                      </span>
                    </Link>
                  );
                })
              : null}

            {NOTE_TASKS.filter((task) => task.block === block.id).map((task) => (
              <TaskCard
                key={task.kind}
                task={task}
                open={openKind === task.kind}
                onToggle={() => setOpenKind((current) => (current === task.kind ? null : task.kind))}
              />
            ))}

            {block.id === 'create' ? (
              <Link to="/gallery/upload" className="card task-card task-card--link">
                <span className="task-card__head">
                  <span className="task-card__icon">
                    <Icon name="camera" size={24} />
                  </span>
                  <span className="task-card__title">
                    <strong>Кітапқа сурет сал</strong>
                    <small>
                      {myImages.length
                        ? `${myImages.length} сурет жүктедің`
                        : 'Салған суретіңді суретке түсіріп жүкте'}
                    </small>
                  </span>
                  <Icon name="chevronRight" size={20} />
                </span>
              </Link>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}

function TaskCard({
  task,
  open,
  onToggle,
}: {
  task: NoteTask;
  open: boolean;
  onToggle: () => void;
}) {
  const { backend } = useAuth();
  const { snapshot, refresh } = useStudentData();
  const { showToast } = useToast();
  const notes = snapshot.notes
    .filter((note) => note.kind === task.kind)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const count = notes.length;
  const done = count >= task.target;
  const [bookTitle, setBookTitle] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (body.trim().length < task.minLength) return;
    setSaving(true);
    try {
      await backend.addNote({ kind: task.kind, bookTitle, body: body.trim() });
      await refresh();
      setBody('');
      showToast(count + 1 >= task.target && !done ? 'Жарайсың, тапсырма орындалды!' : 'Жазба сақталды. +1 ұпай');
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (!window.confirm('Бұл жазбаны өшірейін бе?')) return;
    setDeletingId(noteId);
    try {
      await backend.deleteNote(noteId);
      await refresh();
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Card className={`task-card ${done ? 'is-done' : ''} ${open ? 'is-open' : ''}`.trim()}>
      <button type="button" className="task-card__head" onClick={onToggle} aria-expanded={open}>
        <span className="task-card__icon">
          <Icon name={done ? 'checkCircle' : task.icon} size={24} />
        </span>
        <span className="task-card__title">
          <strong>{task.title}</strong>
          <small>
            {Math.min(count, task.target)} / {task.target}
            {count > task.target ? `, артығымен ${count - task.target}` : ''}
          </small>
        </span>
        <Icon name="chevronDown" size={20} />
      </button>
      <ProgressBar value={Math.min(100, (count / task.target) * 100)} />

      {open ? (
        <div className="task-card__body">
          <p className="task-card__hint">{task.hint}</p>
          <form className="form-stack" onSubmit={handleSubmit}>
            <input
              className="input"
              list="task-book-titles"
              value={bookTitle}
              onChange={(event) => setBookTitle(event.target.value)}
              placeholder="Қай кітаптан? (міндетті емес)"
              maxLength={160}
              autoComplete="off"
            />
            <GuardedTextarea
              value={body}
              onChange={setBody}
              rows={task.minLength >= 80 ? 6 : 3}
              maxLength={1500}
              placeholder={task.placeholder}
            />
            <div className="task-card__actions">
              <small>
                {body.trim().length < task.minLength
                  ? `Кемінде ${task.minLength} таңба жаз`
                  : 'Сақтауға болады'}
              </small>
              <Button
                type="submit"
                size="sm"
                loading={saving}
                disabled={body.trim().length < task.minLength}
                leftIcon={<Icon name="plus" size={17} />}
              >
                Сақтау
              </Button>
            </div>
          </form>

          {notes.length > 0 ? (
            <ul className="task-notes">
              {notes.map((note) => (
                <li key={note.id}>
                  <div>
                    {note.bookTitle ? <b>«{note.bookTitle}»</b> : null}
                    <p>{note.body}</p>
                    <small>{formatDateKey(localDateKey(new Date(note.createdAt)))}</small>
                  </div>
                  <button
                    type="button"
                    className="task-notes__delete"
                    aria-label="Жазбаны өшіру"
                    disabled={deletingId === note.id}
                    onClick={() => void handleDelete(note.id)}
                  >
                    <Icon name="trash" size={17} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
