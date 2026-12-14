import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import {
  Card,
  EmptyState,
  PageHeader,
  SectionTitle,
  StatTile,
} from '../components/ui';
import {
  formatDateKey,
  localDateKey,
  monthLabel,
  recentMonthKeys,
  shortDate,
} from '../lib/date';
import { downloadCsv } from '../lib/csv';
import type { TeacherSnapshot } from '../lib/types';
import { useTeacherData } from '../state/TeacherDataContext';

interface ReportRow {
  studentId: string;
  name: string;
  xp: number;
  pages: number;
  minutes: number;
  activeDays: number;
  books: number;
  reviews: number;
  media: number;
  articles: number;
  lastActivity: string;
}

function monthOfIso(iso: string | null | undefined): string {
  if (!iso) return '';
  return localDateKey(new Date(iso)).slice(0, 7);
}

function lastActivityFor(
  snapshot: TeacherSnapshot,
  studentId: string,
): string {
  const keys: string[] = [
    ...snapshot.dailyLogs
      .filter((log) => log.studentId === studentId)
      .map((log) => log.date),
    ...snapshot.readingEntries
      .filter((entry) => entry.studentId === studentId)
      .map((entry) => localDateKey(new Date(entry.createdAt))),
    ...snapshot.reviews
      .filter((review) => review.studentId === studentId)
      .map((review) => localDateKey(new Date(review.createdAt))),
    ...snapshot.media
      .filter((item) => item.studentId === studentId)
      .map((item) => localDateKey(new Date(item.createdAt))),
    ...snapshot.articles
      .filter((article) => article.studentId === studentId)
      .map((article) => localDateKey(new Date(article.createdAt))),
  ].sort();
  const latest = keys[keys.length - 1];
  return latest ? formatDateKey(latest, true) : '—';
}

function sanitizeFilename(value: string): string {
  return value.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-');
}

