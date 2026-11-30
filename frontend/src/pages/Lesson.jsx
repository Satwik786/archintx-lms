import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Button, ErrorBanner, LinkButton, PageLoader, Segments, useToast } from "../components/ui";
import { api } from "../lib/api";
import { useFetch } from "../lib/useFetch";

export function embedUrl(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtube.com") && u.pathname.startsWith("/embed/")) return url;
    if (u.hostname.includes("youtube.com") && u.searchParams.get("v")) return `https://www.youtube.com/embed/${u.searchParams.get("v")}`;
    if (u.hostname === "youtu.be") return `https://www.youtube.com/embed${u.pathname}`;
    if (u.hostname.includes("player.vimeo.com")) return url;
  } catch { /* fall through */ }
  return null;
}

function Content({ lesson }) {
  if (lesson.content_type === "text")
    return <div className="lesson-text text-[17px]">{(lesson.content_text || "").split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>;
  const emb = lesson.content_type === "video" ? embedUrl(lesson.content_url) : null;
  if (emb) return <div className="aspect-video overflow-hidden rounded-lg border border-line bg-black"><iframe title={lesson.title} src={emb} className="h-full w-full" allowFullScreen /></div>;
  return (
    <div className="rounded-lg border border-line bg-white p-6">
      <p className="mb-4 text-sm text-muted">{lesson.content_type === "video" ? "This video opens in a new tab." : "This lesson uses an external resource."}</p>
      <a href={lesson.content_url} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">Open resource</a>
    </div>
  );
}

export default function Lesson() {
  const { id } = useParams();
  const toast = useToast();
  const { data: l, loading, error, reload } = useFetch(() => api.get(`/lessons/${id}`), [id]);
  const course = useFetch(() => (l ? api.get(`/courses/${l.course_id}`) : Promise.resolve(null)), [l?.course_id]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  if (loading && !l) return <PageLoader />;
  if (error) {
    const notEnrolled = error.code === "not_enrolled";
    return (
      <div className="mx-auto max-w-lg space-y-4 py-10 text-center">
        <ErrorBanner error={error} onRetry={notEnrolled || error.status === 404 ? undefined : reload} />
        <LinkButton variant="secondary" to="/courses">Browse courses</LinkButton>
      </div>
    );
  }

  async function complete() {
    setBusy(true); setActionError(null);
    try { await api.post(`/lessons/${l.id}/complete`); toast("Lesson marked complete"); reload(); course.reload(); }
    catch (e) { setActionError(e); } finally { setBusy(false); }
  }

  const c = course.data;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
      <aside className="order-2 lg:order-1">
        <Link to={`/courses/${l.course_id}`} className="font-display text-base font-semibold text-navy hover:text-brand">{l.course_title}</Link>
        {c && <Segments total={c.total_lessons} done={c.completed_lessons} label="Course progress" className="my-3" />}
        <nav aria-label="Course outline" className="space-y-4">
          {c?.modules.map((m) => (
            <div key={m.id}>
              <p className="mb-1 text-xs font-semibold text-muted">{m.title}</p>
              <ul>
                {m.lessons.map((x) => (
                  <li key={x.id}>
                    <Link to={`/learn/${x.id}`} aria-current={x.id === l.id ? "page" : undefined}
                      className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm ${x.id === l.id ? "bg-brand-soft font-semibold text-brand-dark" : "text-ink hover:bg-white"}`}>
                      <span>{x.title}</span>{x.completed && <span className="text-ok" aria-label="Completed">✓</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      <article className="order-1 min-w-0 lg:order-2">
        <p className="text-sm text-muted">{l.module_title} · Lesson {l.position} of {l.total_lessons} · {l.duration_minutes} min</p>
        <h1 className="mb-6 mt-1 text-3xl font-bold text-navy">{l.title}</h1>
        <Content lesson={l} />
        <ErrorBanner error={actionError} className="mt-6" />
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          {l.prev_lesson_id ? <LinkButton variant="secondary" to={`/learn/${l.prev_lesson_id}`}>Previous</LinkButton> : <span />}
          <div className="flex items-center gap-3">
            {l.completed ? <Badge tone="ok">Completed</Badge> : <Button loading={busy} variant={l.next_lesson_id ? "secondary" : "primary"} onClick={complete}>Mark as complete</Button>}
            {l.next_lesson_id
              ? <LinkButton variant={l.completed ? "primary" : "secondary"} to={`/learn/${l.next_lesson_id}`}>Next lesson</LinkButton>
              : l.completed && <LinkButton to={`/courses/${l.course_id}`}>Finish: view quizzes</LinkButton>}
          </div>
        </div>
      </article>
    </div>
  );
}
