import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge, Button, ConfirmDialog, ErrorBanner, LinkButton, Modal, MoveButtons, PageLoader, TextField, useToast } from "../../components/ui";
import { api } from "../../lib/api";
import { useFetch } from "../../lib/useFetch";
import { CourseForm } from "./AdminCourses";

function LessonForm({ moduleId, lesson, onDone }) {
  const [f, setF] = useState({ title: "", content_type: "text", content_url: "", content_text: "", duration_minutes: 5, ...lesson });
  const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setErrs({}); setBusy(true);
    const body = { title: f.title.trim(), content_type: f.content_type, content_url: f.content_type === "text" ? null : f.content_url.trim() || null,
      content_text: f.content_type === "text" ? f.content_text : null, duration_minutes: Number(f.duration_minutes) || 0 };
    try { lesson?.id ? await api.put(`/admin/lessons/${lesson.id}`, body) : await api.post(`/admin/modules/${moduleId}/lessons`, body); onDone(); }
    catch (err) { setErrs(err.fields && Object.keys(err.fields).length ? err.fields : { request: err.message }); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {errs.request && <ErrorBanner error={{ message: errs.request }} />}
      <TextField label="Lesson title" value={f.title} onChange={set("title")} error={errs.title} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Type" as="select" value={f.content_type} onChange={set("content_type")}><option value="text">Text</option><option value="video">Video</option><option value="link">External link</option></TextField>
        <TextField label="Duration (minutes)" type="number" min="0" value={f.duration_minutes} onChange={set("duration_minutes")} error={errs.duration_minutes} />
      </div>
      {f.content_type === "text"
        ? <TextField label="Lesson text" as="textarea" rows={8} value={f.content_text || ""} onChange={set("content_text")} error={errs.content_text} hint="Separate paragraphs with a blank line." />
        : <TextField label="URL" type="url" placeholder="https://" value={f.content_url || ""} onChange={set("content_url")} error={errs.content_url} hint={f.content_type === "video" ? "YouTube and Vimeo links play inline; others open in a new tab." : undefined} />}
      <div className="flex justify-end"><Button type="submit" loading={busy}>{lesson?.id ? "Save lesson" : "Add lesson"}</Button></div>
    </form>
  );
}

