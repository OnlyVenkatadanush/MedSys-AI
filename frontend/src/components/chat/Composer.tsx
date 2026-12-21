import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Paperclip, ArrowUp, Globe, Mic, Square, Loader2, Image as ImageIcon, X, AtSign, Zap } from "lucide-react";
import { transcribeAudio } from "@/services/chat";
import { SourcePicker } from "./SourcePicker";
import { detectAdapter, matchAdapters, stripAdapterTags } from "./adapters";
import type { AdapterOption } from "./adapters";
import type { ChatSource } from "@/types";

interface ComposerProps {
  onSend: (content: string, deepSearch: boolean, images?: string[]) => void;
  availableSources: ChatSource[];
  selectedSourceIds: string[];
  onToggleSource: (id: string) => void;
  disabled?: boolean;
}

export function Composer({
  onSend,
  availableSources,
  selectedSourceIds,
  onToggleSource,
  disabled,
}: ComposerProps) {
  const [value, setValue] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deepSearch, setDeepSearch] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedImageName, setAttachedImageName] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState(0);
  const [menuIndex, setMenuIndex] = useState(0);
  const [menuDismissed, setMenuDismissed] = useState(false);

  // The "@word" being typed right before the caret, if any.
  const mention = /(^|\s)@([a-zA-Z0-9_]*)$/.exec(value.slice(0, caret));
  const menuItems: AdapterOption[] = mention && !menuDismissed ? matchAdapters(mention[2]) : [];
  const menuOpen = menuItems.length > 0;
  const selectedAdapter = detectAdapter(value);

  function pickAdapter(adapter: AdapterOption) {
    if (!mention) return;
    const start = caret - mention[2].length - 1; // index of the "@"
    const before = value.slice(0, start);
    const after = value.slice(caret).replace(/^\S*/, ""); // drop the rest of a half-typed word
    const next = `${before}@${adapter.tag} ${after.replace(/^\s+/, "")}`;
    const nextCaret = before.length + adapter.tag.length + 2;
    setValue(next);
    setCaret(nextCaret);
    setMenuIndex(0);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(nextCaret, nextCaret);
    });
  }

  function clearAdapter() {
    setValue(stripAdapterTags(value));
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  useEffect(() => {
    if (!pickerOpen) return;
    function handleClick(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [pickerOpen]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachedImageName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        // Strip data:image/...;base64, prefix for Ollama payload compatibility
        const base64Data = result.includes(",") ? result.split(",")[1] : result;
        setAttachedImage(base64Data);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    if ((!trimmed && !attachedImage) || disabled) return;
    const finalContent = trimmed || (attachedImageName ? `[Attached Image: ${attachedImageName}]` : "Analyze this image");
    onSend(finalContent, deepSearch, attachedImage ? [attachedImage] : undefined);
    setValue("");
    setAttachedImage(null);
    setAttachedImageName(null);
    setDeepSearch(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleMicClick() {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setTranscribing(true);
        try {
          const text = await transcribeAudio(blob);
          setValue((prev) => (prev ? `${prev} ${text}` : text));
        } catch {
          setMicError("Couldn't transcribe that — try again.");
        } finally {
          setTranscribing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setMicError("Microphone access was denied.");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="relative flex flex-col gap-2">
      {micError && <p className="text-[12px] text-clay-alert">{micError}</p>}

      {/* Selected adapter banner */}
      {selectedAdapter && (
        <div className="flex items-center gap-2 self-start rounded-xl border border-teal-deep/40 bg-teal-deep/10 px-3 py-1.5 font-mono text-[12px] text-teal-deep">
          <Zap className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
          <span className="font-semibold">{selectedAdapter.label} adapter selected</span>
          <span className="hidden text-stone sm:inline">- this reply will come from @{selectedAdapter.tag}</span>
          <button
            type="button"
            onClick={clearAdapter}
            aria-label="Remove adapter"
            className="ml-1 flex h-4 w-4 items-center justify-center rounded-full text-stone hover:bg-white/5 hover:text-ink"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* @ autocomplete menu */}
      {menuOpen && (
        <div
          role="listbox"
          aria-label="Choose a domain adapter"
          className="vs-card absolute bottom-full left-0 z-40 mb-2 w-full max-w-sm overflow-hidden p-1.5 shadow-xl backdrop-blur-md"
        >
          <p className="flex items-center gap-1.5 px-2.5 pb-1 pt-1 font-mono text-[10px] uppercase tracking-wider text-stone">
            <AtSign className="h-3 w-3" /> Domain adapters
          </p>
          {menuItems.map((a, i) => (
            <button
              key={a.key}
              type="button"
              role="option"
              aria-selected={i === menuIndex}
              onMouseDown={(e) => {
                e.preventDefault(); // keep focus in the textarea
                pickAdapter(a);
              }}
              onMouseEnter={() => setMenuIndex(i)}
              className={[
                "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                i === menuIndex ? "bg-teal-deep/15" : "hover:bg-white/5",
              ].join(" ")}
            >
              <span className="font-mono text-[13px] font-semibold text-teal-deep">@{a.tag}</span>
              <span className="min-w-0 flex-1 truncate text-[11.5px] text-stone">{a.description}</span>
            </button>
          ))}
        </div>
      )}

      {/* Image Preview Attachment Badge */}
      {attachedImage && (
        <div className="flex items-center gap-2 self-start rounded-xl border border-teal-deep/30 bg-teal-deep/10 px-3 py-1.5 font-mono text-[12px] text-teal-deep shadow-2xs">
          <ImageIcon className="h-4 w-4 shrink-0" />
          <span className="truncate max-w-[200px] font-medium">{attachedImageName || "Attached Image"}</span>
          <button
            type="button"
            onClick={() => {
              setAttachedImage(null);
              setAttachedImageName(null);
              if (fileInputRef.current) fileInputRef.current.value = "";
            }}
            className="ml-1 flex h-4 w-4 items-center justify-center rounded-full text-stone hover:bg-white/5 hover:text-ink"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Floating Pill Input Bar */}
      <div className="flex items-center gap-2 rounded-[28px] border border-hairline bg-surface-card/80 px-3 py-2 shadow-[0_24px_60px_-24px_rgb(0,0,0,0.9)] backdrop-blur-xl transition-all focus-within:border-teal-deep/60 focus-within:shadow-[0_0_0_4px_rgb(139_92_246/0.10),0_24px_60px_-24px_rgb(0,0,0,0.9)]">
        <input
          type="file"
          accept="image/*"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Paperclip Source Picker */}
        <div className="relative shrink-0" ref={pickerRef}>
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            aria-expanded={pickerOpen}
            aria-label="Choose documents to ground this chat on"
            className={[
              "flex h-8 w-8 items-center justify-center rounded-full transition-colors",
              selectedSourceIds.length > 0
                ? "bg-gradient-to-r from-teal-deep to-pulse-cyan text-on-accent"
                : "text-stone hover:bg-white/5 hover:text-ink",
            ].join(" ")}
          >
            <Paperclip className="h-4 w-4" strokeWidth={2} />
          </button>
          {pickerOpen && (
            <SourcePicker
              sources={availableSources}
              selectedIds={selectedSourceIds}
              onToggle={onToggleSource}
            />
          )}
        </div>

        {/* Deep Search Toggle */}
        <button
          type="button"
          onClick={() => setDeepSearch((v) => !v)}
          aria-pressed={deepSearch}
          title="Deep search — search and read the web for this question"
          className={[
            "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-all cursor-pointer",
            deepSearch
              ? "bg-gradient-to-r from-teal-deep to-pulse-cyan text-on-accent border-transparent shadow-[0_6px_18px_-6px_rgb(139_92_246/0.7)]"
              : "bg-white/[0.03] text-stone border-hairline hover:border-stone hover:text-ink",
          ].join(" ")}
        >
          <Globe className="h-3.5 w-3.5" strokeWidth={2} />
          <span className="hidden sm:inline">Deep search</span>
        </button>

        {/* Image Attachment Button */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Attach medical scan / image"
          className={[
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
            attachedImage
              ? "bg-gradient-to-r from-teal-deep to-pulse-cyan text-on-accent"
              : "text-stone hover:bg-white/5 hover:text-ink",
          ].join(" ")}
        >
          <ImageIcon className="h-4 w-4" strokeWidth={1.75} />
        </button>

        {/* Text Input */}
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setCaret(e.target.selectionStart ?? e.target.value.length);
            setMenuIndex(0);
            setMenuDismissed(false);
          }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
          onKeyDown={(e) => {
            if (menuOpen) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setMenuIndex((i) => (i + 1) % menuItems.length);
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setMenuIndex((i) => (i - 1 + menuItems.length) % menuItems.length);
                return;
              }
              if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                pickAdapter(menuItems[Math.min(menuIndex, menuItems.length - 1)]);
                return;
              }
              if (e.key === "Escape") {
                e.preventDefault();
                setMenuDismissed(true);
                return;
              }
            }
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
          placeholder={
            transcribing
              ? "Transcribing voice…"
              : attachedImage
              ? "Ask about this image…"
              : "Message MedSys… type @ to pick an adapter"
          }
          disabled={transcribing}
          className="max-h-28 flex-1 resize-none bg-transparent px-1 py-2 text-[14.5px] text-ink placeholder:text-stone/70 focus:outline-none disabled:opacity-60 font-sans"
        />

        {/* Voice Recording Button */}
        <button
          type="button"
          onClick={handleMicClick}
          disabled={transcribing}
          aria-pressed={recording}
          aria-label={recording ? "Stop recording" : "Record voice message"}
          className={[
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50",
            recording
              ? "animate-pulse bg-clay-alert text-on-accent shadow-[0_0_20px_-2px_#ff6b81]"
              : "text-stone hover:bg-white/5 hover:text-ink",
          ].join(" ")}
        >
          {transcribing ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
          ) : recording ? (
            <Square className="h-3.5 w-3.5" strokeWidth={2} fill="currentColor" />
          ) : (
            <Mic className="h-4 w-4" strokeWidth={2} />
          )}
        </button>

        {/* Send Button */}
        <button
          type="submit"
          disabled={(!value.trim() && !attachedImage) || disabled}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-deep to-pulse-cyan text-on-accent shadow-[0_8px_24px_-6px_rgb(139_92_246/0.7)] transition-all hover:scale-105 disabled:scale-100 disabled:opacity-30 disabled:shadow-none"
          aria-label="Send message"
        >
          <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
        </button>
      </div>
    </form>
  );
}

