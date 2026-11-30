import { Link } from "react-router-dom";
import { Badge, EmptyState, ErrorBanner, LinkButton, PageLoader, Segments, fmtDate } from "../components/ui";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useFetch } from "../lib/useFetch";

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => api.get("/me/progress"), []);
  if (loading) return <PageLoader />;
  if (error) return <ErrorBanner error={error} onRetry={reload} />;

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">{greeting()}, {user.name.split(" ")[0]}</h1>
      <p className="mb-8 mt-1 text-sm text-muted">Continue learning and track your progress.</p>

      {data.courses.length === 0 ? (
        <EmptyState title="You haven't enrolled in a course yet" action={<LinkButton to="/courses">Browse courses</LinkButton>}>
          Pick a course and your lessons and progress will show up here.
        </EmptyState>
      ) : (
        <>
          <section aria-labelledby="cont" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <h2 id="cont" className="sr-only">Your courses</h2>
            {data.courses.map((c) => (
              <div key={c.course_id} className="flex flex-col rounded-lg border border-line bg-white p-5">
                <Link to={`/courses/${c.course_id}`} className="font-display text-lg font-semibold text-navy hover:text-brand">{c.title}</Link>
                <p className="mt-1 text-sm text-brand">{c.percent}% completed</p>
                <Segments total={c.total_lessons} done={c.completed_lessons} label={`${c.title} progress`} className="my-3" />
                <p className="text-xs text-muted">{c.completed_lessons} of {c.total_lessons} lessons</p>
                <div className="mt-4">
                  {c.next_lesson_id
                    ? <LinkButton to={`/learn/${c.next_lesson_id}`} className="w-full">{c.completed_lessons ? "Continue" : "Start"} course</LinkButton>
                    : <LinkButton variant="secondary" to={`/courses/${c.course_id}`} className="w-full">Review course</LinkButton>}
                </div>
              </div>
            ))}
          </section>

          <div className="mt-10 grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="up">
              <h2 id="up" className="mb-3 text-lg font-semibold text-navy">Upcoming activities</h2>
              {data.upcoming.length === 0 ? <p className="rounded-md border border-line bg-white p-4 text-sm text-muted">No quizzes waiting. Nice work.</p> : (
                <ul className="divide-y divide-line rounded-lg border border-line bg-white">
                  {data.upcoming.map((u) => (
                    <li key={u.assessment_id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div><p className="text-sm font-medium text-navy">{u.title}</p><p className="text-xs text-muted">{u.course_title}</p></div>
                      <LinkButton variant="secondary" to={`/quiz/${u.assessment_id}`}>Take quiz</LinkButton>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="rr">
              <h2 id="rr" className="mb-3 text-lg font-semibold text-navy">Recent results</h2>
              {data.recent_results.length === 0 ? <p className="rounded-md border border-line bg-white p-4 text-sm text-muted">Quiz results will appear here.</p> : (
                <ul className="divide-y divide-line rounded-lg border border-line bg-white">
                  {data.recent_results.map((r) => (
                    <li key={r.submission_id}>
                      <Link to={`/results/${r.submission_id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft">
                        <div><p className="text-sm font-medium text-navy">{r.assessment_title}</p><p className="text-xs text-muted">{fmtDate(r.submitted_at)}</p></div>
                        <div className="flex items-center gap-2"><span className="text-sm font-semibold">{r.percentage}%</span><Badge tone={r.passed ? "ok" : "bad"}>{r.passed ? "Passed" : "Not passed"}</Badge></div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
