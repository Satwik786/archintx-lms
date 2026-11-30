import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button, ConfirmDialog, EmptyState, ErrorBanner, LinkButton, PageLoader, Segments } from "../components/ui";
import { api } from "../lib/api";
import { useFetch } from "../lib/useFetch";

export default function Quiz() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: quiz, loading, error, reload } = useFetch(() => api.get(`/assessments/${id}`), [id]);
  const [answers, setAnswers] = useState({});
  const [idx, setIdx] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  if (loading && !quiz) return <PageLoader />;
  if (error) return <div className="mx-auto max-w-lg space-y-4 py-10 text-center"><ErrorBanner error={error} onRetry={error.status === 404 || error.code === "not_enrolled" ? undefined : reload} /><LinkButton variant="secondary" to="/courses">Browse courses</LinkButton></div>;
  if (!quiz.questions.length) return <EmptyState title="This quiz has no questions yet" action={<LinkButton variant="secondary" to={`/courses/${quiz.course_id}`}>Back to course</LinkButton>} />;

  const qs = quiz.questions;
  const q = qs[idx];
  const answered = qs.filter((x) => answers[x.id] !== undefined).length;
  const last = idx === qs.length - 1;

  async function submit() {
    setBusy(true); setSubmitError(null);
    try {
      const res = await api.post(`/assessments/${id}/submit`, { answers: qs.map((x) => ({ question_id: x.id, selected_index: answers[x.id] ?? null })) });
      nav(`/results/${res.submission_id}`, { replace: true });
    } catch (e) { setSubmitError(e); setConfirm(false); } finally { setBusy(false); }
  }
  const onNext = () => (last ? (answered < qs.length ? setConfirm(true) : submit()) : setIdx(idx + 1));

  return (
    <div className="mx-auto max-w-2xl">
      <Link to={`/courses/${quiz.course_id}`} className="text-sm font-medium text-brand">← {quiz.course_title}</Link>
      <div className="mt-3 overflow-hidden rounded-lg border border-line bg-white">
        <div className="flex items-center justify-between gap-4 bg-navy px-5 py-4 text-white">
          <h1 className="text-lg font-bold">{quiz.title}</h1>
          <span className="shrink-0 text-sm text-white/80" aria-live="polite">Question {idx + 1} / {qs.length}</span>
        </div>
        <div className="p-5 sm:p-6">
          <Segments total={qs.length} done={answered} label="Questions answered" className="mb-6" />
          <fieldset>
            <legend className="mb-4 text-lg font-medium text-navy">{q.question_text}</legend>
            <div className="space-y-2.5">
              {q.options.map((opt, i) => {
                const on = answers[q.id] === i;
                return (
                  <label key={i} className={`flex cursor-pointer items-center gap-3 rounded-md border px-4 py-3 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${on ? "border-brand bg-brand-soft" : "border-line hover:bg-paper"}`}>
                    <input type="radio" name={`q-${q.id}`} checked={on} onChange={() => setAnswers({ ...answers, [q.id]: i })} className="size-4 accent-brand" />
                    <span><b className="mr-2 text-muted">{q.question_type === "true_false" ? "" : `${String.fromCharCode(65 + i)}.`}</b>{opt}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <ErrorBanner error={submitError} onRetry={submit} className="mt-5" />
          <div className="mt-7 flex items-center justify-between">
            <Button variant="secondary" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>Back</Button>
            <Button loading={busy} onClick={onNext}>{last ? "Submit quiz" : "Save & continue"}</Button>
          </div>
        </div>
        <div className="border-t border-line px-5 py-3">
          <p className="mb-2 text-xs text-muted">Jump to a question</p>
          <div className="flex flex-wrap gap-1.5">
            {qs.map((x, i) => (
              <button key={x.id} onClick={() => setIdx(i)} aria-label={`Question ${i + 1}${answers[x.id] !== undefined ? ", answered" : ""}`} aria-current={i === idx}
                className={`size-8 rounded text-xs font-semibold ${i === idx ? "bg-navy text-white" : answers[x.id] !== undefined ? "bg-brand-soft text-brand-dark" : "border border-line text-muted"}`}>{i + 1}</button>
            ))}
          </div>
        </div>
      </div>
      <ConfirmDialog open={confirm} title="Submit with unanswered questions?" confirmLabel="Submit anyway" onClose={() => setConfirm(false)} onConfirm={submit}
        message={`You've answered ${answered} of ${qs.length} questions. Unanswered questions score zero.`} />
    </div>
  );
}
