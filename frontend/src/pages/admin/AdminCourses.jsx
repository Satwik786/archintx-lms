import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge, Button, ConfirmDialog, EmptyState, ErrorBanner, Modal, PageHeader, PageLoader, Pagination, TextField, useToast } from "../../components/ui";
import { api } from "../../lib/api";
import { useDebounced, useFetch } from "../../lib/useFetch";

export function CourseForm({ initial, onSaved, submitLabel = "Save course" }) {
  const [f, setF] = useState({ title: "", description: "", category: "General", level: "Beginner", status: "draft", ...initial });
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const v = {};
    if (f.title.trim().length < 3) v.title = "Title must be at least 3 characters.";
    if (!f.category.trim()) v.category = "Enter a category.";
    setErrs(v); setError(null);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const body = { title: f.title.trim(), description: f.description, category: f.category.trim(), level: f.level, status: f.status };
      await onSaved(body);
    } catch (err) { setErrs(err.fields || {}); setError(err.fields && Object.keys(err.fields).length ? null : err); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <ErrorBanner error={error} />
      <TextField label="Title" value={f.title} onChange={set("title")} error={errs.title} />
      <TextField label="Description" as="textarea" rows={4} value={f.description} onChange={set("description")} error={errs.description} />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Category" value={f.category} onChange={set("category")} error={errs.category} />
        <TextField label="Level" as="select" value={f.level} onChange={set("level")}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></TextField>
        <TextField label="Status" as="select" value={f.status} onChange={set("status")} hint="Only published courses are visible to students."><option value="draft">Draft</option><option value="published">Published</option></TextField>
      </div>
      <Button type="submit" loading={busy}>{submitLabel}</Button>
    </form>
  );
}

export default function AdminCourses() {
  const toast = useToast();
  const nav = useNavigate();
  const [q, setQ] = useState(""); const [status, setStatus] = useState(""); const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false); const [del, setDel] = useState(null);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [dq, status]);
  const { data, loading, error, reload } = useFetch(() => api.get("/admin/courses", { q: dq, status, page, page_size: 10 }), [dq, status, page]);

  return (
    <div>
      <PageHeader title="Courses" sub="Create and organise courses, modules, lessons and quizzes."><Button onClick={() => setCreating(true)}>New course</Button></PageHeader>
      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_200px]">
        <TextField label="Search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Course title" />
        <TextField label="Status" as="select" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option value="published">Published</option><option value="draft">Draft</option></TextField>
      </div>
      <ErrorBanner error={error} onRetry={reload} />
      {loading && !data ? <PageLoader /> : data && (data.items.length === 0 ? (
        <EmptyState title="No courses found" action={<Button onClick={() => setCreating(true)}>Create a course</Button>}>Create your first course to get started.</EmptyState>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs text-muted"><tr><th className="px-4 py-2 font-medium">Course</th><th className="px-4 py-2 font-medium">Modules</th><th className="px-4 py-2 font-medium">Lessons</th><th className="px-4 py-2 font-medium">Learners</th><th className="px-4 py-2 font-medium">Status</th><th className="px-4 py-2" /></tr></thead>
              <tbody className="divide-y divide-line">
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3"><Link to={`/admin/courses/${c.id}`} className="font-medium text-navy hover:text-brand">{c.title}</Link><p className="text-xs text-muted">{c.category} · {c.level}</p></td>
                    <td className="px-4 py-3">{c.module_count}</td><td className="px-4 py-3">{c.total_lessons}</td><td className="px-4 py-3">{c.enrollment_count}</td>
                    <td className="px-4 py-3"><Badge tone={c.status === "published" ? "ok" : "warn"}>{c.status === "published" ? "Published" : "Draft"}</Badge></td>
                    <td className="whitespace-nowrap px-4 py-3 text-right"><Link to={`/admin/courses/${c.id}/report`} className="mr-4 font-semibold text-brand">Report</Link><Link to={`/admin/courses/${c.id}`} className="font-semibold text-brand">Edit</Link><button onClick={() => setDel(c)} className="ml-4 font-semibold text-bad">Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </>
      ))}
      <Modal open={creating} title="New course" onClose={() => setCreating(false)} wide>
        <CourseForm submitLabel="Create course" onSaved={async (b) => { const c = await api.post("/admin/courses", b); toast("Course created"); nav(`/admin/courses/${c.id}`); }} />
      </Modal>
      <ConfirmDialog open={!!del} title="Delete this course?" confirmLabel="Delete course" onClose={() => setDel(null)}
        message={`“${del?.title}” and all its modules, lessons, quizzes, enrollments and results will be permanently deleted.`}
        onConfirm={async () => { try { await api.del(`/admin/courses/${del.id}`); toast("Course deleted"); setDel(null); reload(); } catch (e) { toast(e.message, "bad"); setDel(null); } }} />
    </div>
  );
}
