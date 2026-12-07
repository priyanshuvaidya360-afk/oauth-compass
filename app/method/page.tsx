// How guides are checked — the pipeline, the difficulty rules, and what each evidence label means.
import { ArrowRight, Code2, FileSearch, Gauge, PenLine, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { EVIDENCE, host } from "@/lib/labels";
import { listGuides } from "@/lib/guides";
import type { Evidence } from "@/lib/schema";
import { Badge, DataTable, SectionHead } from "@/components/ui";
import { EvidenceChip } from "@/components/interactive";

export const metadata = { title: "How guides are checked" };

const ORDER: Evidence[] = ["Tested", "Sourced", "Uncertain", "Estimate", "ToTest"];

const FLOW: { icon: ReactNode; name: string; text: string }[] = [
  { icon: <FileSearch size={16} />, name: "Researcher", text: "Reads only the provider’s official docs and answers a 12-question checklist, quoting the page for every fact." },
  { icon: <Code2 size={16} />, name: "Quote check", text: "Code, not AI: any quote that isn’t really on the cited page is thrown away." },
  { icon: <PenLine size={16} />, name: "Writer", text: "Arranges the surviving facts into the guide. It cites fact IDs and can’t add new facts." },
  { icon: <ShieldCheck size={16} />, name: "Verifier", text: "A separate AI call (a different model family when the free quota allows) checks each quote supports its claim, and code runs safe tests against the provider." },
  { icon: <Gauge size={16} />, name: "Rules", text: "Difficulty comes from fixed rules over the checklist signals — never an AI’s opinion." },
];

export default async function MethodPage() {
  const corrections = (await listGuides()).flatMap((g) => g.corrections.map((c) => ({ ...c, guide: g })));
  return (
    <div style={{ maxWidth: 980 }}>
      <div className="ph">
        <div>
          <h1>How guides are checked</h1>
          <p className="sub">Every claim says where it came from, so you know exactly what to double-check before you build on it.</p>
        </div>
        <Link className="btn" href="/generate"><Sparkles size={14} /> Try the agent</Link>
      </div>

      <section>
        <SectionHead title="The pipeline" count="3 agents · 4 AI calls · 1 code check" />
        <div className="flow">
          {FLOW.map((f, i) => (
            <div key={f.name}>
              <span className="k">{f.icon}{f.name}{i < FLOW.length - 1 && <ArrowRight size={14} className="t3" style={{ marginLeft: "auto" }} />}</span>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="sec">
        <SectionHead title="Evidence labels" count="click a label to see an example popover" />
        <DataTable
          cols={["Label", "What it means"]}
          widths={["24%", undefined]}
          rows={ORDER.map((k) => [
            <EvidenceChip key="c" ev={k} quote={k === "Sourced" ? "Any user can authorize your app as soon as it is created." : undefined} />,
            <span key="m" className="t2">{EVIDENCE[k].meaning}</span>,
          ])}
        />
      </section>

      <section className="sec">
        <SectionHead title="Difficulty rules" count="fixed rules, applied by code" />
        <DataTable
          cols={["Level", "Any one of these", "Example"]}
          widths={["14%", undefined, "22%"]}
          rows={[
            [<Badge key="b" tone="red">Hard</Badge>, <span key="t" className="t2">A paid plan or a partner program you must be accepted into · credentials only on request · a security assessment to launch · a provider wait over 2 weeks for a required approval</span>, "Google Drive (restricted scopes)"],
            [<Badge key="b" tone="amb">Moderate</Badge>, <span key="t" className="t2">A required provider review · separate approval for the scopes an agent needs · a user cap or unverified-app warning before approval · lower limits until approval · a 1-day to 2-week wait</span>, "Webflow"],
            [<Badge key="b" tone="grn">Easy</Badge>, <span key="t" className="t2">None of the above: self-serve registration and no required approval before users can connect</span>, "GitHub, Slack"],
          ]}
        />
        <p className="sm t3" style={{ marginTop: 8 }}>
          Only requirements for every app count. Optional marketplace listings, per-customer admin approval and regions are shown in the guide but don’t change difficulty. A signal the docs don’t confirm never raises difficulty; it is listed as “Couldn’t confirm”.
        </p>
      </section>

      <section className="sec">
        <SectionHead title="What we learned along the way" />
        <ul className="bul">
          <li><b>The wait varies far more than the work.</b> Every app here takes hours to get working; the gap is in approval — none for GitHub, Marketplace-only for Slack, required for Webflow, possibly months for Google Drive.</li>
          <li><b>Notion contradicts itself</b> on whether review is needed, so the guide says so and makes finding out step one.</li>
          <li><b>Slack’s current docs</b> live on docs.slack.dev.</li>
          <li><b>Couldn’t test</b> GitHub’s authorize page (it blocks automated requests) or anything that needs an account.</li>
        </ul>
      </section>

      {corrections.length > 0 && (
        <section className="sec">
          <SectionHead title="Corrections" count="claims we found wrong and fixed" />
          <DataTable
            cols={["Guide", "What we said", "What's right", "Result"]}
            widths={["14%", undefined, undefined, "1%"]}
            rows={corrections.map((c) => [
              <Link key="g" href={`/guide/${c.guide.id}`}>{c.guide.name}</Link>,
              <span key="w" className="t2">{c.was}</span>,
              <span key="n">
                {c.now}{" "}
                <a href={c.source} target="_blank" rel="noopener noreferrer" className="xs">{host(c.source)}<span className="sr"> (opens in a new tab)</span></a>
                <span className="t3 xs"> · {c.at}</span>
              </span>,
              <Badge key="r" tone="grn">Corrected</Badge>,
            ])}
          />
        </section>
      )}

      <section className="sec">
        <SectionHead title="Limits" />
        <div className="prose">
          <p>
            Hand-checked guides were researched on Dec 6, 2026 by reading each provider’s OAuth, scope and app-review pages
            and probing their OAuth endpoints. <b>No provider accounts were used</b>, so no app was actually registered or
            submitted, and a person hasn’t reviewed the AI-researched guides line by line.
          </p>
          <p>
            Guides written by the agent are always labelled AI-researched, links are shown only if they’re https, and
            anything the docs didn’t state clearly is marked “Not yet confirmed” and listed under “To confirm”.
          </p>
        </div>
      </section>
    </div>
  );
}
