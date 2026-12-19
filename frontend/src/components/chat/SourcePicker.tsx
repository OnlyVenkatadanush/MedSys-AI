import { Link } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import { KIND_ICON } from "@/lib/sourceKinds";
import type { ChatSource } from "@/types";

interface SourcePickerProps {
  sources: ChatSource[];
  selectedIds: string[];
  onToggle: (id: string) => void;
}

export function SourcePicker({ sources, selectedIds, onToggle }: SourcePickerProps) {
  return (
    <div className="vs-card absolute bottom-full left-0 z-30 mb-3 w-[320px] max-w-[80vw] overflow-hidden !bg-surface-card shadow-[0_30px_70px_-20px_rgb(0,0,0,0.9)]">
      <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
        <p className="vs-eyebrow">Ground this chat on</p>
        <span className="rounded-full bg-teal-deep/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-deep">
          {selectedIds.length} selected
        </span>
      </div>

      <div className="max-h-64 overflow-y-auto p-2">
        {sources.length === 0 ? (
          <p className="px-2 py-6 text-center text-[12.5px] text-stone">
            No documents yet — add some in My Data.
          </p>
        ) : (
          sources.map((source) => {
            const Icon = KIND_ICON[source.kind];
            const selected = selectedIds.includes(source.id);
            return (
              <button
                key={source.id}
                type="button"
                onClick={() => onToggle(source.id)}
                aria-pressed={selected}
                className={[
                  "flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-left transition-all duration-150",
                  selected
                    ? "border-teal-deep/40 bg-teal-deep/10"
                    : "border-transparent hover:bg-white/5",
                ].join(" ")}
              >
                <span
                  className={[
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                    selected
                      ? "border-transparent bg-gradient-to-br from-teal-deep to-pulse-cyan text-on-accent"
                      : "border-hairline text-transparent",
                  ].join(" ")}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                <Icon className="h-4 w-4 shrink-0 text-teal-deep" strokeWidth={1.75} />
                <span className="truncate text-[13px] text-ink/90">{source.title}</span>
              </button>
            );
          })
        )}
      </div>

      <Link
        to="/mydata"
        className="flex items-center gap-1.5 border-t border-hairline bg-white/[0.02] px-4 py-3 text-[12px] font-medium text-teal-deep transition-colors hover:bg-white/5"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2} />
        Add more in My Data
      </Link>
    </div>
  );
}
