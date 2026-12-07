// Library — every guide, with counts, filters and sorting.
import { Plus } from "lucide-react";
import Link from "next/link";
import { LibraryView, type LibRow } from "@/components/LibraryView";
import { featured } from "@/lib/featured";
import { listGuides } from "@/lib/guides";
import { roughMinutes } from "@/lib/time";

export const metadata = { title: "Library" };

export default async function LibraryPage() {
  const guides = featured((await listGuides()).filter((g) => g.status === "ok"));
  const rows: LibRow[] = guides.map((g) => ({
    id: g.id,
    name: g.name,
    website: g.website,
    icon: g.icon,
    category: g.category,
    difficulty: g.difficulty,
    generated: g.generated,
    checkedAt: g.checkedAt,
    effort: g.testing.effort,
    wait: g.live.wait,
    waitRank: roughMinutes(g.live.wait),
    effortRank: roughMinutes(g.testing.effort),
    required: g.approval.filter((a) => a.status === "Required").length,
    maybe: g.approval.filter((a) => a.status === "May be required").length,
    spot: g.spotCheck?.verdict,
  }));

  return (
    <>
      <div className="ph">
        <div>
          <h1>Library</h1>
          <p className="sub">
            OAuth setup guides for AI agents: how hard each provider is, how long approval takes, and what to start
            today. Every claim links to the official docs it came from. Need another app? The research agent writes a
            guide in a few minutes.
          </p>
        </div>
        <Link className="btn pri" href="/generate">
          <Plus size={15} /> New guide
        </Link>
      </div>
      <LibraryView rows={rows} />
    </>
  );
}
