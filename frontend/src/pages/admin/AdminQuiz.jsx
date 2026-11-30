import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Button, ConfirmDialog, EmptyState, ErrorBanner, LinkButton, Modal, MoveButtons, PageLoader, TextField, useToast } from "../../components/ui";
import { api } from "../../lib/api";
import { useFetch } from "../../lib/useFetch";

function QuestionForm({ quizId, q, onDone }) {
  const [f, setF] = useState(q ? { ...q } : { question_text: "", question_type: "single", options: ["", ""], correct_index: 0, marks: 1 });
  const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false);
  const tf = f.question_type === "true_false";
  const setOpt = (i, v) => setF({ ...f, options: f.options.map((o, k) => (k === i ? v : o)) });
  const setType = (t) => setF({ ...f, question_type: t, options: t === "true_false" ? ["True", "False"] : f.options.length >= 2 && f.options[0] !== "True" ? f.options : ["", ""], correct_index: 0 });

  async function submit(e) {
    e.preventDefault(); setErrs({}); setBusy(true);
    const body = { question_text: f.question_text.trim(), question_type: f.question_type, options: tf ? ["True", "False"] : f.options, correct_index: f.correct_index, marks: Number(f.marks) || 1 };
    try { q?.id ? await api.put(`/admin/questions/${q.id}`, body) : await api.post(`/admin/assessments/${quizId}/questions`, body); onDone(); }
    catch (err) { setErrs(err.fields && Object.keys(err.fields).length ? err.fields : { request: err.message }); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {errs.request && <ErrorBanner error={{ message: errs.request }} />}
      <TextField label="Question" as="textarea" rows={2} value={f.question_text} onChange={(e) => setF({ ...f, question_text: e.target.value })} error={errs.question_text} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Type" as="select" value={f.question_type} onChange={(e) => setType(e.target.value)}><option value="single">Multiple choice (one answer)</option><option value="true_false">True / False</option></TextField>
        <TextField label="Marks" type="number" min="1" value={f.marks} onChange={(e) => setF({ ...f, marks: e.target.value })} error={errs.marks} />
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-navy">Answer options <span className="font-normal text-muted">(select the correct one)</span></legend>
        <div className="space-y-2">
          {f.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name="correct" aria-label={`Option ${i + 1} is correct`} checked={f.correct_index === i} onChange={() => setF({ ...f, correct_index: i })} className="size-4 accent-brand" />
              <input aria-label={`Option ${i + 1}`} disabled={tf} value={o} onChange={(e) => setOpt(i, e.target.value)} className="min-h-10 flex-1 rounded-md border border-line bg-white px-3 py-2 text-sm disabled:bg-paper" />
              {!tf && f.options.length > 2 && <button type="button" aria-label={`Remove option ${i + 1}`} className="px-2 text-muted hover:text-bad" onClick={() => setF({ ...f, options: f.options.filter((_, k) => k !== i), correct_index: f.correct_index >= i && f.correct_index > 0 ? f.correct_index - 1 : f.correct_index })}>✕</button>}
            </div>
          ))}
        </div>
        {errs.options && <p className="mt-1 text-xs text-bad">{errs.options}</p>}
        {!tf && f.options.length < 6 && <button type="button" className="mt-2 text-sm font-semibold text-brand" onClick={() => setF({ ...f, options: [...f.options, ""] })}>+ Add option</button>}
      </fieldset>
      <div className="flex justify-end"><Button type="submit" loading={busy}>{q?.id ? "Save question" : "Add question"}</Button></div>
    </form>
  );
}

