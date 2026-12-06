"use client";
// Library table with a filter box. Whole rows are clickable; the name is the real link.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Guide } from "@/lib/schema";
import { DIFFICULTY } from "@/lib/labels";
import { Logo, Tag } from "./ui";

type Row = Pick<Guide, "id" | "name" | "website" | "icon" | "difficulty" | "generated"> & {
  effort: string;
  wait: string;
};

export function LibraryTable({ rows }: { rows: Row[] }) {
  const [q, setQ] = useState("");
  const router = useRouter();
  const query = q.trim().toLowerCase();
  const shown = rows.filter((g) => !query || `${g.name} ${g.website}`.toLowerCase().includes(query));

  return (
    <>
      <label className="sr" htmlFor="lf">Filter the library</label>
      <input
        id="lf"
        className="filter"
        type="search"
        placeholder="Filter by name"
        autoComplete="off"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <table className="libt">
        <thead>
          <tr>
            <th scope="col">App</th>
            <th scope="col">Difficulty</th>
            <th scope="col">Your effort</th>
            <th scope="col">Approval wait</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((g) => (
            <tr
              key={g.id}
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest("a")) router.push(`/guide/${g.id}`);
              }}
            >
              <td>
                <span className="nm">
                  <Logo name={g.name} icon={g.icon} size={34} />
                  <span>
                    <Link href={`/guide/${g.id}`}>{g.name}</Link>
                    <span className="d">
                      {g.website}
                      {g.generated ? " · generated, unverified" : ""}
                    </span>
                  </span>
                </span>
              </td>
              <td data-l="Difficulty">
                <Tag tone={DIFFICULTY[g.difficulty].tone}>{g.difficulty}</Tag>
              </td>
              <td data-l="Your effort">{g.effort}</td>
              <td data-l="Approval wait">{g.wait}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length === 0 && (
        <p className="mute" style={{ marginTop: 18 }}>
          No guides match “{q}”. <Link href="/generate">Generate one</Link>.
        </p>
      )}
    </>
  );
}
