import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { KnowledgeTree } from '../components/KnowledgeTree';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import {
  Card,
  EmptyState,
  PageHeader,
  SectionTitle,
  StatTile,
} from '../components/ui';
import {
  daysBetween,
  formatDateKey,
  localDateKey,
  startOfWeekKey,
} from '../lib/date';
import { errorMessage } from '../lib/errors';
import { isActiveRecently } from '../lib/progress';
import { useAuth } from '../state/AuthContext';
import { useTeacherData } from '../state/TeacherDataContext';

function activityOf(
  snapshot: ReturnType<typeof useTeacherData>['snapshot'],
  studentId: string,
): { dateKeys: string[]; isoDates: string[] } {
  const dateKeys = snapshot.dailyLogs
    .filter((log) => log.studentId === studentId)
    .map((log) => log.date);
  const isoDates = [
    ...snapshot.readingEntries
      .filter((entry) => entry.studentId === studentId)
      .map((entry) => entry.createdAt),
    ...snapshot.reviews
      .filter((review) => review.studentId === studentId)
      .map((review) => review.createdAt),
    ...snapshot.media
      .filter((item) => item.studentId === studentId)
      .map((item) => item.createdAt),
    ...snapshot.articles
      .filter((article) => article.studentId === studentId)
      .map((article) => article.createdAt),
    ...snapshot.weeklyResponses
      .filter((response) => response.studentId === studentId)
      .map((response) => response.createdAt),
  ];
  return { dateKeys, isoDates };
}

function lastActivityKey(
  snapshot: ReturnType<typeof useTeacherData>['snapshot'],
  studentId: string,
): string | null {
  const { dateKeys, isoDates } = activityOf(snapshot, studentId);
  const keys = [
    ...dateKeys,
    ...isoDates.map((iso) => localDateKey(new Date(iso))),
  ].sort();
  return keys[keys.length - 1] ?? null;
}

function friendlyActivity(key: string | null, today: string): string {
  if (!key) return 'Белсенділік жоқ';
  const diff = daysBetween(key, today);
  if (diff <= 0) return 'Бүгін';
  if (diff === 1) return 'Кеше';
  return formatDateKey(key);
}

