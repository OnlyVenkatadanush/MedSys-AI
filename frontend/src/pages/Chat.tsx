import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { TypingIndicator } from "@/components/chat/TypingIndicator";
import { Composer } from "@/components/chat/Composer";
import { SourcesPanel } from "@/components/chat/SourcesPanel";
import { SourceModal } from "@/components/SourceModal";
import { SessionList } from "@/components/chat/SessionList";
import { ModelIndicator, type ModelOption } from "@/components/chat/ModelIndicator";
import { staggerContainer, riseIn, riseInReduced } from "@/lib/motion";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import {
  createChatSession,
  deleteChatSession,
  getModelStatus,
  getSessionMessages,
  listChatSessions,
  sendSessionMessage,
  setSessionSources,
} from "@/services/chat";
import { fetchAssignedPatients, sendDoctorCopilotQuery } from "@/services/clinicalService";
import { listMyData } from "@/services/mydata";
import { ApiError } from "@/services/client";
import { User, Pill, Stethoscope, FileText, FlaskConical, Activity, HeartPulse, ClipboardList, Sparkles, ShieldAlert, Globe } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ChatMessage, ChatSession, ChatSource, DoctorPatientAssignment, ModelStatus } from "@/types";

function describeSendError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return "Your session may have expired — refresh the page and try again.";
    }
    if (err.status) {
      const reason = err.detail ? `: ${err.detail}` : "";
      return `Couldn't get a reply — the backend returned an error (${err.status})${reason}.`;
    }
  }
  return "Couldn't get a reply — the backend may be unreachable. Check it's running, then try again.";
}

interface Suggestion {
  icon: LucideIcon;
  title: string;
  text: string;
  prompt: string;
}

const DOCTOR_SUGGESTIONS: Suggestion[] = [
  { icon: Pill, title: "Drug interaction check", text: "Check drug-drug interactions against active prescriptions.", prompt: "Drug Interaction Safety Check" },
  { icon: FlaskConical, title: "Lab intelligence & trends", text: "Summarise recent labs and highlight abnormal values.", prompt: "Lab Intelligence & Trends" },
  { icon: FileText, title: "Draft discharge note", text: "Turn clinical notes into plain-English patient instructions.", prompt: "Draft Patient Discharge Note" },
  { icon: ClipboardList, title: "Guideline lookup", text: "Review evidence-based screening guidelines for this age or condition.", prompt: "Clinical Guidelines Lookup" },
];

const PATIENT_SUGGESTIONS: Suggestion[] = [
  { icon: Activity, title: "Log how I'm feeling", text: "Describe a symptom and I'll remember it and watch for patterns.", prompt: "I'd like to log a symptom I've been having." },
  { icon: FileText, title: "Explain my report", text: "Pick a document with the paperclip and I'll walk you through it.", prompt: "Can you explain my latest report in simple terms?" },
  { icon: Pill, title: "Check my medications", text: "Ask about side effects, timing or interactions.", prompt: "Can you review my current medications for interactions?" },
  { icon: Stethoscope, title: "Should I see a doctor?", text: "Get a clear steer on how urgent your symptoms are.", prompt: "Based on my symptoms, should I see a doctor?" },
];

export interface ChatProps {
  title?: string;
  eyebrow?: string;
  doctorMode?: boolean;
}

