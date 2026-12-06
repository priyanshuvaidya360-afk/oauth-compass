// Library — every guide in one table.
import Link from "next/link";
import { LibraryTable } from "@/components/LibraryTable";
import { listGuides } from "@/lib/guides";

export const metadata = { title: "Library" };

export default async function LibraryPage() {
  const guides = (await listGuides()).filter((g) => g.status === "ok");
  const rows = guides.map((g) => ({
    id: g.id,
    name: g.name,
    website: g.website,
    icon: g.icon,
    difficulty: g.difficulty,
    generated: g.generated,
    effort: g.testing.effort,
    wait: g.live.wait,
  }));

  return (
    <>
      <div className="phd">
        <h1>Library</h1>
        <Link className="btn p" href="/generate">Generate a guide</Link>
      </div>
      <p className="lede">
        Every guide answers the same four questions: how hard it is, how long it takes including approval, what
        could affect your setup, and what an agent can do versus you.
      </p>
      <LibraryTable rows={rows} />
      <p className="small mute" style={{ marginTop: 18 }}>
        App not listed? <Link href="/generate">Generate a guide</Link>.
      </p>
    </>
  );
}