export function TeacherReportsPage() {
  const { snapshot, selectedClass } = useTeacherData();
  const { showToast } = useToast();
  const activeClass = selectedClass ?? snapshot.classes[0] ?? null;
  const months = useMemo(() => recentMonthKeys(6), []);
  const [month, setMonth] = useState(months[0]);

  const rows = useMemo<ReportRow[]>(() => {
    if (!activeClass) return [];
    const students = snapshot.students
      .filter((student) => student.classId === activeClass.id)
      .sort((a, b) => b.xp - a.xp);
    const classBookIds = new Set(
      snapshot.books.filter((book) => book.classId === activeClass.id).map((book) => book.id),
    );
    return students.map((student) => {
      const logs = snapshot.dailyLogs.filter(
        (log) => log.studentId === student.id && log.date.startsWith(month),
      );
      const approvedAtMatches = (item: { status: string; reviewedAt: string | null; createdAt: string }) =>
        item.status === 'approved' && monthOfIso(item.reviewedAt ?? item.createdAt) === month;
      const books =
        snapshot.readingEntries.filter(
          (entry) => entry.studentId === student.id && approvedAtMatches(entry),
        ).length +
        snapshot.progress.filter(
          (item) =>
            item.studentId === student.id &&
            classBookIds.has(item.bookId) &&
            monthOfIso(item.completedAt) === month,
        ).length;
      return {
        studentId: student.id,
        name: student.fullName,
        xp: student.xp,
        pages: logs.reduce((sum, log) => sum + log.pages, 0),
        minutes: logs.reduce((sum, log) => sum + log.minutes, 0),
        activeDays: new Set(logs.filter((log) => log.pages > 0 || log.minutes > 0).map((log) => log.date)).size,
        books,
        reviews: snapshot.reviews.filter(
          (review) => review.studentId === student.id && approvedAtMatches(review),
        ).length,
        media: snapshot.media.filter(
          (item) => item.studentId === student.id && approvedAtMatches(item),
        ).length,
        articles: snapshot.articles.filter(
          (article) => article.studentId === student.id && approvedAtMatches(article),
        ).length,
        lastActivity: lastActivityFor(snapshot, student.id),
      };
    });
  }, [activeClass, month, snapshot]);

  const totalPages = rows.reduce((sum, row) => sum + row.pages, 0);
  const totalMinutes = rows.reduce((sum, row) => sum + row.minutes, 0);
  const activeReaders = rows.filter((row) => row.activeDays > 0).length;
  const totalBooks = rows.reduce((sum, row) => sum + row.books, 0);

  const handleDownload = () => {
    if (!activeClass) return;
    const csvRows: (string | number)[][] = [
      ['Айлық есеп', monthLabel(month)],
      ['Сынып', activeClass.name],
      ['Мұғалім', snapshot.teacher.name],
      [],
      [
        'Оқушы',
        'Ұпай (жалпы)',
        'Оқылған бет',
        'Оқу минуты',
        'Белсенді күн',
        'Бекітілген кітап',
        'Пікір',
        'Сурет',
        'Ұлан мақаласы',
        'Соңғы белсенділік',
      ],
      ...rows.map((row) => [
        row.name,
        row.xp,
        row.pages,
        row.minutes,
        row.activeDays,
        row.books,
        row.reviews,
        row.media,
        row.articles,
        row.lastActivity,
      ]),
      [],
      ['Барлығы', '', totalPages, totalMinutes, activeReaders, totalBooks],
    ];
    const filename = `aylyk-esep-${sanitizeFilename(activeClass.name)}-${month}.csv`;
    downloadCsv(filename, csvRows);
    showToast('Айлық есеп CSV файлы жүктелді.');
  };

  if (!activeClass) {
    return (
      <div>
        <PageHeader
          eyebrow="Есептер"
          title="Айлық есеп"
          subtitle="Сыныптың бір айдағы оқу белсенділігін жинақтап, жүктеп алыңыз."
        />
        <Card>
          <EmptyState
            icon="chart"
            title="Есеп дайындау үшін сынып керек"
            text="Алдымен «Шолу» бөлімінде сынып құрып, оқушыларды қосыңыз."
            action={
              <Link to="/teacher" className="btn btn--primary btn--md">
                Шолуға өту
              </Link>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="teacher-reports-page">
      <PageHeader
        eyebrow="Есептер"
        title="Айлық есеп"
        subtitle={`${activeClass.name} · ай ішіндегі оқу уақыты, беттер, бекітілген жазбалар және әр оқушының белсенділігі.`}
        actions={
          <Button onClick={handleDownload} leftIcon={<Icon name="download" size={18} />}>
            CSV жүктеп алу
          </Button>
        }
      />

      <Card className="report-controls">
        <label className="field">
          <span className="field__label">Есеп айы</span>
          <select
            className="input"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          >
            {months.map((item) => (
              <option key={item} value={item}>
                {monthLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <p>
          <Icon name="info" size={18} />
          Есеп таңдалған айдағы оқу белсенділігін қамтиды. Ұпай бағаны — оқушының жалпы
          жинаған ұпайы.
        </p>
      </Card>

      <div className="teacher-stats">
        <StatTile icon="bookOpen" label="Оқылған бет" value={totalPages} tone="blue" />
        <StatTile icon="clock" label="Оқу минуты" value={totalMinutes} tone="amber" />
        <StatTile
          icon="users"
          label="Белсенді оқушы"
          value={`${activeReaders} / ${rows.length}`}
          tone="green"
        />
        <StatTile icon="book" label="Бекітілген кітап" value={totalBooks} tone="lavender" />
      </div>

      <Card className="report-table-card">
        <SectionTitle
          title="Оқушылар бойынша көрсеткіш"
          subtitle={monthLabel(month)}
          action={<span className="count-chip">{rows.length} оқушы</span>}
        />
        {rows.length === 0 ? (
          <EmptyState
            icon="users"
            title="Сыныпта оқушы жоқ"
            text="Есеп пайда болуы үшін «Оқушылар» бөлімінде оқушыларды тіркеңіз."
            action={
              <Link to="/teacher/students" className="btn btn--primary btn--md">
                Оқушыларды қосу
              </Link>
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Оқушы</th>
                  <th>Ұпай</th>
                  <th>Бет</th>
                  <th>Минут</th>
                  <th>Белсенді күн</th>
                  <th>Кітап</th>
                  <th>Пікір</th>
                  <th>Сурет</th>
                  <th>Мақала</th>
                  <th>Соңғы белсенділік</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.studentId}>
                    <th scope="row">{row.name}</th>
                    <td>{row.xp}</td>
                    <td>{row.pages}</td>
                    <td>{row.minutes}</td>
                    <td>{row.activeDays}</td>
                    <td>{row.books}</td>
                    <td>{row.reviews}</td>
                    <td>{row.media}</td>
                    <td>{row.articles}</td>
                    <td>{row.lastActivity}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Барлығы</th>
                  <td>—</td>
                  <td>{totalPages}</td>
                  <td>{totalMinutes}</td>
                  <td>{activeReaders}</td>
                  <td>{totalBooks}</td>
                  <td>{rows.reduce((sum, row) => sum + row.reviews, 0)}</td>
                  <td>{rows.reduce((sum, row) => sum + row.media, 0)}</td>
                  <td>{rows.reduce((sum, row) => sum + row.articles, 0)}</td>
                  <td>—</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      <p className="teacher-note">
        <Icon name="download" size={18} />
        CSV файлы Excel пен Google Sheets-те ашылады (қазақша әріптерді дұрыс көрсету үшін
        UTF-8 BOM қосылған). Есеп құрылған күні: {shortDate(new Date().toISOString())}.
      </p>
    </div>
  );
}