export default function Chat({
  title = "Ask MedSys",
  eyebrow = "CHAT",
  doctorMode = false,
}: ChatProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [allSources, setAllSources] = useState<ChatSource[]>([]);
  const [modelStatus, setModelStatus] = useState<ModelStatus | null>(null);
  const [sessionPanelOpen, setSessionPanelOpen] = useState(true);
  const [sourcesPanelOpen, setSourcesPanelOpen] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendingDeepSearch, setSendingDeepSearch] = useState(false);
  const [isModelSwitching, setIsModelSwitching] = useState(false);
  const [activeSpecialty, setActiveSpecialty] = useState<string>("General Medicine");
  const [sendError, setSendError] = useState<string | null>(null);
  const [openSource, setOpenSource] = useState<ChatSource | null>(null);
  const [assignedPatients, setAssignedPatients] = useState<DoctorPatientAssignment[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<string>("general");

  const scrollRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);
  const reduced = useReducedMotion();
  const item = reduced ? riseInReduced : riseIn;

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;
  const selectedSourceIds = activeSession?.sourceIds ?? [];
  const groundedSources = useMemo(
    () => allSources.filter((s) => selectedSourceIds.includes(s.id)),
    [allSources, selectedSourceIds],
  );

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    listMyData().then(setAllSources).catch((err) => console.error("Failed to load sources", err));
    getModelStatus().then(setModelStatus).catch((err) => console.error("Failed to load model status", err));
    refreshSessions(undefined, true).catch((err) => console.error("Failed to load chat sessions", err));
    if (doctorMode) {
      fetchAssignedPatients()
        .then((patients) => {
          setAssignedPatients(patients);
        })
        .catch((err) => console.error("Failed to load assigned patients", err));
    }
  }, []);

  useEffect(() => {
    if (!activeSessionId) return;
    setSendError(null);
    getSessionMessages(activeSessionId)
      .then(setMessages)
      .catch((err) => console.error("Failed to load session messages", err));
  }, [activeSessionId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  async function refreshSessions(targetPatientId?: string, selectFirst = false) {
    const pId = typeof targetPatientId === "string" ? targetPatientId : (selectedPatient || "general");
    const list = await listChatSessions(pId);
    if (list.length === 0) {
      const created = await createChatSession(pId);
      setSessions([created]);
      setActiveSessionId(created.id);
      return;
    }
    setSessions(list);
    if (selectFirst || !activeSessionId) setActiveSessionId(list[0].id);
  }

  async function handleNewChat() {
    try {
      const created = await createChatSession(selectedPatient || "general");
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
      setMessages([]);
    } catch (err) {
      console.error("Failed to create chat session", err);
    }
  }

  async function handleDeleteSession(id: string) {
    try {
      await deleteChatSession(id);
    } catch (err) {
      console.error("Failed to delete chat session", err);
      return;
    }
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (activeSessionId === id) {
        if (remaining.length > 0) {
          setActiveSessionId(remaining[0].id);
          setMessages([]);
        } else {
          createChatSession(selectedPatient || "general")
            .then((created) => {
              setSessions([created]);
              setActiveSessionId(created.id);
              setMessages([]);
            })
            .catch((err) => console.error("Failed to create replacement chat session", err));
        }
      }
      return remaining;
    });
  }

  async function handleSend(content: string, deepSearch: boolean, images?: string[]) {
    if (isModelSwitching) return;

    let currentSessionId = activeSessionId;
    if (!currentSessionId) {
      try {
        const created = await createChatSession(selectedPatient || "general");
        setSessions([created]);
        setActiveSessionId(created.id);
        currentSessionId = created.id;
      } catch (err) {
        console.error("Failed to auto-create session on send", err);
        setSendError("Failed to start chat session. Please try again.");
        return;
      }
    }

    const userMessage: ChatMessage = {
      id: `local-${Date.now()}`,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setSending(true);
    setSendingDeepSearch(deepSearch);
    setSendError(null);

    try {
      const reply = await sendSessionMessage(currentSessionId, content, deepSearch, images, activeSpecialty);
      setMessages((prev) => [...prev, reply]);
      await Promise.all([refreshSessions(selectedPatient, false), listMyData().then(setAllSources)]);
    } catch (err) {
      setSendError(describeSendError(err));
    } finally {
      setSending(false);
      setSendingDeepSearch(false);
    }
  }

  async function handleToggleSource(sourceId: string) {
    if (!activeSessionId) return;
    const next = selectedSourceIds.includes(sourceId)
      ? selectedSourceIds.filter((id) => id !== sourceId)
      : [...selectedSourceIds, sourceId];
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSessionId ? { ...s, sourceIds: next } : s)),
    );
    try {
      await setSessionSources(activeSessionId, next);
    } catch (err) {
      console.error("Failed to update session sources", err);
    }
  }

  const suggestions = doctorMode ? DOCTOR_SUGGESTIONS : PATIENT_SUGGESTIONS;
  const generalMode = selectedPatient === "general" || !selectedPatient;

  return (
    <div className="relative flex h-[calc(100dvh-4rem)] max-w-full flex-col overflow-hidden bg-bg-mist font-sans text-ink">
      {/* ambient glow */}
      <div className="pointer-events-none absolute -top-32 left-1/3 h-80 w-[40rem] rounded-full bg-teal-deep/10 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-40 right-10 h-72 w-[34rem] rounded-full bg-pulse-cyan/10 blur-3xl" aria-hidden="true" />

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden lg:flex-row">
        {/* Left: sessions */}
        <SessionList
          sessions={sessions}
          activeId={activeSessionId}
          open={sessionPanelOpen}
          onToggle={() => setSessionPanelOpen((v) => !v)}
          onSelect={setActiveSessionId}
          onNewChat={handleNewChat}
          onDelete={handleDeleteSession}
          title={title}
          eyebrow={eyebrow}
        />

        {/* Center: conversation */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden">
          {/* Top bar */}
          <div className="relative z-30 flex min-h-[64px] w-full shrink-0 items-center justify-between gap-3 border-b border-hairline bg-bg-mist/60 px-5 py-3 backdrop-blur-xl">
            {doctorMode ? (
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="vs-orb h-9 w-9 shrink-0">
                  <User className="h-4 w-4" strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <p className="vs-eyebrow !text-[10px]">Context</p>
                  <select
                    value={selectedPatient}
                    onChange={(e) => {
                      const newPId = e.target.value;
                      setSelectedPatient(newPId);
                      refreshSessions(newPId, true);
                    }}
                    className="max-w-full cursor-pointer rounded-lg border border-hairline bg-surface-card px-2.5 py-1 font-mono text-xs font-semibold text-ink focus:border-teal-deep focus:outline-none"
                  >
                    <option value="general">General Doctor Assistant</option>
                    {assignedPatients.map((p) => (
                      <option key={p.patient_id} value={p.patient_id}>
                        {p.patient_name} ({p.patient_id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="vs-orb h-9 w-9 shrink-0">
                  <HeartPulse className="h-4 w-4" strokeWidth={2.2} />
                </span>
                <div>
                  <p className="font-display text-[15px] font-semibold leading-tight text-ink">AI Clinical Companion</p>
                  <p className="flex items-center gap-1.5 font-mono text-[10.5px] text-stone">
                    <span className="h-1.5 w-1.5 rounded-full bg-teal-deep shadow-[0_0_8px_#8b5cf6]" />
                    Grounded on your records
                  </p>
                </div>
              </div>
            )}

            <div className="ml-auto flex shrink-0 items-center justify-end">
              <ModelIndicator
                status={modelStatus}
                onSwitchingChange={setIsModelSwitching}
                onModelChange={(model: ModelOption) => setActiveSpecialty(model.specialty)}
              />
            </div>
          </div>

          {/* Message feed */}
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-8 sm:px-8">
            <motion.div
              className="mx-auto flex w-full max-w-[1500px] flex-col gap-6"
              variants={staggerContainer(0.06)}
              initial="hidden"
              animate="show"
            >
              {messages.length === 0 && !sending && (
                <div className="flex flex-col items-center space-y-8 py-8 text-center sm:py-14">
                  <div className="space-y-4">
                    <span className="vs-orb mx-auto h-16 w-16">
                      <Sparkles className="h-7 w-7" strokeWidth={1.8} />
                    </span>
                    <h2 className="font-display text-[34px] font-bold leading-[1.1] tracking-tight text-ink sm:text-[46px]">
                      {doctorMode ? (
                        <>How can I assist your <span className="text-pulse">clinical practice</span> today?</>
                      ) : (
                        <>How are you <span className="text-pulse">feeling</span> today?</>
                      )}
                    </h2>
                    <p className="mx-auto max-w-lg text-[14px] leading-relaxed text-stone">
                      {doctorMode
                        ? generalMode
                          ? "General medical assistant mode — ask about research, drug dosing, or clinical guidelines."
                          : `Locked into patient ${selectedPatient} context — ask about lab trends, interactions, or discharge notes.`
                        : "Describe symptoms, ask about your reports, or check a medication. I'll remember what matters and flag anything urgent."}
                    </p>
                    {doctorMode && !generalMode && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-deep/30 bg-teal-deep/10 px-3 py-1 font-mono text-[11px] font-semibold text-teal-deep">
                        <ShieldAlert className="h-3 w-3" /> Patient-isolated session
                      </span>
                    )}
                    {doctorMode && generalMode && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-3 py-1 font-mono text-[11px] text-stone">
                        <Globe className="h-3 w-3" /> General mode
                      </span>
                    )}
                  </div>

                  <div className="grid w-full max-w-5xl grid-cols-1 gap-3 text-left sm:grid-cols-2">
                    {suggestions.map((chip) => (
                      <button
                        key={chip.title}
                        onClick={() => handleSend(chip.prompt, false)}
                        className="vs-card group flex items-start gap-3.5 !rounded-2xl p-4 transition-all duration-150 hover:-translate-y-0.5 hover:!border-teal-deep/50"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-deep/10 text-teal-deep transition-colors group-hover:bg-teal-deep group-hover:text-on-accent">
                          <chip.icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-display text-[14px] font-semibold text-ink">{chip.title}</span>
                          <span className="mt-0.5 block text-[12px] leading-relaxed text-stone">{chip.text}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((message) => (
                <motion.div key={message.id} variants={item}>
                  <MessageBubble message={message} onSelectOption={(opt) => handleSend(opt, false)} />
                </motion.div>
              ))}

              {sending && <TypingIndicator label={sendingDeepSearch ? "Searching the web…" : undefined} />}
            </motion.div>
          </div>

          {/* Composer */}
          <div className="shrink-0 bg-gradient-to-t from-bg-mist via-bg-mist/90 to-transparent px-5 pb-4 pt-2 sm:px-8">
            <div className="mx-auto w-full max-w-[1500px]">
              {isModelSwitching && (
                <p className="mb-2 text-center font-mono text-xs text-status-moderate">
                  Model transition in progress — loading Ollama weights into VRAM...
                </p>
              )}
              {sendError && (
                <p className="mb-2 rounded-xl border border-clay-alert/30 bg-clay-alert/10 px-3 py-2 text-center text-xs font-medium text-clay-alert">
                  {sendError}
                </p>
              )}
              <Composer
                onSend={handleSend}
                availableSources={allSources}
                selectedSourceIds={selectedSourceIds}
                onToggleSource={handleToggleSource}
                disabled={sending || isModelSwitching}
              />
              <p className="mt-2.5 text-center font-mono text-[10.5px] text-stone/70">
                MedSys AI can make mistakes. In an emergency, call your local emergency number.
              </p>
            </div>
          </div>
        </div>

        {/* Right: grounded sources */}
        <SourcesPanel
          sources={groundedSources}
          open={sourcesPanelOpen}
          onToggle={() => setSourcesPanelOpen((v) => !v)}
          onOpenSource={setOpenSource}
        />
      </div>

      <SourceModal source={openSource} onClose={() => setOpenSource(null)} />
    </div>
  );
}
