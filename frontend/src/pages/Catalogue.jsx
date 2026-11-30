import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, EmptyState, ErrorBanner, LinkButton, PageHeader, PageLoader, Pagination, Segments, TextField } from "../components/ui";
import { api } from "../lib/api";
import { useDebounced, useFetch } from "../lib/useFetch";

export default function Catalogue() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [dq, category, level, sort]);

  const cats = useFetch(() => api.get("/courses/categories"), []);
  const { data, loading, error, reload } = useFetch(
    () => api.get("/courses", { q: dq, category, level, sort, page, page_size: 9 }), [dq, category, level, sort, page]);

  return (
    <div>
      <PageHeader title="Course catalogue" sub="Browse published courses and enroll in the ones you want." />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <TextField label="Search" type="search" placeholder="Title or topic" value={q} onChange={(e) => setQ(e.target.value)} />
        <TextField label="Category" as="select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {(cats.data || []).map((c) => <option key={c}>{c}</option>)}
        </TextField>
        <TextField label="Level" as="select" value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option>
        </TextField>
        <TextField label="Sort by" as="select" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest</option><option value="popular">Most popular</option><option value="title">Title A–Z</option>
        </TextField>
      </div>

      <ErrorBanner error={error} onRetry={reload} />
      {loading && !data ? <PageLoader /> : data && (data.items.length === 0 ? (
        <EmptyState title="No courses match your filters" action={<button className="text-sm font-semibold text-brand" onClick={() => { setQ(""); setCategory(""); setLevel(""); }}>Clear filters</button>}>
          Try a different search term or remove a filter.
        </EmptyState>
      ) : (
        <>
          <ul className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60" : ""}`}>
            {data.items.map((c) => (
              <li key={c.id} className="flex flex-col rounded-lg border border-line bg-white p-5">
                <div className="mb-2 flex flex-wrap gap-2"><Badge tone="brand">{c.category}</Badge><Badge>{c.level}</Badge></div>
                <Link to={`/courses/${c.id}`} className="font-display text-lg font-semibold text-navy hover:text-brand">{c.title}</Link>
                <p className="mt-1 line-clamp-3 flex-1 text-sm text-muted">{c.description}</p>
                <p className="mt-3 text-xs text-muted">{c.module_count} module{c.module_count === 1 ? "" : "s"} · {c.total_lessons} lesson{c.total_lessons === 1 ? "" : "s"}</p>
                {c.enrolled && <Segments total={c.total_lessons} done={c.completed_lessons} label={`${c.title} progress`} className="mt-3" />}
                <LinkButton variant={c.enrolled ? "primary" : "secondary"} to={`/courses/${c.id}`} className="mt-4">{c.enrolled ? "Continue" : "View course"}</LinkButton>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </>
      ))}
    </div>
  );
}
