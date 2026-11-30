import { Link, useParams } from "react-router-dom";
import { Badge, EmptyState, ErrorBanner, LinkButton, PageLoader, Segments, fmtDate } from "../../components/ui";
import { api } from "../../lib/api";
import { useFetch } from "../../lib/useFetch";

const Stat = ({ label, value }) => (
  <div className="border-l-2 border-brand pl-3"><dt className="text-xs text-muted">{label}</dt><dd className="font-display text-2xl font-bold text-navy">{value}</dd></div>
);

export default function AdminStudent() {
  const { id } = useParams();
  const { data: a, loading, error, reload } = useFetch(() => api.get(`/admin/users/${id}/activity`), [id]);
  if (loading) return <PageLoader />;
  if (error) return <div className="space-y-4"><ErrorBanner error={error} onRetry={error.status === 404 ? undefined : reload} /><LinkButton variant="secondary" to="/admin/users">Back to users</LinkButton></div>;

  return (
    <div>
      <Link to="/admin/users" className="text-sm font-medium text-brand">← All users</Link>
      <div className="mb-6 mt-3">
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold text-navy sm:text-3xl">{a.user.name}</h1><Badge tone={a.user.is_active ? "ok" : "bad"}>{a.user.is_active ? "Active" : "Deactivated"}</Badge><Badge>{a.user.role}</Badge></div>
        <p className="mt-1 text-sm text-muted">{a.user.email} · joined {fmtDate(a.user.created_at)}</p>
      </div>
      <dl className="mb-8 grid grid-cols-2 gap-5 sm:grid-cols-4">
        <Stat label="Enrolled courses" value={a.enrolled_courses} /><Stat label="Lessons completed" value={a.lessons_completed} />
        <Stat label="Quizzes taken" value={a.quizzes_taken} /><Stat label="Average score" value={a.average_score === null ? "–" : `${a.average_score}%`} />
      </dl>

      <h2 className="mb-3 text-lg font-semibold text-navy">Courses</h2>
      {a.courses.length === 0 ? <EmptyState title="Not enrolled in any course">This learner hasn't enrolled yet. You can enroll them from the Enrollments page.</EmptyState> : (
        <ul className="space-y-3">
          {a.courses.map((c) => (
            <li key={c.course_id} className="rounded-lg border border-line bg-white p-4">
              <div className="mb-2 flex items-baseline justify-between gap-3"><Link to={`/admin/courses/${c.course_id}`} className="font-display text-lg font-semibold text-navy hover:text-brand">{c.title}</Link><span className="text-sm font-semibold text-brand">{c.percent}%</span></div>
              <Segments total={c.total_lessons} done={c.completed_lessons} label={`${c.title} progress`} />
              <p className="mt-2 text-xs text-muted">{c.completed_lessons} of {c.total_lessons} lessons · enrolled {fmtDate(c.enrolled_at)}</p>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-3 mt-10 text-lg font-semibold text-navy">Quiz results</h2>
      {a.results.length === 0 ? <p className="rounded-md border border-line bg-white p-4 text-sm text-muted">No quizzes attempted yet.</p> : (
        <div className="overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs text-muted"><tr><th className="px-4 py-2 font-medium">Quiz</th><th className="px-4 py-2 font-medium">Course</th><th className="px-4 py-2 font-medium">Date</th><th className="px-4 py-2 font-medium">Score</th></tr></thead>
            <tbody className="divide-y divide-line">
              {a.results.map((r) => (
                <tr key={r.submission_id}><td className="px-4 py-2.5 font-medium text-navy">{r.assessment_title}</td><td className="px-4 py-2.5 text-muted">{r.course_title}</td><td className="whitespace-nowrap px-4 py-2.5 text-muted">{fmtDate(r.submitted_at)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{r.percentage}% <Badge tone={r.passed ? "ok" : "bad"}>{r.passed ? "Passed" : "Not passed"}</Badge></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
