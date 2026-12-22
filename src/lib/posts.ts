import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { renderMarkdown, type TocItem } from "./markdown";
import type { PostMeta, SearchDoc } from "./post-meta";

export type { PostMeta, SearchDoc };
export { formatDate, getAllTags } from "./post-meta";

const POSTS_DIR = path.join(process.cwd(), "content/posts");

export type Post = PostMeta & {
  body: string;
  html: string;
  toc: TocItem[];
};

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function readPostFile(filename: string): Post {
  const slug = filename.replace(/\.md$/i, "");
  const raw = fs.readFileSync(path.join(POSTS_DIR, filename), "utf8");
  const { data, content } = matter(raw);
  const { html, toc } = renderMarkdown(content);

  return {
    slug,
    title: asString(data.title, slug),
    date: asString(data.date),
    category: asString(data.category),
    tags: asTags(data.tags),
    summary: asString(data.summary),
    body: content.trim(),
    html,
    toc,
  };
}

export function listPostFilenames(): string[] {
  if (!fs.existsSync(POSTS_DIR)) return [];
  return fs
    .readdirSync(POSTS_DIR)
    .filter((name) => name.endsWith(".md"))
    .sort();
}

export function getAllPosts(): Post[] {
  return listPostFilenames()
    .map(readPostFile)
    .sort((a, b) => {
      if (a.date === b.date) return b.slug.localeCompare(a.slug);
      return b.date.localeCompare(a.date);
    });
}

export function getSearchDocs(): SearchDoc[] {
  return getAllPosts().map((post) => ({
    slug: post.slug,
    title: post.title,
    date: post.date,
    category: post.category,
    tags: post.tags,
    summary: post.summary,
    body: post.body,
  }));
}

export function getPostBySlug(slug: string): Post | undefined {
  const filename = `${slug}.md`;
  if (!listPostFilenames().includes(filename)) return undefined;
  return readPostFile(filename);
}
