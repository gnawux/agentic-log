export const SITE_NAME = "Agentic 技术志";
export const SITE_URL = "https://al.wangxu.me";
export const SITE_DESCRIPTION =
  "Agentic AI 日报与深度汇总的可检索技术档案。";

export const OG_IMAGE = {
  url: "/og.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: SITE_NAME,
} as const;

export function articlePageTitle(title: string): string {
  return `${SITE_NAME} - ${title}`;
}

export function articlePath(slug: string): string {
  return `/posts/${slug}/`;
}
