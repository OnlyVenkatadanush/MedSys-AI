import { useState } from "react";
import { Plus, PanelLeftClose, PanelLeftOpen, Trash2, Globe, UserRound, MessageSquare } from "lucide-react";
import type { ChatSession } from "@/types";

interface SessionListProps {
  sessions: ChatSession[];
  activeId: string | null;
  open: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => Promise<void>;
  title?: string;
  eyebrow?: string;
}

export function SessionList({
  sessions,
  activeId,
  open,
  onToggle,
  onSelect,
  onNewChat,
  onDelete,
  title = "Ask MedSys",
  eyebrow = "CHAT",
}: SessionListProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDelete(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
    }
  }

  const generalSessions = sessions.filter(
    (s) => !s.is_patient_scoped && (!s.patient_id || s.patient_id === "general"),
  );
  const patientSessions = sessions.filter(
    (s) => s.is_patient_scoped || (s.patient_id && s.patient_id !== "general"),
  );

  function renderSession(session: ChatSession, scoped: boolean) {
    const isActive = session.id === activeId;
    return (
      <div key={session.id} className="group relative flex items-center">
        <button
          type="button"
          onClick={() => onSelect(session.id)}
          className={[
            "relative flex-1 truncate rounded-xl border py-2.5 pl-4 pr-9 text-left text-[13px] transition-all duration-150",
            isActive
              ? "border-teal-deep/30 bg-gradient-to-r from-teal-deep/15 to-pulse-cyan/5 font-semibold text-ink shadow-[0_0_28px_-14px_rgb(52_245_197/0.8)]"
              : "border-transparent text-ink/75 hover:bg-white/5 hover:text-ink",
          ].join(" ")}
        >
          {isActive && (
            <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-teal-deep to-pulse-cyan" />
          )}
          <div className="truncate">{session.title}</div>
          {scoped && session.patient_name && (
            <div className="mt-0.5 truncate font-mono text-[10px] text-stone">
              Patient: {session.patient_name}
            </div>
          )}
        </button>

        <button
          type="button"
          aria-label={`Delete chat: ${session.title}`}
          onClick={(e) => handleDelete(e, session.id)}
          disabled={deletingId === session.id}
          className="absolute right-2 flex h-6 w-6 items-center justify-center rounded-md text-stone opacity-0 transition-all duration-150 hover:text-clay-alert group-hover:opacity-100 disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <aside
      className={[
        "shrink-0 overflow-y-auto border-hairline bg-bg-mist/50 backdrop-blur-xl transition-[width] duration-200",
        open ? "w-full border-b lg:w-[280px] lg:border-b-0 lg:border-r" : "w-full lg:w-[56px] lg:border-r",
      ].join(" ")}
    >
      <div className="p-4 lg:p-5">
        <div className={`mb-5 flex items-start ${open ? "justify-between" : "justify-center"}`}>
          {open && (
            <div>
              <p className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-teal-deep">
                <span className="h-px w-5 bg-gradient-to-r from-teal-deep to-transparent" />
                {eyebrow}
              </p>
              <h1 className="mt-1.5 font-display text-[26px] font-bold leading-none tracking-tight text-ink">
                {title}
              </h1>
            </div>
          )}
          <button
            type="button"
            onClick={onToggle}
            aria-label={open ? "Collapse chat list" : "Expand chat list"}
            aria-expanded={open}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone transition-colors hover:bg-white/5 hover:text-ink"
          >
            {open ? (
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {open && (
          <div className="flex flex-col gap-1.5">
            <button type="button" onClick={onNewChat} className="vs-btn mb-3 w-full !justify-start">
              <Plus className="h-4 w-4" strokeWidth={2.4} />
              New chat
            </button>

            {sessions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-hairline p-5 text-center">
                <MessageSquare className="mx-auto mb-2 h-5 w-5 text-stone/60" strokeWidth={1.5} />
                <p className="font-mono text-[11px] text-stone">No conversations yet.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {generalSessions.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 px-2 pb-1">
                      <Globe className="h-3 w-3 text-stone" strokeWidth={2} />
                      <span className="vs-eyebrow !text-[10px]">General copilot</span>
                    </div>
                    {generalSessions.map((s) => renderSession(s, false))}
                  </div>
                )}

                {patientSessions.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 px-2 pb-1">
                      <UserRound className="h-3 w-3 text-teal-deep" strokeWidth={2} />
                      <span className="vs-eyebrow !text-[10px] !text-teal-deep">Patient isolated</span>
                    </div>
                    {patientSessions.map((s) => renderSession(s, true))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
