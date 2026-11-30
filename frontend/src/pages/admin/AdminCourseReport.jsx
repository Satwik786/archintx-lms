import { Link, useParams } from "react-router-dom";
import { EmptyState, ErrorBanner, LinkButton, PageLoader, Segments } from "../../components/ui";
import { api } from "../../lib/api";
import { useFetch } from "../../lib/useFetch";

const Stat = ({ label, value }) => (
  <div className="border-l-2 border-brand pl-3"><dt className="text-xs text-muted">{label}</dt><dd className="font-display text-2xl font-bold text-navy">{value}</dd></div>
);
const pct = (v) => (v === null || v === undefined ? "–" : `${v}%`);

export default function AdminCourseReport() {
  const { id } = useParams();
  const { data: r, loading, error, reload } = useFetch(() => api.get(`/admin/courses/${id}/report`), [id]);
  if (loading) return <PageLoader />;
  if (error) return <div className="space-y-4"><ErrorBanner error={error} onRetry={error.status === 404 ? undefined : reload} /><LinkButton variant="secondary" to="/admin/courses">Back to courses</LinkButton></div>;

  return (
    <div>
      <Link to={`/admin/courses/${r.course_id}`} className="text-sm font-medium text-brand">← Edit course</Link>
      <h1 className="mb-1 mt-3 text-2xl font-bold text-navy sm:text-3xl">{r.title}</h1>
      <p className="mb-6 text-sm text-muted">Learning report</p>
      <dl className="mb-10 grid grid-cols-2 gap-5 sm:grid-cols-4">
        <Stat label="Enrolled learners" value={r.enrollments} /><Stat label="Lessons" value={r.total_lessons} />
        <Stat label="Average progress" value={`${r.average_progress}%`} /><Stat label="Finished the course" value={`${r.completion_rate}%`} />
      </dl>

      {r.enrollments === 0 ? <EmptyState title="No learners yet">Numbers will appear here once students enroll.</EmptyState> : (
        <>
          <section className="mb-10" aria-labelledby="lc">
            <h2 id="lc" className="mb-1 text-lg font-semibold text-navy">Lesson completion</h2>
            <p className="mb-3 text-sm text-muted">Share of enrolled learners who completed each lesson. Low numbers show where learners drop off.</p>
            <ul className="divide-y divide-line rounded-lg border border-line bg-white">
              {r.lessons.map((l) => (
                <li key={l.lesson_id} className="px-4 py-3">
                  <div className="mb-1.5 flex justify-between gap-3 text-sm"><span><b className="font-medium text-navy">{l.title}</b> <span className="text-xs text-muted">{l.module_title}</span></span><span className="shrink-0 text-muted">{l.completed_count}/{r.enrollments} · {l.percent}%</span></div>
                  <Segments total={20} done={Math.round(l.percent / 5)} label={`${l.title} completion`} />
                </li>
              ))}
            </ul>
          </section>

          <section className="mb-10" aria-labelledby="qr">
            <h2 id="qr" className="mb-3 text-lg font-semibold text-navy">Quizzes</h2>
            {r.quizzes.length === 0 ? <p className="rounded-md border border-line bg-white p-4 text-sm text-muted">This course has no quizzes.</p> : r.quizzes.map((q) => (
              <div key={q.assessment_id} className="mb-4 rounded-lg border border-line bg-white p-4">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-semibold text-navy">{q.title}</h3>
                  <span className="text-sm text-muted">{q.attempts} attempt{q.attempts === 1 ? "" : "s"} · average {pct(q.average_percentage)} · pass rate {pct(q.pass_rate)}</span></div>
                {q.attempts === 0 ? <p className="text-sm text-muted">No attempts yet.</p> : (
                  <div className="overflow-x-auto"><table className="w-full text-left text-sm">
                    <thead className="text-xs text-muted"><tr><th className="py-1 pr-3 font-medium">Question (hardest first)</th><th className="py-1 pr-3 font-medium">Answered</th><th className="py-1 font-medium">Correct</th></tr></thead>
                    <tbody className="divide-y divide-line">{q.questions.map((x) => <tr key={x.question_id}><td className="py-2 pr-3">{x.question_text}</td><td className="py-2 pr-3 text-muted">{x.attempts}</td><td className="py-2 font-semibold">{pct(x.correct_percent)}</td></tr>)}</tbody>
                  </table></div>
                )}
              </div>
            ))}
          </section>

          <section aria-labelledby="lr">
            <h2 id="lr" className="mb-3 text-lg font-semibold text-navy">Learners</h2>
            <div className="overflow-x-auto rounded-lg border border-line bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs text-muted"><tr><th className="px-4 py-2 font-medium">Learner</th><th className="px-4 py-2 font-medium">Progress</th><th className="px-4 py-2 font-medium">Quiz average</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {r.learners.map((u) => (
                    <tr key={u.user_id}>
                      <td className="px-4 py-3"><Link to={`/admin/users/${u.user_id}`} className="font-medium text-navy hover:text-brand">{u.name}</Link><p className="text-xs text-muted">{u.email}</p></td>
                      <td className="min-w-40 px-4 py-3"><Segments total={r.total_lessons} done={u.completed_lessons} label={`${u.name} progress`} /><p className="mt-1 text-xs text-muted">{u.completed_lessons}/{r.total_lessons} lessons · {u.percent}%</p></td>
                      <td className="px-4 py-3">{pct(u.best_quiz_average)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
