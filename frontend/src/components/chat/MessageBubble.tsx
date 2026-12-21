import { motion } from "framer-motion";
import { Phone, Hospital, Siren, Sparkles, Zap } from "lucide-react";
import { fadeUpMessage } from "@/lib/motion";
import { Markdown } from "./Markdown";
import type { ChatMessage } from "@/types";

export function MessageBubble({
  message,
  onSelectOption,
}: {
  message: ChatMessage;
  onSelectOption?: (option: string) => void;
}) {
  const isUser = message.sender === "user" || message.role === "user";
  const rawDate = message.createdAt || message.created_at || Date.now();
  const time = new Date(rawDate).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (isUser) {
    return (
      <motion.div
        variants={fadeUpMessage}
        initial="hidden"
        animate="show"
        className="flex min-w-0 max-w-full justify-end"
      >
        <div className="max-w-[88%] min-w-0 sm:max-w-[78%]">
          <div className="rounded-[22px] rounded-br-md bg-gradient-to-br from-teal-deep to-pulse-cyan px-4 py-3 shadow-[0_10px_30px_-12px_rgb(139_92_246/0.55)]">
            <p className="whitespace-pre-wrap break-words text-[14px] font-medium leading-relaxed text-on-accent">
              {message.content || message.message || ""}
            </p>
          </div>
          <span className="mt-1.5 block text-right font-mono text-[10.5px] text-stone">{time}</span>
        </div>
      </motion.div>
    );
  }

  const red = !!message.isRedFlag;

  return (
    <motion.div
      variants={fadeUpMessage}
      initial="hidden"
      animate="show"
      className="flex min-w-0 max-w-full items-start gap-3"
    >
      <span
        className={[
          "mt-0.5 h-8 w-8 shrink-0",
          red ? "inline-flex items-center justify-center rounded-full bg-clay-alert text-on-accent shadow-[0_0_30px_-4px_#ff6b81]" : "vs-orb",
        ].join(" ")}
      >
        {red ? <Siren className="h-4 w-4 animate-pulse" strokeWidth={2.2} /> : <Sparkles className="h-4 w-4" strokeWidth={2} />}
      </span>

      <div className="min-w-0 max-w-[92%] sm:max-w-[84%]">
        <div
          className={[
            "min-w-0 max-w-full overflow-hidden rounded-[22px] rounded-tl-md px-5 py-4 text-[14px] leading-relaxed text-ink",
            red
              ? "border border-clay-alert/60 bg-clay-alert/10 shadow-[0_0_60px_-18px_#ff6b81]"
              : "vs-card !rounded-[22px] !rounded-tl-md",
          ].join(" ")}
        >
          {red && (
            <div className="mb-3 flex items-center gap-2 rounded-xl bg-clay-alert px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-on-accent">
              <span className="h-2 w-2 animate-ping rounded-full bg-on-accent" />
              Critical clinical emergency alert
            </div>
          )}

          {message.adapter_used && (
            <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-teal-deep/30 bg-teal-deep/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-teal-deep">
              <Zap className="h-3 w-3" strokeWidth={2.2} />
              <span>{message.adapter_used} Adapter</span>
              {message.adapter_explicit && message.adapter_live === false && (
                <span
                  className="font-normal text-stone"
                  title="The adapter server did not respond, so the base MedGemma model answered with this specialty's guidance."
                >
                  (base model fallback)
                </span>
              )}
            </div>
          )}

          <Markdown content={message.content || message.message || ""} />

          {red && (
            <div className="mt-4 space-y-2.5 border-t border-clay-alert/30 pt-3.5">
              <span className="block font-mono text-[11px] font-bold uppercase tracking-wider text-clay-alert">
                Immediate emergency actions
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="tel:911"
                  className="inline-flex items-center gap-2 rounded-full bg-clay-alert px-4 py-2.5 text-xs font-bold text-on-accent shadow-[0_8px_24px_-8px_#ff6b81] transition-transform hover:-translate-y-0.5"
                >
                  <Phone className="h-3.5 w-3.5" strokeWidth={2.4} />
                  Call emergency (911 / 112)
                </a>
                <a
                  href="/find-care"
                  className="vs-btn-ghost !border-clay-alert/40 !text-clay-alert"
                >
                  <Hospital className="h-3.5 w-3.5" strokeWidth={2.2} />
                  Nearest emergency room
                </a>
              </div>
            </div>
          )}

          {message.quickOptions && message.quickOptions.length > 0 && !red && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-hairline pt-3.5">
              {message.quickOptions.map((option, idx) => (
                <button
                  key={idx}
                  onClick={() => onSelectOption?.(option)}
                  className="vs-chip cursor-pointer !px-3.5 !py-1.5 !text-[12.5px] !text-ink hover:!border-teal-deep/60 hover:!bg-teal-deep/10"
                >
                  {option}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="mt-1.5 block pl-1 font-mono text-[10.5px] text-stone">{time}</span>
      </div>
    </motion.div>
  );
}
