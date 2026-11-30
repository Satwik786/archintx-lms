import { Link } from "react-router-dom";
import { Badge, EmptyState, ErrorBanner, LinkButton, PageHeader, PageLoader, Segments, fmtDate } from "../components/ui";
import { api } from "../lib/api";
import { useFetch } from "../lib/useFetch";

const Stat = ({ label, value }) => (
  <div className="border-l-2 border-brand pl-3"><dt className="text-xs text-muted">{label}</dt><dd className="font-display text-2xl font-bold text-navy">{value}</dd></div>
);

export default function Progress() {
  const p = useFetch(() => api.get("/me/progress"), []);
  const r = useFetch(() => api.get("/me/results"), []);
  if (p.loading) return <PageLoader />;
  if (p.error) return <ErrorBanner error={p.error} onRetry={p.reload} />;
  const d = p.data;

  return (
    <div>
      <PageHeader title="My learning" sub="Every lesson you complete adds a segment." />
      <dl className="mb-8 grid grid-cols-2 gap-5 sm:grid-cols-4">
        <Stat label="Overall progress" value={`${d.overall_percent}%`} />
        <Stat label="Lessons completed" value={d.completed_lessons} />
        <Stat label="Quizzes taken" value={d.quizzes_taken} />
        <Stat label="Average score" value={d.average_score === null ? "–" : `${d.average_score}%`} />
      </dl>

      {d.courses.length === 0 ? (
        <EmptyState title="No courses yet" action={<LinkButton to="/courses">Find a course</LinkButton>}>Enroll in a course to start tracking your progress.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {d.courses.map((c) => (
            <li key={c.course_id} className="rounded-lg border border-line bg-white p-4">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <Link to={`/courses/${c.course_id}`} className="font-display text-lg font-semibold text-navy hover:text-brand">{c.title}</Link>
                <span className="text-sm font-semibold text-brand">{c.percent}%</span>
              </div>
              <Segments total={c.total_lessons} done={c.completed_lessons} label={`${c.title} progress`} />
              <p className="mt-2 text-xs text-muted">{c.completed_lessons} of {c.total_lessons} lessons completed</p>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-3 mt-10 text-xl font-semibold text-navy">Quiz history</h2>
      {r.loading ? <PageLoader /> : r.error ? <ErrorBanner error={r.error} onRetry={r.reload} /> : r.data.length === 0 ? (
        <p className="rounded-md border border-line bg-white p-4 text-sm text-muted">You haven't taken any quizzes yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs text-muted"><tr><th className="px-4 py-2 font-medium">Quiz</th><th className="px-4 py-2 font-medium">Course</th><th className="px-4 py-2 font-medium">Date</th><th className="px-4 py-2 font-medium">Score</th><th className="px-4 py-2" /></tr></thead>
            <tbody className="divide-y divide-line">
              {r.data.map((x) => (
                <tr key={x.submission_id}>
                  <td className="px-4 py-2.5 font-medium text-navy">{x.assessment_title}</td><td className="px-4 py-2.5 text-muted">{x.course_title}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-muted">{fmtDate(x.submitted_at)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{x.percentage}% <Badge tone={x.passed ? "ok" : "bad"}>{x.passed ? "Passed" : "Not passed"}</Badge></td>
                  <td className="px-4 py-2.5 text-right"><Link to={`/results/${x.submission_id}`} className="font-semibold text-brand">Review</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
