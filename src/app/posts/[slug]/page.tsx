import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleToc } from "@/components/ArticleToc";
import { formatDate, toDateTimeAttr } from "@/lib/post-meta";
import { getAllPosts, getPostBySlug } from "@/lib/posts";
import {
  articlePageTitle,
  articlePath,
  OG_IMAGE,
  SITE_NAME,
} from "@/lib/site";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return { title: "未找到文章" };

  const pageTitle = articlePageTitle(post.title);
  const url = articlePath(post.slug);

  return {
    title: { absolute: pageTitle },
    description: post.summary,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: pageTitle,
      description: post.summary,
      type: "article",
      siteName: SITE_NAME,
      url,
      locale: "zh_CN",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: post.summary,
      images: [OG_IMAGE.url],
    },
  };
}

export default async function PostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  return (
    <div className="article-page">
      <p className="back-link">
        <Link href="/">← 返回档案</Link>
      </p>
      <div className="article-layout">
        <article className="article">
          <header className="article-header">
            <div className="post-card-meta">
              <time dateTime={toDateTimeAttr(post.date)}>{formatDate(post.date)}</time>
              <span className="category-pill">{post.category}</span>
            </div>
            <h1>{post.title}</h1>
            <p className="article-summary">{post.summary}</p>
            <div className="post-card-tags">
              {post.tags.map((tag) => (
                <span key={tag} className="tag-chip">
                  {tag}
                </span>
              ))}
            </div>
          </header>
          <div
            className="article-body"
            dangerouslySetInnerHTML={{ __html: post.html }}
          />
        </article>
        <ArticleToc items={post.toc} />
      </div>
    </div>
  );
}
