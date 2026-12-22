import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            志
          </span>
          <span className="brand-text">
            <strong>Agentic 技术志</strong>
            <em>日报与深度汇总档案</em>
          </span>
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}
