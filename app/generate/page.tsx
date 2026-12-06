// Generate a guide: the research agent runs live and saves the result to the library.
import { Suspense } from "react";
import { GenerateForm } from "@/components/GenerateForm";

export const metadata = { title: "Generate a guide" };

export default function GeneratePage() {
  return (
    <div className="col">
      <h1>Generate a guide</h1>
      <p className="lede">
        Tell us which app your users need to connect. An agent researches it and writes a guide in the same
        four-part format as the library.
      </p>
      <Suspense>
        <GenerateForm />
      </Suspense>
    </div>
  );
}
