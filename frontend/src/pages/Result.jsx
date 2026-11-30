import { Link, useParams } from "react-router-dom";
import { Badge, ErrorBanner, LinkButton, PageLoader, fmtDate } from "../components/ui";
import { api } from "../lib/api";
import { useFetch } from "../lib/useFetch";

export default function Result() {
  const { id } = useParams();
  const { data: r, loading, error, reload } = useFetch(() => api.get(`/submissions/${id}`), [id]);
  if (loading) return <PageLoader />;
  if (error) return <div className="space-y-4"><ErrorBanner error={error} onRetry={error.status === 404 ? undefined : reload} /><LinkButton variant="secondary" to="/progress">My progress</LinkButton></div>;
  const right = r.review.filter((x) => x.is_correct).length;

  return (
    <div className="mx-auto max-w-3xl">
      <Link to={`/courses/${r.course_id}`} className="text-sm font-medium text-brand">← Back to course</Link>
      <section className={`mt-3 rounded-lg border p-6 ${r.passed ? "border-ok/30 bg-ok-soft" : "border-warn/30 bg-warn-soft"}`} aria-live="polite">
        <p className="text-sm text-muted">{r.assessment_title} · {fmtDate(r.submitted_at)}</p>
        <h1 className={`mt-1 text-3xl font-bold ${r.passed ? "text-ok" : "text-warn"}`}>{r.passed ? "You passed" : "Not passed yet"}</h1>
        <p className="mt-2 text-lg text-ink"><b>{r.score}</b> of {r.total_marks} marks · <b>{r.percentage}%</b> · {right} of {r.review.length} questions correct</p>
        <p className="mt-1 text-sm text-muted">Pass mark: {r.pass_percentage}%</p>
        <div className="mt-5 flex gap-2">
          <LinkButton to={`/quiz/${r.assessment_id}`}>{r.passed ? "Retake quiz" : "Try again"}</LinkButton>
          <LinkButton variant="secondary" to="/progress">My progress</LinkButton>
        </div>
      </section>

      <h2 className="mb-3 mt-8 text-xl font-semibold text-navy">Answer review</h2>
      <ol className="space-y-4">
        {r.review.map((x, i) => (
          <li key={x.question_id} className="rounded-lg border border-line bg-white p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <p className="font-medium text-navy">{i + 1}. {x.question_text}</p>
              <Badge tone={x.is_correct ? "ok" : "bad"}>{x.awarded}/{x.marks}</Badge>
            </div>
            <ul className="space-y-1.5 text-sm">
              {x.options.map((o, k) => {
                const correct = k === x.correct_index, picked = k === x.selected_index;
                return (
                  <li key={k} className={`flex items-center justify-between rounded-md border px-3 py-2 ${correct ? "border-ok/40 bg-ok-soft" : picked ? "border-bad/40 bg-bad-soft" : "border-line"}`}>
                    <span>{o}</span>
                    <span className="text-xs font-semibold">{correct ? "Correct answer" : ""}{picked && !correct ? "Your answer" : ""}{picked && correct ? " · Your answer" : ""}</span>
                  </li>
                );
              })}
            </ul>
            {x.selected_index === null && <p className="mt-2 text-xs text-muted">You didn't answer this question.</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}
