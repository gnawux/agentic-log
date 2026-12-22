import { ArchiveClient } from "@/components/ArchiveClient";
import { getAllTags } from "@/lib/post-meta";
import { getSearchDocs } from "@/lib/posts";

export default function HomePage() {
  const posts = getSearchDocs();
  const tags = getAllTags(posts);
  return <ArchiveClient posts={posts} tags={tags} />;
}
