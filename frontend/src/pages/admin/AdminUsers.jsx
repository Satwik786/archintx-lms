import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, EmptyState, ErrorBanner, PageHeader, PageLoader, Pagination, TextField, fmtDate, useToast } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useDebounced, useFetch } from "../../lib/useFetch";

export default function AdminUsers() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState(""); const [role, setRole] = useState(""); const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [dq, role]);
  const { data, loading, error, reload } = useFetch(() => api.get("/admin/users", { q: dq, role, page, page_size: 10 }), [dq, role, page]);

  async function update(u, patch) {
    try { await api.put(`/admin/users/${u.id}`, patch); toast("User updated"); reload(); } catch (e) { toast(e.message, "bad"); }
  }

  return (
    <div>
      <PageHeader title="Users" sub="Manage roles and account access." />
      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_200px]">
        <TextField label="Search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" />
        <TextField label="Role" as="select" value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option><option value="student">Students</option><option value="admin">Admins</option></TextField>
      </div>
      <ErrorBanner error={error} onRetry={reload} />
      {loading && !data ? <PageLoader /> : data && (data.items.length === 0 ? <EmptyState title="No users match your search">Try a different name or email.</EmptyState> : (
        <>
          <div className="overflow-x-auto rounded-lg border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs text-muted"><tr><th className="px-4 py-2 font-medium">User</th><th className="px-4 py-2 font-medium">Joined</th><th className="px-4 py-2 font-medium">Role</th><th className="px-4 py-2 font-medium">Status</th></tr></thead>
              <tbody className="divide-y divide-line">
                {data.items.map((u) => {
                  const self = u.id === me.id;
                  return (
                    <tr key={u.id}>
                      <td className="px-4 py-3"><p className="font-medium text-navy"><Link to={`/admin/users/${u.id}`} className="hover:text-brand">{u.name}</Link>{self && <span className="ml-2 text-xs text-muted">(you)</span>}</p><p className="text-xs text-muted">{u.email}</p></td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted">{fmtDate(u.created_at)}</td>
                      <td className="px-4 py-3"><select aria-label={`Role for ${u.name}`} disabled={self} value={u.role} onChange={(e) => update(u, { role: e.target.value })} className="rounded-md border border-line bg-white px-2 py-1.5 text-sm disabled:opacity-60"><option value="student">Student</option><option value="admin">Admin</option></select></td>
                      <td className="px-4 py-3">
                        <button disabled={self} onClick={() => update(u, { is_active: !u.is_active })} className="disabled:opacity-50" aria-label={`${u.is_active ? "Deactivate" : "Activate"} ${u.name}`}>
                          <Badge tone={u.is_active ? "ok" : "bad"}>{u.is_active ? "Active" : "Deactivated"}</Badge>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </>
      ))}
    </div>
  );
}
