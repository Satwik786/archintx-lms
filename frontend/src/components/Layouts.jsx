import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { homeFor, useAuth } from "../lib/auth";
import { PageLoader } from "./ui";

export function RequireAuth({ role }) {
  const { user, booting } = useAuth();
  const loc = useLocation();
  if (booting) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}

export function PublicOnly() {
  const { user, booting } = useAuth();
  if (booting) return <PageLoader />;
  return user ? <Navigate to={homeFor(user)} replace /> : <Outlet />;
}

const link = ({ isActive }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${isActive ? "bg-white/15 text-white" : "text-white/75 hover:text-white"}`;
const tab = ({ isActive }) =>
  `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${isActive ? "text-brand" : "text-muted"}`;

function Brand({ sub }) {
  return (
    <span className="font-display text-lg font-bold text-white">
      ArchintX <span className="font-semibold text-white/70">{sub}</span>
    </span>
  );
}

export function StudentLayout() {
  const { user, logout } = useAuth();
  const items = [["/", "Dashboard", true], ["/courses", "Courses"], ["/progress", "My progress"], ["/profile", "Profile"]];
  return (
    <div className="min-h-screen pb-16 md:pb-0">
      <header className="bg-navy">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Brand sub="LearnX" />
          <nav aria-label="Main" className="hidden gap-1 md:flex">
            {items.map(([to, label, end]) => <NavLink key={to} to={to} end={end} className={link}>{label}</NavLink>)}
          </nav>
          <div className="flex items-center gap-3 text-sm text-white/80">
            <span className="hidden sm:inline">{user.name}</span>
            <button onClick={logout} className="rounded-md border border-white/30 px-3 py-1.5 text-white hover:bg-white/10">Sign out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8"><Outlet /></main>
      <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-white md:hidden">
        {[["/", "Home", true], ["/courses", "Courses"], ["/progress", "Progress"], ["/profile", "Profile"]].map(([to, label, end]) => (
          <NavLink key={to} to={to} end={end} className={tab}>{label}</NavLink>
        ))}
      </nav>
    </div>
  );
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  const items = [["/admin", "Overview", true], ["/admin/courses", "Courses"], ["/admin/users", "Users"], ["/admin/enrollments", "Enrollments"]];
  return (
    <div className="min-h-screen">
      <header className="bg-navy">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <Brand sub="Admin Console" />
          <div className="flex items-center gap-3 text-sm text-white/80 lg:order-3">
            <span className="hidden sm:inline">{user.name}</span>
            <button onClick={logout} className="rounded-md border border-white/30 px-3 py-1.5 text-white hover:bg-white/10">Sign out</button>
          </div>
          <nav aria-label="Admin" className="-mx-1 order-last flex w-full gap-1 overflow-x-auto lg:order-2 lg:w-auto lg:flex-1 lg:justify-center">
            {items.map(([to, label, end]) => <NavLink key={to} to={to} end={end} className={link}>{label}</NavLink>)}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8"><Outlet /></main>
    </div>
  );
}
