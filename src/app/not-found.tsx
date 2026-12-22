import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty-state">
      <h1>未找到页面</h1>
      <p>这篇文章不存在，或链接已经失效。</p>
      <p>
        <Link href="/">返回档案首页</Link>
      </p>
    </div>
  );
}
