import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import {
  Card,
  Chip,
  EmptyState,
  PageHeader,
  SectionTitle,
} from '../components/ui';
import { formatDateKey, localDateKey } from '../lib/date';
import { errorMessage } from '../lib/errors';
import { getRank } from '../lib/progress';
import { NOTE_TASKS, noteTaskLabel } from '../lib/tasks';
import { useAuth } from '../state/AuthContext';
import { useTeacherData } from '../state/TeacherDataContext';

export function TeacherStudentsPage() {
  const { backend } = useAuth();
  const { snapshot, refresh, selectedClass } = useTeacherData();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const activeClass = selectedClass ?? snapshot.classes[0] ?? null;
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showPins, setShowPins] = useState(false);

  const handleResetPin = async (studentId: string, studentName: string) => {
    if (
      !window.confirm(
        `${studentName} үшін жаңа код жасайын ба? Ескі код бірден жарамсыз болады, бала қайта кіруі керек.`,
      )
    ) {
      return;
    }
    setBusyId(studentId);
    try {
      const pin = await backend.resetStudentPin(studentId);
      await refresh();
      setShowPins(true);
      showToast(`${studentName} үшін жаңа код ${pin}`);
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const printPins = () => {
    if (!activeClass) return;
    const esc = (value: string) =>
      value.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] as string);
    const cards = students
      .map(
        (student) => `<div class="c"><b>${esc(student.fullName)}</b><span>${esc(activeClass.name)}</span><i>PIN ${esc(snapshot.pins[student.id] ?? '----')}</i></div>`,
      )
      .join('');
    const win = window.open('', '_blank');
    if (!win) {
      showToast('Жаңа терезе ашылмады. Браузерде қалқымалы терезеге рұқсат беріңіз.', 'error');
      return;
    }
    win.document.write(`<!doctype html><html lang="kk"><head><meta charset="utf-8"><title>${esc(activeClass.name)} кодтары</title><style>
      body{font-family:system-ui,sans-serif;margin:16px}
      .g{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
      .c{border:1.5px dashed #888;border-radius:10px;padding:14px;display:grid;gap:4px;break-inside:avoid}
      .c b{font-size:15px}.c span{color:#555;font-size:12px}.c i{font-style:normal;font-size:22px;font-weight:700;letter-spacing:3px}
      p{color:#555;font-size:12px}
    </style></head><body><p>Қиып алып, әр балаға өз кодын беріңіз. Сайтқа кірерде сынып құпиясөзі мен осы PIN керек.</p><div class="g">${cards}</div><script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  };


  const students = activeClass
    ? snapshot.students
        .filter((student) => student.classId === activeClass.id)
        .sort((a, b) => {
          if (a.blocked !== b.blocked) return a.blocked ? 1 : -1;
          return a.fullName.localeCompare(b.fullName, 'kk');
        })
    : [];

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeClass || name.trim().length < 2) return;
    setAdding(true);
    try {
      await backend.addStudent(activeClass.id, name.trim());
      await refresh();
      showToast(`${name.trim()} тізімге қосылды.`);
      setName('');
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (studentId: string, studentName: string) => {
    if (
      !window.confirm(
        `${studentName} тізімнен толық өшіріледі. Оның оқыған кітаптары, жазбалары мен ұпайы да бірге өшеді. Мұны кері қайтару мүмкін емес. Өшіре берейін бе?`,
      )
    ) {
      return;
    }
    setBusyId(studentId);
    try {
      await backend.deleteStudent(studentId);
      await refresh();
      showToast(`${studentName} тізімнен өшірілді.`);
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleBlock = async (studentId: string, studentName: string, blocked: boolean) => {
    if (
      blocked &&
      !window.confirm(
        `${studentName} оқушысының кіруін уақытша бұғаттауға сенімдісің бе? Деректері сақталады.`,
      )
    ) {
      return;
    }
    setBusyId(studentId);
    try {
      await backend.setStudentBlocked(studentId, blocked);
      await refresh();
      showToast(blocked ? `${studentName} уақытша бұғатталды.` : `${studentName} қайта кіре алады.`);
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (!activeClass) {
    return (
      <div>
        <PageHeader
          eyebrow="Оқушылар"
          title="Оқушылар тізімі"
          subtitle="Сыныпқа оқушыларды қосыңыз және кіруін басқарыңыз."
        />
        <Card>
          <EmptyState
            icon="users"
            title="Алдымен сынып құрыңыз"
            text="Оқушы қосу үшін алдымен «Шолу» бөлімінде сынып құру керек."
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
    <div className="teacher-students-page">
      <PageHeader
        eyebrow="Оқушылар"
        title="Оқушылар тізімі"
        subtitle={`${activeClass.name} · тізімде ${students.length} оқушы бар. Тізімде жоқ адам қосымшаға кіре алмайды.`}
      />

      <Card className="student-add-card">
        <SectionTitle
          title="Оқушы қосу"
          subtitle="Аты-жөнін толық жазыңыз. Оқушы кірерде өз атын осы тізімнен табады."
        />
        <form className="student-add-form" onSubmit={handleAdd}>
          <div className="input-wrap">
            <Icon name="user" size={20} />
            <input
              className="input input--with-icon"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Мысалы: Айша Нұрланқызы"
              maxLength={80}
              autoComplete="off"
              aria-label="Жаңа оқушының аты-жөні"
            />
          </div>
          <Button
            type="submit"
            loading={adding}
            disabled={name.trim().length < 2}
            leftIcon={<Icon name="plus" size={18} />}
          >
            Қосу
          </Button>
        </form>
      </Card>

      <Card className="teacher-students-card">
        <SectionTitle
          title="Тіркелген оқушылар"
          subtitle="Бұғатталған баланың деректері сақталады. Өшірілген баланың бәрі өшеді."
          action={
            <span className="students-pin-actions">
              <Button size="sm" variant="ghost" onClick={() => setShowPins((v) => !v)} leftIcon={<Icon name={showPins ? 'eyeOff' : 'eye'} size={16} />}>
                {showPins ? 'Кодтарды жасыру' : 'Кодтарды көрсету'}
              </Button>
              <Button size="sm" variant="secondary" disabled={students.length === 0} onClick={printPins} leftIcon={<Icon name="download" size={16} />}>
                Кодтарды басып шығару
              </Button>
            </span>
          }
        />
        {students.length === 0 ? (
          <EmptyState
            icon="users"
            title="Әзірге оқушы қосылмаған"
            text="Жоғарыдағы өріске оқушының аты-жөнін жазып, «Қосу» батырмасын басыңыз. Оқушылар тізімде ғана көрінеді."
          />
        ) : (
          <div className="teacher-student-table">
            {students.map((student) => {
              const rank = getRank(student.xp);
              const isBusy = busyId === student.id;
              return (
                <article
                  key={student.id}
                  className={`teacher-student-table__row ${student.blocked ? 'is-blocked' : ''}`.trim()}
                >
                  <Avatar avatar={student.avatar} size={48} />
                  <div className="teacher-student-table__name">
                    <strong>
                      {student.fullName}
                      {student.blocked ? (
                        <Chip tone="muted" icon="lock">
                          Бұғатталған
                        </Chip>
                      ) : null}
                    </strong>
                    <small>
                      {rank.current.title}, {student.xp} ұпай. Соңғы кірген күні{' '}
                      {student.lastLoginAt
                        ? formatDateKey(localDateKey(new Date(student.lastLoginAt)))
                        : 'әлі кірмеген'}
                      .
                    </small>
                    <small className="student-pin">
                      PIN{' '}
                      <code>{showPins ? (snapshot.pins[student.id] ?? 'жоқ') : '••••'}</code>
                      <button
                        type="button"
                        className="text-link"
                        disabled={isBusy}
                        onClick={() => void handleResetPin(student.id, student.fullName)}
                      >
                        Жаңа код
                      </button>
                    </small>
                  </div>
                  <Button
                    variant={student.blocked ? 'secondary' : 'ghost'}
                    size="sm"
                    loading={isBusy}
                    onClick={() => void handleBlock(student.id, student.fullName, !student.blocked)}
                    leftIcon={<Icon name={student.blocked ? 'check' : 'lock'} size={17} />}
                  >
                    {student.blocked ? 'Бұғаттан шығару' : 'Уақытша бұғаттау'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => void handleDelete(student.id, student.fullName)}
                    leftIcon={<Icon name="trash" size={17} />}
                  >
                    Өшіру
                  </Button>
                  {(() => {
                    const notes = snapshot.notes.filter((note) => note.studentId === student.id);
                    if (notes.length === 0) return null;
                    return (
                      <details className="teacher-student-notes">
                        <summary>
                          Тапсырма жазбалары: {notes.length}.{' '}
                          {NOTE_TASKS.map((task) => {
                            const count = notes.filter((note) => note.kind === task.kind).length;
                            return count ? `${task.short} ${count}/${task.target}` : null;
                          })
                            .filter(Boolean)
                            .join(', ')}
                        </summary>
                        <ul>
                          {[...notes].reverse().map((note) => (
                            <li key={note.id}>
                              <b>{noteTaskLabel(note.kind)}</b>
                              {note.bookTitle ? <i> «{note.bookTitle}»</i> : null}
                              <p>{note.body}</p>
                            </li>
                          ))}
                        </ul>
                      </details>
                    );
                  })()}
                </article>
              );
            })}
          </div>
        )}
      </Card>

      <p className="teacher-note">
        <Icon name="shield" size={18} />
        Бала кірерде сынып құпиясөзі мен өзінің 4 санды PIN-кодын жазады. Сондықтан сыныптасының атынан кіре алмайды. Код қатарынан 5 рет қате терілсе, сол баланың кіруі 15 минутқа тоқтайды. Кодты ұмытса, «Жаңа код» батырмасын басыңыз.
      </p>
    </div>
  );
}
