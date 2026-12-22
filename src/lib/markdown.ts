import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkCjkFriendly from "remark-cjk-friendly";
import remarkRehype from "remark-rehype";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";

export type TocItem = {
  id: string;
  text: string;
  level: 2 | 3;
};

type HastNode = {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
  value?: string;
};

function textContent(node: HastNode): string {
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(textContent).join("");
}

function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  if (trimmed.startsWith("#") || trimmed.startsWith("/")) return true;
  return /^https?:\/\//i.test(trimmed);
}

function transformTree(node: HastNode, toc: TocItem[]): HastNode {
  if (node.tagName === "a") {
    const href = node.properties?.href;
    if (typeof href === "string") {
      if (!isSafeHref(href)) {
        node.properties = { ...node.properties, href: undefined };
      } else if (/^https?:\/\//i.test(href.trim())) {
        node.properties = {
          ...node.properties,
          target: "_blank",
          rel: "noopener noreferrer",
        };
      }
    }
  }

  if (node.tagName === "h2" || node.tagName === "h3") {
    const id = typeof node.properties?.id === "string" ? node.properties.id : "";
    const text = textContent(node).trim();
    if (id && text) {
      toc.push({
        id,
        text,
        level: node.tagName === "h2" ? 2 : 3,
      });
    }
  }

  if (node.children) {
    node.children = node.children.map((child) => {
      const next = transformTree(child, toc);
      if (next.tagName === "table") {
        return {
          type: "element",
          tagName: "div",
          properties: { className: ["table-scroll"] },
          children: [next],
        };
      }
      return next;
    });
  }

  return node;
}

export function renderMarkdown(markdown: string): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkCjkFriendly)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(() => (tree: HastNode) => {
      transformTree(tree, toc);
    })
    .use(rehypeStringify);

  const html = String(processor.processSync(markdown));
  return { html, toc };
}
