import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

export function TypingIndicator({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="vs-orb h-8 w-8 shrink-0 animate-pulse">
        <Sparkles className="h-4 w-4" strokeWidth={2} />
      </span>
      <div className="vs-card !rounded-2xl !rounded-tl-md flex items-center gap-2.5 px-4 py-3">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-2 w-2 rounded-full bg-teal-deep"
              animate={{ opacity: [0.25, 1, 0.25], y: [0, -3, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}
            />
          ))}
        </div>
        {label && <span className="font-mono text-[11px] text-stone">{label}</span>}
      </div>
    </div>
  );
}
