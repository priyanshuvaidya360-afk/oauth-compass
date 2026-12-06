// One guide page — built in Milestone M2.
import { Suspense } from "react";

export default function GuidePage({ params }: PageProps<"/guide/[id]">) {
  return (
    <main className="p-10">
      <Suspense fallback={<p>Loading…</p>}>
        {params.then(({ id }) => (
          <p>Guide “{id}” — coming in Milestone M2.</p>
        ))}
      </Suspense>
    </main>
  );
}
