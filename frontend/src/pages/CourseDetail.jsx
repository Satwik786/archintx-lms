import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Button, ErrorBanner, LinkButton, PageLoader, Segments, useToast } from "../components/ui";
import { api } from "../lib/api";
import { useFetch } from "../lib/useFetch";

export default function CourseDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { data: c, loading, error, reload } = useFetch(() => api.get(`/courses/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  if (loading && !c) return <PageLoader />;
  if (error) return <div className="space-y-4"><ErrorBanner error={error} onRetry={error.status === 404 ? undefined : reload} /><LinkButton variant="secondary" to="/courses">Back to catalogue</LinkButton></div>;

  async function toggleEnroll() {
    setBusy(true); setActionError(null);
    try {
      if (c.enrolled) { await api.del(`/courses/${c.id}/enroll`); toast("You left the course"); }
      else { await api.post(`/courses/${c.id}/enroll`); toast("You're enrolled"); }
      reload();
    } catch (e) { setActionError(e); } finally { setBusy(false); }
  }

  const lessons = c.modules.flatMap((m) => m.lessons);
  const next = lessons.find((l) => !l.completed) || lessons[0];

  return (
    <div>
      <Link to="/courses" className="text-sm font-medium text-brand">← All courses</Link>
      <header className="mb-8 mt-3 rounded-lg border border-line bg-white p-6">
        <div className="mb-2 flex gap-2"><Badge tone="brand">{c.category}</Badge><Badge>{c.level}</Badge></div>
        <h1 className="text-3xl font-bold text-navy">{c.title}</h1>
        <p className="mt-2 max-w-2xl text-muted">{c.description}</p>
        <p className="mt-3 text-sm text-muted">{c.module_count} modules · {c.total_lessons} lessons · {c.enrollment_count} learner{c.enrollment_count === 1 ? "" : "s"}</p>
        {c.enrolled && (
          <div className="mt-4 max-w-md">
            <p className="mb-1.5 text-sm font-medium text-brand">{c.progress_percent}% completed</p>
            <Segments total={c.total_lessons} done={c.completed_lessons} label="Course progress" />
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          {c.enrolled ? (
            <>
              {next && <LinkButton to={`/learn/${next.id}`}>{c.completed_lessons ? "Continue learning" : "Start first lesson"}</LinkButton>}
              <Button variant="ghost" loading={busy} onClick={toggleEnroll}>Leave course</Button>
            </>
          ) : <Button loading={busy} onClick={toggleEnroll}>Enroll in this course</Button>}
        </div>
        <ErrorBanner error={actionError} className="mt-4" />
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="curr">
          <h2 id="curr" className="mb-3 text-xl font-semibold text-navy">Curriculum</h2>
          {c.modules.length === 0 ? <p className="rounded-md border border-line bg-white p-4 text-sm text-muted">Lessons for this course are being prepared.</p> : (
            <div className="space-y-4">
              {c.modules.map((m) => (
                <div key={m.id} className="rounded-lg border border-line bg-white">
                  <h3 className="border-b border-line px-4 py-3 font-semibold text-navy">{m.title}</h3>
                  <ul className="divide-y divide-line">
                    {m.lessons.map((l) => (
                      <li key={l.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        {c.enrolled ? <Link to={`/learn/${l.id}`} className="font-medium text-navy hover:text-brand">{l.title}</Link> : <span className="text-ink">{l.title}</span>}
                        <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
                          {l.completed && <Badge tone="ok">Done</Badge>}{l.content_type === "video" ? "Video · " : ""}{l.duration_minutes} min
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="qz">
          <h2 id="qz" className="mb-3 text-xl font-semibold text-navy">Quizzes</h2>
          {c.assessments.length === 0 ? <p className="rounded-md border border-line bg-white p-4 text-sm text-muted">No quizzes for this course yet.</p> : (
            <ul className="space-y-3">
              {c.assessments.map((a) => (
                <li key={a.id} className="rounded-lg border border-line bg-white p-4">
                  <p className="font-medium text-navy">{a.title}</p>
                  <p className="mt-0.5 text-xs text-muted">{a.question_count} questions · pass at {a.pass_percentage}%</p>
                  {a.attempts > 0 && <p className="mt-2 text-xs">Best score <b>{a.best_percentage}%</b> {a.passed ? <Badge tone="ok">Passed</Badge> : <Badge tone="warn">Not passed yet</Badge>}</p>}
                  {c.enrolled
                    ? <LinkButton variant="secondary" to={`/quiz/${a.id}`} className="mt-3 w-full">{a.attempts ? "Retake quiz" : "Take quiz"}</LinkButton>
                    : <p className="mt-2 text-xs text-muted">Enroll to take this quiz.</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
