import { useState } from "react";
import { Button, ConfirmDialog, EmptyState, ErrorBanner, Modal, PageHeader, PageLoader, Pagination, TextField, fmtDate, useToast } from "../../components/ui";
import { api } from "../../lib/api";
import { useFetch } from "../../lib/useFetch";

export default function AdminEnrollments() {
  const toast = useToast();
  const [courseId, setCourseId] = useState(""); const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false); const [del, setDel] = useState(null);
  const [form, setForm] = useState({ user_id: "", course_id: "" }); const [err, setErr] = useState(null);
  const courses = useFetch(() => api.get("/admin/courses", { page_size: 100, sort: "title" }), []);
  const users = useFetch(() => (adding ? api.get("/admin/users", { role: "student", page_size: 100 }) : Promise.resolve(null)), [adding]);
  const { data, loading, error, reload } = useFetch(() => api.get("/admin/enrollments", { course_id: courseId, page, page_size: 10 }), [courseId, page]);

  async function enroll(e) {
    e.preventDefault(); setErr(null);
    if (!form.user_id || !form.course_id) return setErr({ message: "Choose a student and a course." });
    try { await api.post("/admin/enrollments", { user_id: Number(form.user_id), course_id: Number(form.course_id) }); toast("Student enrolled"); setAdding(false); setForm({ user_id: "", course_id: "" }); reload(); }
    catch (e2) { setErr(e2); }
  }

  return (
    <div>
      <PageHeader title="Enrollments" sub="See who is learning what, and enroll or remove students."><Button onClick={() => setAdding(true)}>Enroll a student</Button></PageHeader>
      <div className="mb-5 max-w-xs">
        <TextField label="Course" as="select" value={courseId} onChange={(e) => { setCourseId(e.target.value); setPage(1); }}>
          <option value="">All courses</option>{(courses.data?.items || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </TextField>
      </div>
      <ErrorBanner error={error} onRetry={reload} />
      {loading && !data ? <PageLoader /> : data && (data.items.length === 0 ? <EmptyState title="No enrollments yet" action={<Button onClick={() => setAdding(true)}>Enroll a student</Button>}>Students appear here when they enroll or when you enroll them.</EmptyState> : (
        <>
          <div className="overflow-x-auto rounded-lg border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs text-muted"><tr><th className="px-4 py-2 font-medium">Student</th><th className="px-4 py-2 font-medium">Course</th><th className="px-4 py-2 font-medium">Enrolled</th><th className="px-4 py-2" /></tr></thead>
              <tbody className="divide-y divide-line">
                {data.items.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3"><p className="font-medium text-navy">{e.user_name}</p><p className="text-xs text-muted">{e.user_email}</p></td>
                    <td className="px-4 py-3">{e.course_title}</td><td className="whitespace-nowrap px-4 py-3 text-muted">{fmtDate(e.enrolled_at)}</td>
                    <td className="px-4 py-3 text-right"><button className="font-semibold text-bad" onClick={() => setDel(e)}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </>
      ))}
      <Modal open={adding} title="Enroll a student" onClose={() => setAdding(false)}>
        <form onSubmit={enroll} className="space-y-4" noValidate>
          <ErrorBanner error={err} />
          <TextField label="Student" as="select" value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}>
            <option value="">{users.loading ? "Loading…" : "Select a student"}</option>{(users.data?.items || []).map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
          </TextField>
          <TextField label="Course" as="select" value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}>
            <option value="">Select a course</option>{(courses.data?.items || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </TextField>
          <div className="flex justify-end"><Button type="submit">Enroll student</Button></div>
        </form>
      </Modal>
      <ConfirmDialog open={!!del} title="Remove enrollment?" confirmLabel="Remove" message={`${del?.user_name} will lose access to “${del?.course_title}”. Their progress is kept if they re-enroll.`} onClose={() => setDel(null)}
        onConfirm={async () => { try { await api.del(`/admin/enrollments/${del.id}`); toast("Enrollment removed"); } catch (e) { toast(e.message, "bad"); } setDel(null); reload(); }} />
    </div>
  );
}
