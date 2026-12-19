import { PanelRightClose, PanelRightOpen, ShieldCheck } from "lucide-react";
import { KIND_ICON } from "@/lib/sourceKinds";
import type { ChatSource } from "@/types";

interface SourcesPanelProps {
  sources: ChatSource[];
  open: boolean;
  onToggle: () => void;
  onOpenSource: (source: ChatSource) => void;
}

export function SourcesPanel({ sources, open, onToggle, onOpenSource }: SourcesPanelProps) {
  return (
    <aside
      className={[
        "shrink-0 overflow-y-auto border-hairline bg-bg-mist/50 backdrop-blur-xl transition-[width] duration-200",
        open ? "w-full border-t lg:w-[300px] lg:border-t-0 lg:border-l" : "w-full lg:w-[56px] lg:border-l",
      ].join(" ")}
    >
      <div className="p-4 lg:p-5">
        <div className={`mb-4 flex items-center ${open ? "justify-between" : "justify-center"}`}>
          {open && (
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-deep" strokeWidth={1.9} />
              <p className="vs-eyebrow !text-ink/80">Grounded on</p>
              <span className="rounded-full bg-teal-deep/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-deep">
                {sources.length}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onToggle}
            aria-label={open ? "Collapse sources panel" : "Expand sources panel"}
            aria-expanded={open}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone transition-colors hover:bg-white/5 hover:text-ink"
          >
            {open ? (
              <PanelRightClose className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <PanelRightOpen className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {open && (
          <div className="flex flex-col gap-3">
            {sources.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-hairline p-5 text-center">
                <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-stone/60" strokeWidth={1.5} />
                <p className="text-[12.5px] leading-relaxed text-stone">
                  Nothing grounding this conversation. Use the paperclip to pick records from My Data, or ask something that needs a web search.
                </p>
              </div>
            ) : (
              sources.map((source) => {
                const Icon = KIND_ICON[source.kind];
                return (
                  <button
                    key={source.id}
                    type="button"
                    onClick={() => onOpenSource(source)}
                    className="vs-card group !rounded-2xl p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:!border-teal-deep/50"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-deep/10 text-teal-deep">
                        <Icon className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-ink">{source.title}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-stone">{source.uploadedAt}</p>
                      </div>
                    </div>
                    <p className="mt-2.5 line-clamp-3 text-[12px] leading-relaxed text-ink/70">
                      {source.excerpt}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