export function TeacherDashboardPage() {
  const { backend } = useAuth();
  const {
    snapshot,
    refresh,
    selectedClass,
    setSelectedClassId,
  } = useTeacherData();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const today = localDateKey();
  const weekStart = startOfWeekKey();
  const activeClass = selectedClass ?? snapshot.classes[0] ?? null;

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newGoal, setNewGoal] = useState(20);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [codeOpen, setCodeOpen] = useState(false);
  const [codeValue, setCodeValue] = useState('');
  const [codeConfirm, setCodeConfirm] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeSaving, setCodeSaving] = useState(false);

  const [goalValue, setGoalValue] = useState(activeClass?.goalBooks ?? 20);
  const [goalSaving, setGoalSaving] = useState(false);
  const currentTask = snapshot.weeklyTasks.find(
    (task) => task.classId === activeClass?.id && task.weekStart === weekStart,
  );
  const [taskPrompt, setTaskPrompt] = useState(currentTask?.prompt ?? '');
  const [taskSaving, setTaskSaving] = useState(false);

  useEffect(() => {
    setGoalValue(activeClass?.goalBooks ?? 20);
  }, [activeClass?.id, activeClass?.goalBooks]);

  useEffect(() => {
    const task = snapshot.weeklyTasks.find(
      (item) => item.classId === activeClass?.id && item.weekStart === weekStart,
    );
    setTaskPrompt(task?.prompt ?? '');
  }, [activeClass?.id, snapshot.weeklyTasks, weekStart]);

  const dashboard = useMemo(() => {
    if (!activeClass) {
      return {
        students: [],
        active: [],
        inactive: [],
        pendingReviews: [],
        pendingMedia: [],
        pendingEntries: [],
        pendingArticles: [],
        pendingTotal: 0,
        approvedBooks: 0,
      };
    }
    const students = snapshot.students.filter((student) => student.classId === activeClass.id);
    const active: typeof students = [];
    const inactive: typeof students = [];
    for (const student of students) {
      const { dateKeys, isoDates } = activityOf(snapshot, student.id);
      if (isActiveRecently(dateKeys, isoDates, today)) active.push(student);
      else inactive.push(student);
    }
    const pendingReviews = snapshot.reviews.filter(
      (review) => review.classId === activeClass.id && review.status === 'pending',
    );
    const pendingMedia = snapshot.media.filter(
      (item) => item.classId === activeClass.id && item.status === 'pending',
    );
    const pendingEntries = snapshot.readingEntries.filter(
      (entry) => entry.classId === activeClass.id && entry.status === 'pending',
    );
    const pendingArticles = snapshot.articles.filter(
      (article) => article.classId === activeClass.id && article.status === 'pending',
    );
    const approvedEntries = snapshot.readingEntries.filter(
      (entry) => entry.classId === activeClass.id && entry.status === 'approved',
    ).length;
    const completedBooks = snapshot.progress.filter(
      (item) =>
        item.completedAt !== null &&
        snapshot.books.some(
          (book) => book.id === item.bookId && book.classId === activeClass.id,
        ),
    ).length;
    return {
      students,
      active,
      inactive,
      pendingReviews,
      pendingMedia,
      pendingEntries,
      pendingArticles,
      pendingTotal:
        pendingReviews.length +
        pendingMedia.length +
        pendingEntries.length +
        pendingArticles.length,
      approvedBooks: approvedEntries + completedBooks,
    };
  }, [activeClass, snapshot, today]);

  const pendingReviews = dashboard.pendingReviews;
  const pendingMedia = dashboard.pendingMedia;
  const pendingEntries = dashboard.pendingEntries;
  const pendingArticles = dashboard.pendingArticles;

  const handleCreateClass = async (event: FormEvent) => {
    event.preventDefault();
    setCreateError(null);
    if (newName.trim().length < 1) {
      setCreateError('Сынып атауын жазыңыз.');
      return;
    }
    if (newCode.trim().length < 4) {
      setCreateError('Сынып құпиясөзі кемінде 4 таңба болуы керек.');
      return;
    }
    if (!Number.isInteger(newGoal) || newGoal < 1 || newGoal > 200) {
      setCreateError('Мақсат 1–200 жапырақ аралығында болуы керек.');
      return;
    }
    setCreating(true);
    try {
      const classId = await backend.createClass(newName.trim(), newCode.trim(), newGoal);
      await refresh();
      setSelectedClassId(classId);
      setCreateOpen(false);
      setNewName('');
      setNewCode('');
      setNewGoal(20);
      showToast('Сынып құрылды! Енді оқушыларды тізімге қосыңыз.');
      navigate('/teacher/students');
    } catch (caught) {
      setCreateError(errorMessage(caught));
    } finally {
      setCreating(false);
    }
  };

  const handleChangeCode = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeClass) return;
    setCodeError(null);
    if (codeValue.trim().length < 4) {
      setCodeError('Жаңа құпиясөз кемінде 4 таңба болуы керек.');
      return;
    }
    if (codeValue.trim() !== codeConfirm.trim()) {
      setCodeError('Жаңа құпиясөздер сәйкес келмейді.');
      return;
    }
    setCodeSaving(true);
    try {
      await backend.setClassCode(activeClass.id, codeValue.trim());
      showToast('Сынып құпиясөзі ауыстырылды.');
      setCodeOpen(false);
      setCodeValue('');
      setCodeConfirm('');
    } catch (caught) {
      setCodeError(errorMessage(caught));
    } finally {
      setCodeSaving(false);
    }
  };

  const handleSaveGoal = async () => {
    if (!activeClass) return;
    if (!Number.isInteger(goalValue) || goalValue < 1 || goalValue > 200) {
      showToast('Мақсат 1–200 жапырақ аралығында болуы керек.', 'error');
      return;
    }
    setGoalSaving(true);
    try {
      await backend.setClassGoal(activeClass.id, goalValue);
      await refresh();
      showToast('Сынып мақсаты жаңартылды.');
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setGoalSaving(false);
    }
  };

  const handleSaveTask = async () => {
    if (!activeClass || taskPrompt.trim().length < 5) return;
    setTaskSaving(true);
    try {
      await backend.setWeeklyTask(activeClass.id, taskPrompt.trim());
      await refresh();
      showToast('Апталық тапсырма жаңартылды.');
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setTaskSaving(false);
    }
  };

  return (
    <div className="teacher-dashboard">
      <PageHeader
        eyebrow="Мұғалім панелі"
        title={activeClass ? activeClass.name : 'Сыныпты бастау'}
        subtitle={
          activeClass
            ? 'Сыныбыңның оқу белсенділігін, тексеруді күтіп тұрған жазбаларды және ортақ мақсатты бақыла.'
            : 'Алғашқы сыныбыңды құрып, оқушыларды тірке және ортақ құпиясөзді орнат.'
        }
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setCreateError(null);
                setCreateOpen(true);
              }}
              leftIcon={<Icon name="plus" size={18} />}
            >
              Жаңа сынып
            </Button>
            {activeClass ? (
              <Link to="/teacher/reports" className="btn btn--primary btn--md">
                <Icon name="chart" size={18} />
                <span>Айлық есеп</span>
              </Link>
            ) : null}
          </>
        }
      />

      {!activeClass ? (
        <Card className="teacher-onboarding">
          <span className="teacher-onboarding__icon">
            <Icon name="graduation" size={40} />
          </span>
          <h2>Алғашқы сыныбыңызды құрыңыз</h2>
          <p>
            Сыныпқа атау беріңіз, оқушыларға ортақ құпиясөз ойлап табыңыз және білім
            ағашының мақсатын белгілеңіз. Құпиясөз шифрланып сақталады — оны ешкім
            көре алмайды.
          </p>
          <div className="teacher-onboarding__steps">
            <span>
              <b>1</b> Сынып құр
            </span>
            <span>
              <b>2</b> Оқушыларды қос
            </span>
            <span>
              <b>3</b> Ортақ құпиясөзді бөліс
            </span>
          </div>
          <Button
            size="lg"
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
            leftIcon={<Icon name="plus" size={20} />}
          >
            Сынып құру
          </Button>
        </Card>
      ) : (
        <>
          <div className="teacher-stats">
            <StatTile icon="users" label="Оқушы" value={dashboard.students.length} tone="blue" />
            <StatTile
              icon="flame"
              label="Соңғы 7 күнде белсенді"
              value={`${dashboard.active.length} / ${dashboard.students.length}`}
              tone="green"
            />
            <StatTile
              icon="shield"
              label="Тексеруді күтіп тұр"
              value={dashboard.pendingTotal}
              tone="amber"
            />
            <StatTile
              icon="bookOpen"
              label="Аяқталған кітап"
              value={dashboard.approvedBooks}
              tone="lavender"
            />
          </div>

          <div className="teacher-two-col">
            <Card className="teacher-activity-card">
              <SectionTitle
                title="Белсенді оқушылар"
                subtitle="Соңғы 7 күнде оқыған немесе жазба жіберген"
              />
              {dashboard.active.length === 0 ? (
                <EmptyState
                  icon="users"
                  title="Әзірге белсенді оқушы жоқ"
                  text="Оқушылар кіріп, оқу күнделігін толтырған соң осында көрінеді."
                />
              ) : (
                <div className="teacher-student-list">
                  {[...dashboard.active]
                    .sort((a, b) => b.xp - a.xp)
                    .map((student) => (
                      <div key={student.id} className="teacher-student-row">
                        <Avatar avatar={student.avatar} size={40} />
                        <div className="teacher-student-row__name">
                          <strong>{student.fullName}</strong>
                          <small>
                            {friendlyActivity(lastActivityKey(snapshot, student.id), today)}
                          </small>
                        </div>
                        <span className="teacher-student-row__xp">
                          <Icon name="star" size={16} filled />
                          {student.xp}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </Card>

            <Card className="teacher-activity-card">
              <SectionTitle
                title="Белсенділігі төмен"
                subtitle="Соңғы 7 күнде белсенділік байқалмады"
              />
              {dashboard.inactive.length === 0 ? (
                <EmptyState
                  icon="checkCircle"
                  title="Барлығы белсенді!"
                  text="Сыныптың барлық оқушысы соңғы аптада белсенді болды."
                />
              ) : (
                <div className="teacher-student-list">
                  {[...dashboard.inactive]
                    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'kk'))
                    .map((student) => (
                      <div key={student.id} className="teacher-student-row teacher-student-row--muted">
                        <Avatar avatar={student.avatar} size={40} />
                        <div className="teacher-student-row__name">
                          <strong>{student.fullName}</strong>
                          <small>{friendlyActivity(lastActivityKey(snapshot, student.id), today)}</small>
                        </div>
                        <span className="teacher-student-row__xp">
                          <Icon name="star" size={16} filled />
                          {student.xp}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </Card>
          </div>

          <Card className="teacher-pending-card">
            <SectionTitle
              title="Тексеруді күтіп тұр"
              subtitle="Оқушы жазбалары мұғалім бекіткен соң ғана жарияланады"
              action={
                dashboard.pendingTotal > 0 ? (
                  <Link to="/teacher/moderation" className="btn btn--primary btn--sm">
                    <Icon name="shield" size={18} />
                    <span>Тексеруге өту</span>
                  </Link>
                ) : null
              }
            />
            <div className="pending-type-grid">
              <Link to="/teacher/moderation?type=reviews" className="pending-type">
                <span className="pending-type__icon pending-type__icon--blue">
                  <Icon name="message" size={22} />
                </span>
                <strong>{pendingReviews.length}</strong>
                <small>Пікір</small>
              </Link>
              <Link to="/teacher/moderation?type=media" className="pending-type">
                <span className="pending-type__icon pending-type__icon--amber">
                  <Icon name="image" size={22} />
                </span>
                <strong>{pendingMedia.length}</strong>
                <small>Сурет</small>
              </Link>
              <Link to="/teacher/moderation?type=entries" className="pending-type">
                <span className="pending-type__icon pending-type__icon--green">
                  <Icon name="book" size={22} />
                </span>
                <strong>{pendingEntries.length}</strong>
                <small>Кітап жазбасы</small>
              </Link>
              <Link to="/teacher/moderation?type=articles" className="pending-type">
                <span className="pending-type__icon pending-type__icon--lavender">
                  <Icon name="feather" size={22} />
                </span>
                <strong>{pendingArticles.length}</strong>
                <small>Ұлан мақаласы</small>
              </Link>
            </div>
            {pendingReviews.length === 0 && pendingMedia.length === 0 ? (
              <p className="teacher-pending-empty">
                <Icon name="checkCircle" size={19} />
                Қазір пікір мен сурет бойынша кезек жоқ. Барлығы дер кезінде тексерілді.
              </p>
            ) : (
              <div className="teacher-pending-preview">
                {pendingReviews.slice(0, 2).map((review) => (
                  <div key={review.id} className="teacher-pending-line">
                    <span className="teacher-pending-line__avatar">
                      <Icon name="message" size={18} />
                    </span>
                    <div>
                      <strong>{review.title}</strong>
                      <small>
                        {dashboard.students.find((student) => student.id === review.studentId)?.fullName ??
                          'Оқушы'}{' '}
                        · {review.bookTitle}
                        {review.typingStats?.suspicious ? ' · күмәнді жылдамдық' : ''}
                      </small>
                    </div>
                  </div>
                ))}
                {pendingMedia.slice(0, 2).map((item) => (
                  <div key={item.id} className="teacher-pending-line">
                    <span className="teacher-pending-line__avatar teacher-pending-line__avatar--amber">
                      <Icon name="image" size={18} />
                    </span>
                    <div>
                      <strong>{item.caption}</strong>
                      <small>
                        {dashboard.students.find((student) => student.id === item.studentId)?.fullName ??
                          'Оқушы'}{' '}
                        · сурет
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="teacher-settings-grid">
            <Card className="teacher-goal-card">
              <SectionTitle
                title="Білім ағашы"
                subtitle="Сыныптың ортақ мақсаты"
                action={
                  <span className="count-chip">
                    {activeClass.leafCount} / {activeClass.goalBooks}
                  </span>
                }
              />
              <KnowledgeTree
                leafCount={activeClass.leafCount}
                goal={activeClass.goalBooks}
                mini
              />
              <div className="goal-edit">
                <label htmlFor="teacher-goal">Мақсат: жапырақ саны</label>
                <div className="goal-edit__row">
                  <input
                    id="teacher-goal"
                    className="input"
                    type="number"
                    min={1}
                    max={200}
                    value={goalValue}
                    onChange={(event) => setGoalValue(Number(event.target.value) || 0)}
                  />
                  <Button
                    variant="secondary"
                    loading={goalSaving}
                    onClick={() => void handleSaveGoal()}
                  >
                    Сақтау
                  </Button>
                </div>
              </div>
              <p className="form-footnote">
                <Icon name="info" size={17} />
                Әр бекітілген кітап ағашқа бір жапырақ қосады.
              </p>
            </Card>

            <Card className="teacher-weekly-card">
              <SectionTitle
                title="Апталық шағын тапсырма"
                subtitle={`${formatDateKey(weekStart)} аптасына арналған`}
              />
              <textarea
                className="input teacher-task-input"
                rows={4}
                value={taskPrompt}
                onChange={(event) => setTaskPrompt(event.target.value)}
                placeholder="Мысалы: Кітаптағы жаңа 3 сөзді жаз..."
                maxLength={300}
              />
              <div className="teacher-task-actions">
                <small>
                  {currentTask
                    ? 'Оқушыларға осы тапсырма көрсетіледі.'
                    : 'Әзірге тапсырма орнатылмаған. Оқушыларға кезекті тақырып автоматты түрде көрсетіледі.'}
                </small>
                <Button
                  loading={taskSaving}
                  disabled={taskPrompt.trim().length < 5}
                  onClick={() => void handleSaveTask()}
                >
                  Сақтау
                </Button>
              </div>
            </Card>

            <Card className="teacher-code-card">
              <SectionTitle
                title="Сынып құпиясөзі"
                subtitle="Оқушылар осы құпиясөзбен кіреді"
              />
              <div className="teacher-code-card__body">
                <span className="teacher-code-card__icon">
                  <Icon name="key" size={30} />
                </span>
                <p>
                  Құпиясөз шифрланып сақталады, сондықтан оны көру мүмкін емес. Егер
                  ұмытып қалсаңыз, жаңасын қоюға болады — ескі құпиясөз жарамсыз
                  болады.
                </p>
              </div>
              <Button
                variant="secondary"
                onClick={() => {
                  setCodeError(null);
                  setCodeValue('');
                  setCodeConfirm('');
                  setCodeOpen(true);
                }}
                leftIcon={<Icon name="key" size={18} />}
              >
                Құпиясөзді ауыстыру
              </Button>
            </Card>
          </div>
        </>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Жаңа сынып құру"
        size="sm"
      >
        <form className="form-stack" onSubmit={handleCreateClass}>
          <div className="field">
            <label className="field__label" htmlFor="new-class-name">
              Сынып атауы
            </label>
            <input
              id="new-class-name"
              className="input"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Мысалы: 5 «А» сыныбы"
              maxLength={80}
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="new-class-code">
              Сыныптың ортақ құпиясөзі
            </label>
            <input
              id="new-class-code"
              className="input"
              value={newCode}
              onChange={(event) => setNewCode(event.target.value)}
              placeholder="Кемінде 4 таңба"
              autoComplete="off"
            />
            <p className="field__hint">
              Оқушылар бұл құпиясөзді сынып жетекшісінен біледі. Құпиясөз шифрланып
              сақталады.
            </p>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="new-class-goal">
              Білім ағашының мақсаты
            </label>
            <input
              id="new-class-goal"
              className="input"
              type="number"
              min={1}
              max={200}
              value={newGoal}
              onChange={(event) => setNewGoal(Number(event.target.value) || 0)}
            />
            <p className="field__hint">Сынып бірге жинайтын жапырақ саны (1–200).</p>
          </div>
          {createError ? (
            <div className="form-error" role="alert">
              <Icon name="alert" size={20} />
              <span>{createError}</span>
            </div>
          ) : null}
          <div className="modal-actions">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Бас тарту
            </Button>
            <Button type="submit" loading={creating} leftIcon={<Icon name="plus" size={18} />}>
              Сынып құру
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={codeOpen}
        onClose={() => setCodeOpen(false)}
        title="Сынып құпиясөзін ауыстыру"
        size="sm"
      >
        <form className="form-stack" onSubmit={handleChangeCode}>
          <p className="field__hint">
            Жаңа құпиясөзді оқушыларға жеткізіңіз. Ескі құпиясөзбен кіру мүмкін болмайды.
          </p>
          <div className="field">
            <label className="field__label" htmlFor="class-code-new">
              Жаңа құпиясөз
            </label>
            <input
              id="class-code-new"
              className="input"
              value={codeValue}
              onChange={(event) => setCodeValue(event.target.value)}
              placeholder="Кемінде 4 таңба"
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="class-code-confirm">
              Жаңа құпиясөзді қайталаңыз
            </label>
            <input
              id="class-code-confirm"
              className="input"
              value={codeConfirm}
              onChange={(event) => setCodeConfirm(event.target.value)}
              placeholder="Құпиясөзді тағы бір рет жазыңыз"
              autoComplete="off"
            />
          </div>
          {codeError ? (
            <div className="form-error" role="alert">
              <Icon name="alert" size={20} />
              <span>{codeError}</span>
            </div>
          ) : null}
          <div className="modal-actions">
            <Button variant="ghost" onClick={() => setCodeOpen(false)}>
              Бас тарту
            </Button>
            <Button type="submit" loading={codeSaving} leftIcon={<Icon name="key" size={18} />}>
              Ауыстыру
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
