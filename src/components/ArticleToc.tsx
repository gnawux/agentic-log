"use client";

import { useEffect, useState } from "react";
import type { TocItem } from "@/lib/markdown";

export function ArticleToc({ items }: { items: TocItem[] }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");

  useEffect(() => {
    if (items.length === 0) return;

    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((node): node is HTMLElement => Boolean(node));

    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: [0, 1] },
    );

    headings.forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  const list = (
    <ol>
      {items.map((item) => (
        <li key={item.id} className={item.level === 3 ? "toc-h3" : "toc-h2"}>
          <a
            href={`#${item.id}`}
            className={activeId === item.id ? "active" : undefined}
            onClick={(event) => {
              event.preventDefault();
              const target = document.getElementById(item.id);
              if (!target) return;
              target.scrollIntoView({ behavior: "smooth", block: "start" });
              history.replaceState(null, "", `#${item.id}`);
              setActiveId(item.id);
            }}
          >
            {item.text}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <details className="toc-mobile">
        <summary>目录</summary>
        <nav aria-label="文章目录">{list}</nav>
      </details>
      <aside className="toc-desktop">
        <nav aria-label="文章目录">
          <p className="toc-title">目录</p>
          {list}
        </nav>
      </aside>
    </>
  );
}
