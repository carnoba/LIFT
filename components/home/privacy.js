import { memo } from "react";
import { ArrowUpRight } from "lucide-react";

const GITHUB = "https://github.com/carnoba/L1FT-Rmastered";

const ROWS = [
  {
    label: "On-device",
    title: "Images stay in the browser",
    copy: "MediaPipe WASM runs the landmark model locally. No image is sent to L1FT for analysis.",
  },
  {
    label: "Your storage",
    title: "Account or browser, your choice",
    copy: "Saved scans go to your own Firebase account when signed in, or localStorage as a guest. Delete anything from the Gallery.",
  },
  {
    label: "Open data",
    title: "Plain JSON, MCP-ready",
    copy: "A personal /api/context endpoint exposes scan stats so Claude Code, OpenCode or Cursor can read them and push routines back.",
  },
  {
    label: "BYOK",
    title: "Bring your own agent",
    copy: "API keys stay in this browser. L1FT never proxies them, and there is no built-in chat to lock you in.",
  },
];

function Privacy() {
  return (
    <section id="privacy" className="w-full max-w-6xl mx-auto px-1 md:px-4 mt-28 md:mt-40 scroll-mt-24">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 border-t border-line pt-12">
        <div className="lg:col-span-5">
          <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-4">Privacy &amp; architecture</p>
          <h2 className="font-display text-3xl md:text-5xl text-ink tracking-[-0.02em] leading-[1.02]">
            Private by architecture, not by promise.
          </h2>
          <p className="text-ink-soft text-base leading-relaxed mt-6 max-w-md">
            L1FT is a small open-source tool: local vision, explicit data, and no
            account requirement. Read the code, self-host it, or extend it with
            your own agent.
          </p>
          <a
            href={GITHUB}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 mt-8 font-mono text-sm uppercase tracking-[0.06em] text-ink border-b border-ink/20 pb-1 hover:border-bronze hover:text-bronze transition-colors"
          >
            github.com/carnoba/L1FT-Rmastered <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="lg:col-span-7">
          <div className="bg-card border border-line rounded-2xl divide-y divide-line">
            {ROWS.map((row) => (
              <div key={row.label} className="grid grid-cols-[auto_1fr] gap-5 md:gap-8 p-5 md:p-7">
                <span className="font-mono text-sm uppercase tracking-[0.06em] text-bronze pt-0.5 min-w-[72px]">{row.label}</span>
                <div>
                  <h3 className="text-base font-medium text-ink">{row.title}</h3>
                  <p className="text-sm text-ink-soft mt-1.5 leading-relaxed max-w-xl">{row.copy}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default memo(Privacy);