export default function AdminCourseEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { data: c, loading, error, reload } = useFetch(() => api.get(`/admin/courses/${id}`), [id]);
  const [newModule, setNewModule] = useState(""); const [modErr, setModErr] = useState(null);
  const [lessonModal, setLessonModal] = useState(null); // {moduleId, lesson?}
  const [quizModal, setQuizModal] = useState(false); const [quizTitle, setQuizTitle] = useState(""); const [quizErr, setQuizErr] = useState("");
  const [del, setDel] = useState(null); // {kind, id, label}

  if (loading && !c) return <PageLoader />;
  if (error) return <div className="space-y-4"><ErrorBanner error={error} onRetry={error.status === 404 ? undefined : reload} /><LinkButton variant="secondary" to="/admin/courses">Back to courses</LinkButton></div>;

  const run = async (fn, msg) => { try { await fn(); toast(msg); reload(); } catch (e) { toast(e.message, "bad"); } };
  async function openLesson(m, l) {
    if (!l) return setLessonModal({ moduleId: m.id });
    try { setLessonModal({ moduleId: m.id, lesson: await api.get(`/admin/lessons/${l.id}`) }); } catch (e) { toast(e.message, "bad"); }
  }
  async function addModule(e) {
    e.preventDefault(); setModErr(null);
    try { await api.post(`/admin/courses/${c.id}/modules`, { title: newModule.trim() }); setNewModule(""); toast("Module added"); reload(); }
    catch (err) { setModErr(err.fields?.title || err.message); }
  }
  async function addQuiz(e) {
    e.preventDefault(); setQuizErr("");
    try { const a = await api.post(`/admin/courses/${c.id}/assessments`, { title: quizTitle.trim() }); nav(`/admin/quizzes/${a.id}`); }
    catch (err) { setQuizErr(err.fields?.title || err.message); }
  }
  const move = (kind, id, direction) => run(() => api.post(`/admin/${kind}/${id}/move`, { direction }), "Order updated");
  const delConfirm = async () => {
    const d = del; setDel(null);
    await run(() => api.del(d.kind === "module" ? `/admin/modules/${d.id}` : d.kind === "lesson" ? `/admin/lessons/${d.id}` : `/admin/assessments/${d.id}`), `${d.kind[0].toUpperCase() + d.kind.slice(1)} deleted`);
  };

  return (
    <div>
      <Link to="/admin/courses" className="text-sm font-medium text-brand">← All courses</Link>
      <div className="mb-6 mt-3 flex items-center gap-3"><h1 className="text-2xl font-bold text-navy sm:text-3xl">{c.title}</h1><Badge tone={c.status === "published" ? "ok" : "warn"}>{c.status === "published" ? "Published" : "Draft"}</Badge><LinkButton variant="secondary" to={`/admin/courses/${c.id}/report`} className="ml-auto">View report</LinkButton></div>

      <section className="mb-10 rounded-lg border border-line bg-white p-5" aria-labelledby="det">
        <h2 id="det" className="mb-4 text-lg font-semibold text-navy">Course details</h2>
        <CourseForm initial={c} onSaved={async (b) => { await api.put(`/admin/courses/${c.id}`, b); toast("Course saved"); reload(); }} />
      </section>

      <section className="mb-10" aria-labelledby="mods">
        <h2 id="mods" className="mb-3 text-lg font-semibold text-navy">Modules and lessons</h2>
        <div className="space-y-4">
          {c.modules.map((m, mi) => (
            <div key={m.id} className="rounded-lg border border-line bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                <div className="flex items-center gap-2"><MoveButtons label={`module ${m.title}`} first={mi === 0} last={mi === c.modules.length - 1} onMove={(d) => move("modules", m.id, d)} /><h3 className="font-semibold text-navy">{m.sequence}. {m.title}</h3></div>
                <div className="flex gap-3 text-sm font-semibold">
                  <button className="text-brand" onClick={() => { const t = window.prompt("Rename module", m.title); if (t && t.trim().length >= 2) run(() => api.put(`/admin/modules/${m.id}`, { title: t.trim() }), "Module renamed"); }}>Rename</button>
                  <button className="text-bad" onClick={() => setDel({ kind: "module", id: m.id, label: `module “${m.title}” and its ${m.lessons.length} lesson(s)` })}>Delete</button>
                </div>
              </div>
              <ul className="divide-y divide-line">
                {m.lessons.length === 0 && <li className="px-4 py-3 text-sm text-muted">No lessons yet.</li>}
                {m.lessons.map((l, li) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                    <span className="flex items-center gap-2"><MoveButtons label={`lesson ${l.title}`} first={li === 0} last={li === m.lessons.length - 1} onMove={(d) => move("lessons", l.id, d)} /><span>{l.title} <span className="text-xs text-muted">· {l.content_type} · {l.duration_minutes} min</span></span></span>
                    <span className="flex gap-3 font-semibold"><button className="text-brand" onClick={() => openLesson(m, l)}>Edit</button><button className="text-bad" onClick={() => setDel({ kind: "lesson", id: l.id, label: `lesson “${l.title}”` })}>Delete</button></span>
                  </li>
                ))}
              </ul>
              <div className="border-t border-line px-4 py-2.5"><button className="text-sm font-semibold text-brand" onClick={() => openLesson(m)}>+ Add lesson</button></div>
            </div>
          ))}
        </div>
        <form onSubmit={addModule} className="mt-4 flex items-end gap-2" noValidate>
          <TextField label="New module" className="max-w-sm flex-1" value={newModule} onChange={(e) => setNewModule(e.target.value)} error={modErr} placeholder="e.g. Getting started" />
          <Button type="submit" variant="secondary" disabled={newModule.trim().length < 2}>Add module</Button>
        </form>
      </section>

      <section aria-labelledby="qz">
        <div className="mb-3 flex items-center justify-between"><h2 id="qz" className="text-lg font-semibold text-navy">Quizzes</h2><Button variant="secondary" onClick={() => setQuizModal(true)}>New quiz</Button></div>
        <ul className="divide-y divide-line rounded-lg border border-line bg-white">
          {c.assessments.length === 0 && <li className="p-4 text-sm text-muted">No quizzes yet. Add one to assess learners.</li>}
          {c.assessments.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span><Link to={`/admin/quizzes/${a.id}`} className="font-medium text-navy hover:text-brand">{a.title}</Link> <span className="text-xs text-muted">· {a.question_count} questions · {a.total_marks} marks</span></span>
              <span className="flex items-center gap-3"><Badge tone={a.is_published ? "ok" : "warn"}>{a.is_published ? "Published" : "Draft"}</Badge><Link to={`/admin/quizzes/${a.id}`} className="font-semibold text-brand">Edit</Link><button className="font-semibold text-bad" onClick={() => setDel({ kind: "quiz", id: a.id, label: `quiz “${a.title}” and all its results` })}>Delete</button></span>
            </li>
          ))}
        </ul>
      </section>

      <Modal open={!!lessonModal} title={lessonModal?.lesson ? "Edit lesson" : "Add lesson"} onClose={() => setLessonModal(null)} wide>
        {lessonModal && <LessonForm key={lessonModal.lesson?.id || "new"} moduleId={lessonModal.moduleId} lesson={lessonModal.lesson} onDone={() => { setLessonModal(null); toast("Lesson saved"); reload(); }} />}
      </Modal>
      <Modal open={quizModal} title="New quiz" onClose={() => setQuizModal(false)}>
        <form onSubmit={addQuiz} className="space-y-4" noValidate>
          <TextField label="Quiz title" value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} error={quizErr} />
          <p className="text-xs text-muted">You'll add questions on the next screen.</p>
          <div className="flex justify-end"><Button type="submit">Create quiz</Button></div>
        </form>
      </Modal>
      <ConfirmDialog open={!!del} title={`Delete ${del?.kind}?`} message={`This will permanently delete the ${del?.label}.`} onClose={() => setDel(null)} onConfirm={delConfirm} />
    </div>
  );
}