export default function AdminQuiz() {
  const { id } = useParams();
  const toast = useToast();
  const { data: a, loading, error, reload } = useFetch(() => api.get(`/admin/assessments/${id}`), [id]);
  const [form, setForm] = useState({}); const [errs, setErrs] = useState({}); const [saving, setSaving] = useState(false); const [synced, setSynced] = useState(null);
  const [qModal, setQModal] = useState(null); const [del, setDel] = useState(null);

  if (a && synced !== a.id + ":" + a.total_marks + a.is_published + a.title) {
    setSynced(a.id + ":" + a.total_marks + a.is_published + a.title);
    setForm({ title: a.title, description: a.description, pass_percentage: a.pass_percentage, is_published: a.is_published });
  }
  if (loading && !a) return <PageLoader />;
  if (error) return <div className="space-y-4"><ErrorBanner error={error} onRetry={error.status === 404 ? undefined : reload} /><LinkButton variant="secondary" to="/admin/courses">Back</LinkButton></div>;

  async function save(e) {
    e.preventDefault(); setErrs({}); setSaving(true);
    try { await api.put(`/admin/assessments/${a.id}`, { ...form, title: form.title.trim(), pass_percentage: Number(form.pass_percentage) }); toast("Quiz saved"); reload(); }
    catch (err) { setErrs(err.fields && Object.keys(err.fields).length ? err.fields : { request: err.message }); } finally { setSaving(false); }
  }

  return (
    <div>
      <Link to={`/admin/courses/${a.course_id}`} className="text-sm font-medium text-brand">← Back to course</Link>
      <div className="mb-6 mt-3 flex items-center gap-3"><h1 className="text-2xl font-bold text-navy sm:text-3xl">{a.title}</h1><Badge tone={a.is_published ? "ok" : "warn"}>{a.is_published ? "Published" : "Draft"}</Badge></div>

      <form onSubmit={save} noValidate className="mb-10 space-y-4 rounded-lg border border-line bg-white p-5">
        <h2 className="text-lg font-semibold text-navy">Quiz settings</h2>
        {errs.request && <ErrorBanner error={{ message: errs.request }} />}
        <TextField label="Title" value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errs.title} />
        <TextField label="Instructions (optional)" as="textarea" rows={2} value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <TextField label="Pass mark (%)" type="number" min="1" max="100" value={form.pass_percentage ?? ""} onChange={(e) => setForm({ ...form, pass_percentage: e.target.value })} error={errs.pass_percentage} />
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={!!form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />Published (visible to enrolled students)</label>
        </div>
        <Button type="submit" loading={saving}>Save settings</Button>
      </form>

      <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold text-navy">Questions <span className="text-sm font-normal text-muted">· {a.questions.length} · {a.total_marks} marks</span></h2><Button onClick={() => setQModal({})}>Add question</Button></div>
      {a.questions.length === 0 ? <EmptyState title="No questions yet" action={<Button onClick={() => setQModal({})}>Add the first question</Button>}>A quiz needs at least one question before it can be published.</EmptyState> : (
        <ol className="space-y-3">
          {a.questions.map((q, i) => (
            <li key={q.id} className="rounded-lg border border-line bg-white p-4">
              <div className="flex items-start justify-between gap-3"><p className="font-medium text-navy">{i + 1}. {q.question_text}</p><span className="shrink-0 text-xs text-muted">{q.marks} mark{q.marks === 1 ? "" : "s"}</span></div>
              <ul className="mt-2 space-y-1 text-sm">{q.options.map((o, k) => <li key={k} className={k === q.correct_index ? "font-semibold text-ok" : "text-muted"}>{k === q.correct_index ? "✓ " : "· "}{o}</li>)}</ul>
              <div className="mt-3 flex items-center gap-4 text-sm font-semibold"><MoveButtons label={`question ${i + 1}`} first={i === 0} last={i === a.questions.length - 1} onMove={async (d) => { try { await api.post(`/admin/questions/${q.id}/move`, { direction: d }); reload(); } catch (e) { toast(e.message, "bad"); } }} /><button className="text-brand" onClick={() => setQModal(q)}>Edit</button><button className="text-bad" onClick={() => setDel(q)}>Delete</button></div>
            </li>
          ))}
        </ol>
      )}

      <Modal open={!!qModal} title={qModal?.id ? "Edit question" : "Add question"} onClose={() => setQModal(null)} wide>
        {qModal && <QuestionForm key={qModal.id || "new"} quizId={a.id} q={qModal.id ? qModal : null} onDone={() => { setQModal(null); toast("Question saved"); reload(); }} />}
      </Modal>
      <ConfirmDialog open={!!del} title="Delete question?" message="This question will be removed from the quiz and from learners' past answer reviews." onClose={() => setDel(null)}
        onConfirm={async () => { try { await api.del(`/admin/questions/${del.id}`); toast("Question deleted"); } catch (e) { toast(e.message, "bad"); } setDel(null); reload(); }} />
    </div>
  );
}
