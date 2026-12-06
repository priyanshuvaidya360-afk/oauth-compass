// Research agent: researches any app live and saves the guide to the library.
import { Suspense } from "react";
import { GenerateForm } from "@/components/GenerateForm";

export const metadata = { title: "Research agent" };

export default function GeneratePage() {
  return (
    <>
      <div className="ph">
        <div>
          <h1>Research agent</h1>
          <p className="sub">
            Name an app your users need to connect. Three agents read its official docs, quote every fact, and write a
            guide in the same format as the library.
          </p>
        </div>
      </div>
      <Suspense fallback={<div className="sk" style={{ height: 320 }} />}>
        <GenerateForm />
      </Suspense>
    </>
  );
}
