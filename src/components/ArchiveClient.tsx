"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatDate, toDateTimeAttr, type SearchDoc } from "@/lib/post-meta";

const CATEGORIES = ["全部", "日报", "深度汇总"] as const;

type Category = (typeof CATEGORIES)[number];

function normalize(value: string): string {
  return value.toLowerCase();
}

function matchesQuery(post: SearchDoc, query: string): boolean {
  const terms = normalize(query)
    .split(/\s+/)
    .map((term) => term.trim())
    .filter(Boolean);
  if (terms.length === 0) return true;

  const haystack = normalize(
    [post.title, post.summary, post.tags.join(" "), post.body, post.category, post.date].join(
      "\n",
    ),
  );
  return terms.every((term) => haystack.includes(term));
}

export function ArchiveClient({
  posts,
  tags,
}: {
  posts: SearchDoc[];
  tags: string[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("全部");
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return posts.filter((post) => {
      if (category !== "全部" && post.category !== category) return false;
      if (activeTag && !post.tags.includes(activeTag)) return false;
      return matchesQuery(post, query);
    });
  }, [posts, query, category, activeTag]);

  return (
    <div className="archive">
      <section className="hero">
        <p className="eyebrow">可检索技术档案</p>
        <h1>Agentic 技术志</h1>
        <p className="lede">
          收录 Agentic AI 日报与深度汇总。可按标题、摘要、标签和全文即时检索。
        </p>
      </section>

      <section className="toolbar" aria-label="检索与筛选">
        <label className="search-field">
          <span className="sr-only">搜索文章</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索标题、摘要、标签或正文…"
            autoComplete="off"
          />
        </label>

        <div className="category-tabs" role="tablist" aria-label="文章分类">
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={category === item}
              className={category === item ? "tab active" : "tab"}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="tag-row" aria-label="标签筛选">
          {tags.map((tag) => {
            const selected = activeTag === tag;
            return (
              <button
                key={tag}
                type="button"
                className={selected ? "tag-chip active" : "tag-chip"}
                aria-pressed={selected}
                onClick={() => setActiveTag(selected ? null : tag)}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </section>

      <p className="result-count" aria-live="polite">
        共 {filtered.length} 篇
        {query ? ` · 关键词「${query}」` : ""}
        {category !== "全部" ? ` · ${category}` : ""}
        {activeTag ? ` · 标签 ${activeTag}` : ""}
      </p>

      {filtered.length === 0 ? (
        <p className="empty-state">没有符合条件的文章，试试更换关键词或筛选条件。</p>
      ) : (
        <ul className="post-list">
          {filtered.map((post) => (
            <li key={post.slug}>
              <article className="post-card">
                <div className="post-card-meta">
                  <time dateTime={toDateTimeAttr(post.date)}>{formatDate(post.date)}</time>
                  <span className="category-pill">{post.category}</span>
                </div>
                <h2>
                  <Link href={`/posts/${post.slug}`}>{post.title}</Link>
                </h2>
                <p>{post.summary}</p>
                <div className="post-card-tags">
                  {post.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={activeTag === tag ? "tag-chip active" : "tag-chip"}
                      onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
