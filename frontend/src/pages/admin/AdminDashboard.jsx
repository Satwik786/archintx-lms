import { Link } from "react-router-dom";
import { Badge, ErrorBanner, PageHeader, PageLoader, Segments, fmtDate } from "../../components/ui";
import { api } from "../../lib/api";
import { useFetch } from "../../lib/useFetch";

const Stat = ({ label, value }) => (
  <div className="border-l-2 border-brand pl-3"><dt className="text-xs text-muted">{label}</dt><dd className="font-display text-3xl font-bold text-navy">{value}</dd></div>
);

export default function AdminDashboard() {
  const { data: a, loading, error, reload } = useFetch(() => api.get("/admin/analytics"), []);
  if (loading) return <PageLoader />;
  if (error) return <ErrorBanner error={error} onRetry={reload} />;
  const pct = (v) => (v === null ? "–" : `${v}%`);

  return (
    <div>
      <PageHeader title="Course & user management" sub="A snapshot of learning activity across the platform." />
      <dl className="mb-10 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
        <Stat label="Active learners" value={a.active_learners.toLocaleString()} />
        <Stat label="Published courses" value={a.published_courses} />
        <Stat label="Draft courses" value={a.draft_courses} />
        <Stat label="Enrollments" value={a.total_enrollments} />
        <Stat label="Lessons completed" value={a.lessons_completed} />
        <Stat label="Quizzes submitted" value={a.quizzes_submitted} />
        <Stat label="Average quiz score" value={pct(a.average_score)} />
        <Stat label="Quiz pass rate" value={pct(a.pass_rate)} />
      </dl>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="rc">
          <div className="mb-3 flex items-center justify-between"><h2 id="rc" className="text-lg font-semibold text-navy">Recent courses</h2><Link to="/admin/courses" className="text-sm font-semibold text-brand">Manage all</Link></div>
          <ul className="divide-y divide-line rounded-lg border border-line bg-white">
            {a.recent_courses.length === 0 && <li className="p-4 text-sm text-muted">No courses yet.</li>}
            {a.recent_courses.map((c) => (
              <li key={c.id}><Link to={`/admin/courses/${c.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft">
                <span className="text-sm font-medium text-navy">{c.title}</span>
                <span className="flex items-center gap-3 text-xs text-muted">{c.module_count} modules <Badge tone={c.status === "published" ? "ok" : "warn"}>{c.status === "published" ? "Published" : "Draft"}</Badge></span>
              </Link></li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="tc">
          <h2 id="tc" className="mb-3 text-lg font-semibold text-navy">Top courses by enrollment</h2>
          <ul className="divide-y divide-line rounded-lg border border-line bg-white">
            {a.top_courses.length === 0 && <li className="p-4 text-sm text-muted">No enrollments yet.</li>}
            {a.top_courses.map((c) => (
              <li key={c.course_id} className="px-4 py-3">
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium text-navy">{c.title}</span><span className="text-muted">{c.enrollments} enrolled · {c.completion_percent}% complete</span></div>
                <Segments total={20} done={Math.round(c.completion_percent / 5)} label={`${c.title} completion`} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="su" className="mt-8">
        <div className="mb-3 flex items-center justify-between"><h2 id="su" className="text-lg font-semibold text-navy">Newest accounts</h2><Link to="/admin/users" className="text-sm font-semibold text-brand">All users</Link></div>
        <ul className="divide-y divide-line rounded-lg border border-line bg-white">
          {a.recent_signups.map((u) => (
            <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"><span><b className="font-medium text-navy">{u.name}</b> <span className="text-muted">{u.email}</span></span><span className="text-xs text-muted">{fmtDate(u.created_at)}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
