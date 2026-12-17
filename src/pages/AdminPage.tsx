import { useCallback, useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { Card, Chip, EmptyState, PageHeader, PageLoader, SectionTitle } from '../components/ui';
import { formatDateKey, localDateKey } from '../lib/date';
import { errorMessage } from '../lib/errors';
import type { AdminOverview } from '../lib/types';
import { useAuth } from '../state/AuthContext';

function day(value: string | null): string {
  if (!value) return 'әлі кірмеген';
  return formatDateKey(localDateKey(new Date(value)));
}

export function AdminPage() {
  const { backend } = useAuth();
  const { showToast } = useToast();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const ok = await backend.isAdmin();
      setAllowed(ok);
      if (!ok) return;
      setData(await backend.getAdminOverview());
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, [backend]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (key: string, action: () => Promise<void>, done: string) => {
    setBusy(key);
    try {
      await action();
      await load();
      showToast(done);
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setBusy(null);
    }
  };

  if (allowed === false) {
    return (
      <Card>
        <EmptyState
          icon="lock"
          title="Бұл бет жабық"
          text="Әкімші бетін тек жүйе иесі ашады."
        />
      </Card>
    );
  }
  if (error) {
    return (
      <Card>
        <EmptyState icon="alert" title="Деректер жүктелмеді" text={error} />
      </Card>
    );
  }
  if (!data) return <PageLoader text="Жүйе деректері жиналып жатыр..." />;

  const stats: [string, number][] = [
    ['Мұғалім', data.totals.teachers],
    ['Сынып', data.totals.classes],
    ['Оқушы', data.totals.students],
    ['Оқылған кітап жазбасы', data.totals.readingEntries],
    ['Соңына дейін белгіленген кітап', data.totals.finishedBooks],
    ['Пікір', data.totals.reviews],
    ['Тапсырма жазбасы', data.totals.notes],
  ];

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="Жүйе иесі"
        title="Әкімші беті"
        subtitle="Бүкіл платформа бір жерде. Мұны сізден басқа ешкім көрмейді."
      />

      <div className="admin-stats">
        {stats.map(([label, value]) => (
          <Card key={label} className="admin-stat">
            <strong>{value}</strong>
            <span>{label}</span>
          </Card>
        ))}
      </div>

      <Card>
        <SectionTitle
          title="Жаңа мұғалімдерді тіркеу"
          subtitle={
            data.signupOpen
              ? 'Қазір ашық. Сілтемені білетін кез келген адам мұғалім болып тіркеле алады.'
              : 'Қазір жабық. Жаңа мұғалім тіркеле алмайды, бұрынғылар кіре береді.'
          }
          action={
            <Button
              variant={data.signupOpen ? 'secondary' : 'primary'}
              loading={busy === 'signup'}
              onClick={() =>
                void run(
                  'signup',
                  () => backend.adminSetSignupOpen(!data.signupOpen),
                  data.signupOpen ? 'Тіркелу жабылды.' : 'Тіркелу ашылды.',
                )
              }
              leftIcon={<Icon name={data.signupOpen ? 'lock' : 'check'} size={18} />}
            >
              {data.signupOpen ? 'Жабу' : 'Ашу'}
            </Button>
          }
        />
      </Card>

      <Card>
        <SectionTitle
          title="Мұғалімдер"
          subtitle="Бұғатталған мұғалім кіре алмайды, бірақ сыныптары сақталады. Өшірілген мұғаліммен бірге сыныптары да өшеді."
          action={<span className="count-chip">{data.teachers.length}</span>}
        />
        {data.teachers.length === 0 ? (
          <EmptyState icon="users" title="Әзірге ешкім тіркелмеген" text="Бірінші мұғалім тіркелгенде осында шығады." />
        ) : (
          <div className="admin-teachers">
            {data.teachers.map((teacher) => (
              <article key={teacher.id} className={`admin-teacher ${teacher.blocked ? 'is-blocked' : ''}`.trim()}>
                <div className="admin-teacher__main">
                  <strong>
                    {teacher.name || 'Аты жазылмаған'}
                    {teacher.blocked ? (
                      <Chip tone="muted" icon="lock">
                        Бұғатталған
                      </Chip>
                    ) : null}
                  </strong>
                  <span>{teacher.email}</span>
                  <small>
                    {teacher.classCount} сынып, {teacher.studentCount} оқушы. Тіркелген күні{' '}
                    {day(teacher.createdAt)}, соңғы кірген күні {day(teacher.lastSignInAt)}.
                  </small>
                </div>
                <div className="admin-teacher__actions">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy === `block-${teacher.id}`}
                    onClick={() =>
                      void run(
                        `block-${teacher.id}`,
                        () => backend.adminSetTeacherBlocked(teacher.id, !teacher.blocked),
                        teacher.blocked ? 'Бұғат алынды.' : 'Мұғалім бұғатталды.',
                      )
                    }
                  >
                    {teacher.blocked ? 'Бұғатын алу' : 'Бұғаттау'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy === `delete-${teacher.id}`}
                    leftIcon={<Icon name="trash" size={16} />}
                    onClick={() => {
                      if (
                        !window.confirm(
                          `${teacher.email} аккаунты, оның ${teacher.classCount} сыныбы мен ${teacher.studentCount} оқушысының барлық деректері өшеді. Мұны кері қайтару мүмкін емес. Өшірейін бе?`,
                        )
                      ) {
                        return;
                      }
                      void run(
                        `delete-${teacher.id}`,
                        () => backend.adminDeleteTeacher(teacher.id),
                        'Мұғалім өшірілді.',
                      );
                    }}
                  >
                    Өшіру
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
