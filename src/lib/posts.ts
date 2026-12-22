import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { renderMarkdown, type TocItem } from "./markdown";
import {
  parsePostTimestamp,
  type PostMeta,
  type SearchDoc,
} from "./post-meta";

export type { PostMeta, SearchDoc };
export { formatDate, getAllTags, toDateTimeAttr } from "./post-meta";

const POSTS_DIR = path.join(process.cwd(), "content/posts");
const gitTimeCache = new Map<string, number | null>();

export type Post = PostMeta & {
  body: string;
  html: string;
  toc: TocItem[];
};

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asDate(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  return "";
}

function asTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function gitLogUnixTimes(filename: string, extraArgs: string[]): number[] {
  try {
    const stdout = execFileSync(
      "git",
      ["log", ...extraArgs, "--format=%ct", "--", `content/posts/${filename}`],
      {
        cwd: process.cwd(),
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 5000,
      },
    );
    return stdout
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => Number(line))
      .filter((value) => Number.isFinite(value));
  } catch {
    return [];
  }
}

function gitCommitTimestamp(filename: string): number | null {
  if (gitTimeCache.has(filename)) return gitTimeCache.get(filename) ?? null;

  const latest = gitLogUnixTimes(filename, ["-1"])[0];
  const firstAdded = gitLogUnixTimes(filename, ["--diff-filter=A"]).at(-1);
  const timestamp = latest ?? firstAdded ?? null;
  gitTimeCache.set(filename, timestamp);
  return timestamp;
}

function readPostFile(filename: string): Post {
  const slug = filename.replace(/\.md$/i, "");
  const raw = fs.readFileSync(path.join(POSTS_DIR, filename), "utf8");
  const { data, content } = matter(raw);
  const { html, toc } = renderMarkdown(content);

  return {
    slug,
    title: asString(data.title, slug),
    date: asDate(data.date),
    category: asString(data.category),
    tags: asTags(data.tags),
    summary: asString(data.summary),
    body: content.trim(),
    html,
    toc,
  };
}

function comparePostsNewestFirst(a: Post, b: Post): number {
  const dateDiff = parsePostTimestamp(b.date) - parsePostTimestamp(a.date);
  if (dateDiff !== 0) return dateDiff;

  const gitA = gitCommitTimestamp(`${a.slug}.md`);
  const gitB = gitCommitTimestamp(`${b.slug}.md`);
  if (gitA !== null && gitB !== null && gitA !== gitB) {
    return gitB - gitA;
  }

  return a.slug.localeCompare(b.slug);
}

export function listPostFilenames(): string[] {
  if (!fs.existsSync(POSTS_DIR)) return [];
  return fs
    .readdirSync(POSTS_DIR)
    .filter((name) => name.endsWith(".md"))
    .sort();
}

export function getAllPosts(): Post[] {
  return listPostFilenames().map(readPostFile).sort(comparePostsNewestFirst);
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
