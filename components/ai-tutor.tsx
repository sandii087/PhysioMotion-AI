"use client";

import {
  Activity,
  BookOpen,
  Bot,
  Check,
  Eraser,
  ExternalLink,
  LoaderCircle,
  RotateCcw,
  SendHorizontal,
  ShieldAlert,
  Sparkles,
  Square,
  User,
  Wrench,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import AnatomyViewer from "@/components/anatomy-viewer";
import { isMotionKind } from "@/lib/anatomy-motions";
import {
  dispatchViewerTool,
  extractViewerTools,
  stripViewerCommands,
  type ViewerTool,
} from "@/lib/anatomy-tools";
import { decodeAgentActivity, type AgentActivity } from "@/lib/agents/activity";
import type { AiProvider } from "@/lib/ai/validate";
import { movements } from "@/lib/movements";

type UiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  activity?: AgentActivity | null;
};

type RequestMessage = {
  role: "user" | "assistant";
  content: string;
};

type Availability = {
  gemini: boolean;
  rival: boolean;
};

const MAX_MESSAGES = 20;
const VIEWER_TARGET = "tutor-anatomy";

const suggestions = [
  "Explain shoulder abduction and show it on the 3D model.",
  "Highlight the deltoid and switch to a skeletal view.",
  "Compare shoulder flexion and extension in the viewer.",
  "Quiz me on pronation versus supination.",
];

const quickViewerActions: Array<{ label: string; tools: ViewerTool[] }> = [
  {
    label: "Show shoulder abduction",
    tools: [{ action: "load_motion", movementSlug: "shoulder-abduction", play: true }],
  },
  {
    label: "Highlight deltoid",
    tools: [{ action: "highlight_muscles", structureIds: ["muscle_deltoid_right"], enabled: true }],
  },
  {
    label: "Skeletal view",
    tools: [{ action: "set_mode", mode: "skeletal" }],
  },
  {
    label: "Posterior view",
    tools: [{ action: "set_view", view: "posterior" }],
  },
  {
    label: "Compare flexion ↔ extension",
    tools: [
      { action: "load_motion", movementSlug: "shoulder-flexion", play: true },
      { action: "set_compare", enabled: true },
    ],
  },
];

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function AgentActivityPanel({ activity, pending }: { activity: AgentActivity; pending: boolean }) {
  const evaluation = activity.evaluation;
  const completionLabel = evaluation
    ? evaluation.taskCompleted === null
      ? activity.streamed
        ? pending
          ? "Answer streaming…"
          : "Streamed answer"
        : "Completed"
      : evaluation.taskCompleted
        ? "Task completed"
        : "Task incomplete"
    : "—";
  return (
    <div className="agent-activity" aria-label="Agent activity for this reply">
      <div className="agent-activity-head">
        <Activity size={12} aria-hidden="true" />
        <span>
          {activity.specialistName} · {activity.provider}
          {activity.fallbackProvider ? ` · ${activity.fallbackProvider} fallback` : ""}
        </span>
        <span className="agent-activity-intent">{activity.intent.replaceAll("_", " ")}</span>
      </div>
      {activity.tools.length > 0 && (
        <div className="agent-activity-tools" role="list" aria-label="Tool calls">
          <Wrench size={11} aria-hidden="true" />
          {activity.tools.map((tool, index) => (
            <span key={`${tool.tool}-${index}`} className={`agent-tool-chip${tool.ok ? "" : " is-failed"}`} role="listitem">
              {tool.ok ? <Check size={10} aria-hidden="true" /> : <X size={10} aria-hidden="true" />}
              {tool.tool.replaceAll("_", " ")}
            </span>
          ))}
        </div>
      )}
      {activity.sources.length > 0 && (
        <div className="agent-activity-sources">
          <BookOpen size={11} aria-hidden="true" />
          <span>
            Sources: {activity.sources.length} draft reference{activity.sources.length === 1 ? "" : "s"}
            <span className="sr-only"> — {activity.sources.join("; ")}</span>
          </span>
        </div>
      )}
      <div className="agent-activity-foot">
        <span className={`agent-completion${evaluation?.taskCompleted ? " is-done" : ""}`}>{completionLabel}</span>
        {evaluation?.falseSuccessClaim && (
          <span className="agent-warning">Unverified action claim in reply</span>
        )}
        {evaluation && evaluation.toolCorrectness === "tool_error" && <span className="agent-warning">A tool failed</span>}
      </div>
    </div>
  );
}

export function AiTutor({
  initialMovementSlug = "",
  availability,
}: {
  initialMovementSlug?: string;
  availability: Availability;
}) {
  const initialProvider: AiProvider = availability.gemini
    ? "gemini"
    : availability.rival
      ? "rival"
      : "gemini";
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [provider, setProvider] = useState<AiProvider>(initialProvider);
  const [movementSlug, setMovementSlug] = useState(initialMovementSlug);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryMessages, setRetryMessages] = useState<RequestMessage[] | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const previousSlug = useRef(initialMovementSlug);

  const atMessageLimit = messages.length + 2 > MAX_MESSAGES;
  const anyProvider = availability.gemini || availability.rival;
  const selectedAvailable = provider === "gemini" ? availability.gemini : availability.rival;

  useEffect(() => {
    const node = transcriptRef.current;
    if (node) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      node.scrollTo({ top: node.scrollHeight, behavior: reduced ? "auto" : "smooth" });
    }
  }, [messages, pending]);

  useEffect(() => {
    if (previousSlug.current === movementSlug) return;
    previousSlug.current = movementSlug;
    if (isMotionKind(movementSlug)) {
      dispatchViewerTool({ action: "load_motion", movementSlug, play: false }, VIEWER_TARGET);
    } else {
      dispatchViewerTool({ action: "clear_motion" }, VIEWER_TARGET);
    }
  }, [movementSlug]);

  function clearConversation() {
    abortRef.current?.abort();
    abortRef.current = null;
    setPending(false);
    setMessages([]);
    setError(null);
    setRetryMessages(null);
  }

  function stopGeneration() {
    abortRef.current?.abort();
    abortRef.current = null;
    setPending(false);
  }

  function setAssistantContent(id: string, content: string) {
    setMessages((current) =>
      current.map((message) => (message.id === id ? { ...message, content } : message)),
    );
  }

  function setAssistantActivity(id: string, activity: AgentActivity | null) {
    if (!activity) return;
    setMessages((current) =>
      current.map((message) => (message.id === id ? { ...message, activity } : message)),
    );
  }

  async function requestResponse(requestMessages: RequestMessage[], assistantId: string) {
    setPending(true);
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    let rawText = "";
    let dispatchedTools = 0;

    function dispatchPendingTools() {
      const parsed = extractViewerTools(rawText);
      while (dispatchedTools < parsed.tools.length) {
        dispatchViewerTool(parsed.tools[dispatchedTools], VIEWER_TARGET);
        dispatchedTools += 1;
      }
      return parsed;
    }

    function updateStream(nextRaw: string) {
      rawText = nextRaw;
      dispatchPendingTools();
      setAssistantContent(assistantId, stripViewerCommands(rawText));
    }

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider,
          movementSlug: movementSlug || null,
          messages: requestMessages,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let message = "The study partner could not answer right now. Try again shortly.";
        try {
          const payload = (await response.json()) as { error?: unknown };
          if (typeof payload.error === "string" && payload.error) message = payload.error;
        } catch {
          // Keep the default message.
        }
        setMessages((current) => current.filter((message) => message.id !== assistantId));
        setError(message);
        setRetryMessages(requestMessages);
        return;
      }

      setAssistantActivity(assistantId, decodeAgentActivity(response.headers.get("x-agent-activity")));

      if (!response.body) {
        updateStream(await response.text());
      } else {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let received = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const piece = decoder.decode(value, { stream: true });
          if (!piece) continue;
          received += piece;
          updateStream(received);
        }
        received += decoder.decode();
        updateStream(received);
      }

      const parsed = dispatchPendingTools();
      const visible =
        parsed.cleanText.trim() ||
        (parsed.tools.length > 0
          ? "Updated the 3D anatomy viewer."
          : "No response was returned. Try asking again.");
      setAssistantContent(assistantId, visible);
      setRetryMessages(null);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        const visible = stripViewerCommands(rawText).trim() || "Response stopped.";
        setAssistantContent(assistantId, visible);
      } else {
        setMessages((current) => current.filter((message) => message.id !== assistantId));
        setError("The request was interrupted. Check your connection and try again.");
        setRetryMessages(requestMessages);
      }
    } finally {
      abortRef.current = null;
      setPending(false);
    }
  }

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || pending) return;
    if (!anyProvider) {
      setError("No AI provider is configured on this server yet.");
      return;
    }
    if (!selectedAvailable) {
      setError("The selected AI provider is not configured on this server. Choose an available provider.");
      return;
    }
    if (text.length > 4000) {
      setError("Keep each message to 4,000 characters or fewer.");
      return;
    }
    if (atMessageLimit) {
      setError("This chat reached the session limit. Start a new chat to continue.");
      return;
    }

    setError(null);
    const userMessage: UiMessage = { id: createId(), role: "user", content: text };
    const assistantId = createId();
    const requestMessages = [...messages, userMessage].map(({ role, content }) => ({ role, content }));

    setMessages((current) => [
      ...current,
      userMessage,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setInput("");
    await requestResponse(requestMessages, assistantId);
  }

  function retryFailed() {
    if (!retryMessages || pending) return;
    const assistantId = createId();
    setMessages((current) => [...current, { id: assistantId, role: "assistant", content: "" }]);
    void requestResponse(retryMessages, assistantId);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  function triggerViewerActions(tools: ViewerTool[]) {
    for (const tool of tools) dispatchViewerTool(tool, VIEWER_TARGET);
  }

  return (
    <div className="tutor-grid">
      <section className="tutor-chat-card glass-panel" aria-label="AI study partner chat">
        <header className="tutor-chat-header">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-line" /> AI STUDY PARTNER · DRAFT CONTENT SUPPORT
            </p>
            <h1>Ask, draw connections, see it in 3D.</h1>
            <p className="tutor-lede">
              Ask about the draft movement terms, practise recall, or let the study partner drive the licensed anatomy
              viewer using validated app tools.
            </p>
          </div>
          <button className="control-soft" type="button" onClick={clearConversation}>
            <Eraser size={15} /> New chat
          </button>
        </header>

        <div className="tutor-settings">
          <fieldset className="provider-picker">
            <legend>Provider</legend>
            <button
              type="button"
              className={`provider-option${provider === "gemini" ? " selected" : ""}`}
              aria-pressed={provider === "gemini"}
              onClick={() => setProvider("gemini")}
              disabled={pending || !availability.gemini}
            >
              <strong>Gemini</strong>
              <span>Google Gemini Flash-Lite · streaming</span>
              <span className="provider-availability" data-available={availability.gemini}>
                <span className="provider-status-dot" aria-hidden="true" />
                {availability.gemini ? "Server key configured" : "Not configured"}
              </span>
            </button>
            <button
              type="button"
              className={`provider-option${provider === "rival" ? " selected" : ""}`}
              aria-pressed={provider === "rival"}
              onClick={() => setProvider("rival")}
              disabled={pending || !availability.rival}
            >
              <strong>CortexOne Rival</strong>
              <span>Rival agent · A2A v0.3</span>
              <span className="provider-availability" data-available={availability.rival}>
                <span className="provider-status-dot" aria-hidden="true" />
                {availability.rival ? "Server key configured" : "Not configured"}
              </span>
            </button>
          </fieldset>

          <label className="field tutor-context-field">
            <span>Movement context</span>
            <select
              value={movementSlug}
              onChange={(event) => setMovementSlug(event.target.value)}
              disabled={pending}
            >
              <option value="">General study (no specific term)</option>
              {movements.map((movement) => (
                <option key={movement.slug} value={movement.slug}>
                  {movement.name} · draft
                </option>
              ))}
            </select>
            <small className="field-hint">The selected term is shared with both the assistant and the 3D viewer.</small>
          </label>
        </div>

        {!anyProvider && (
          <p className="form-message form-message-error" role="alert">
            Neither AI provider is configured on this server. The anatomy viewer and movement library still work.
          </p>
        )}

        <div className="chat-transcript" aria-label="Conversation transcript" aria-live="polite" ref={transcriptRef}>
          {messages.length === 0 ? (
            <div className="chat-empty">
              <div className="chat-empty-icon">
                <Bot size={24} />
              </div>
              <h2>Start with a question about movement.</h2>
              <p>
                Replies are generated live from the {movements.length} draft terms in this prototype and can control the 3D anatomy
                viewer. This is not a clinician and cannot give personal medical advice.
              </p>
              <div className="chat-suggestions">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="suggestion-chip"
                    onClick={() => void sendMessage(suggestion)}
                    disabled={pending || !selectedAvailable}
                  >
                    <Sparkles size={14} aria-hidden="true" /> {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ol className="chat-messages">
              {messages.map((message) => (
                <li key={message.id} className={`chat-message chat-message-${message.role}`}>
                  <span className="chat-avatar" aria-hidden="true">
                    {message.role === "user" ? <User size={16} /> : <Bot size={16} />}
                  </span>
                  <div className="chat-bubble">
                    <small>{message.role === "user" ? "You" : "Study partner · draft support"}</small>
                    {message.role === "assistant" && pending && !message.content ? (
                      <p className="chat-thinking">
                        <LoaderCircle size={15} className="spin" aria-hidden="true" /> Thinking…
                      </p>
                    ) : (
                      <p className="chat-text">{message.content}</p>
                    )}
                    {message.role === "assistant" && message.activity && (
                      <AgentActivityPanel activity={message.activity} pending={pending} />
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
          <div ref={endRef} />
        </div>

        {error && (
          <div className="chat-error" role="alert">
            <p>{error}</p>
            {retryMessages && !pending && (
              <button type="button" className="control-soft" onClick={retryFailed}>
                <RotateCcw size={14} /> Try again
              </button>
            )}
          </div>
        )}

        <form className="chat-composer" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="tutor-message">
            Message the AI study partner
          </label>
          <textarea
            id="tutor-message"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                if (!pending) void sendMessage(input);
              }
            }}
            placeholder={
              atMessageLimit
                ? "Session message limit reached — start a new chat."
                : anyProvider
                  ? "Ask about a movement term…"
                  : "No AI provider is configured on this server."
            }
            rows={3}
            maxLength={4000}
            disabled={pending || atMessageLimit || !anyProvider}
          />
          <div className="chat-composer-row">
            <span className="chat-count">
              {input.length}/4000 · {messages.length}/{MAX_MESSAGES} messages
            </span>
            {pending ? (
              <button className="control-soft" type="button" onClick={stopGeneration}>
                <Square size={13} /> Stop
              </button>
            ) : (
              <button
                className="button-primary"
                type="submit"
                disabled={!input.trim() || atMessageLimit || !anyProvider}
              >
                <SendHorizontal size={15} /> Send
              </button>
            )}
          </div>
        </form>

        <p className="tutor-storage-note" role="status">
          Conversation history is kept in this browser tab for this session only and clears on refresh — it is not
          saved to your account. Requests go to the selected provider; never enter personal health information.
        </p>
      </section>

      <aside className="tutor-side" aria-label="Anatomy viewer and study partner guidance">
        <section className="tutor-viewer-panel glass-panel">
          <div className="tutor-viewer-header">
            <div>
              <p className="eyebrow">
                <span className="eyebrow-line" /> INTERACTIVE ANATOMY
              </p>
              <h2>Study partner viewer</h2>
              <p>
                Validated app tools let the assistant change the view safely. You can also drive it directly:
              </p>
            </div>
            <Link className="icon-button" href="/anatomy" aria-label="Open the full 3D anatomy lab" title="Open full anatomy lab">
              <ExternalLink size={17} />
            </Link>
          </div>
          <div className="tutor-quick-actions" role="group" aria-label="Quick anatomy viewer actions">
            {quickViewerActions.map((action) => (
              <button
                key={action.label}
                type="button"
                className="tutor-quick-action"
                onClick={() => triggerViewerActions(action.tools)}
              >
                {action.label}
              </button>
            ))}
          </div>
          <div className="tutor-viewer-frame">
            <AnatomyViewer
              variant="compact"
              viewerId={VIEWER_TARGET}
              initialMotion={isMotionKind(initialMovementSlug) ? initialMovementSlug : null}
              listenForTools
            />
          </div>
          <p className="tutor-viewer-note">
            Anatomy geometry from Z-Anatomy / BodyParts3D, CC BY-SA 4.0. Motion arcs use a simplified rigid-segment
            draft rig and are not measured ranges or clinical guidance.
          </p>
        </section>

        <div className="tutor-guidance-grid">
          <section className="side-info-card glass-panel">
            <div className="side-info-icon">
              <ShieldAlert size={18} />
            </div>
            <h2>What this tool does</h2>
            <ul className="side-list">
              <li>Explains draft movement vocabulary in plain language.</li>
              <li>Builds practice questions and recall prompts.</li>
              <li>Selects structures, switches modes and plays draft movements in the viewer.</li>
            </ul>
          </section>
          <section className="side-info-card glass-panel">
            <h2>What it will not do</h2>
            <ul className="side-list side-list-warn">
              <li>Diagnose symptoms or interpret injuries.</li>
              <li>Prescribe treatment, exercises or dosage.</li>
              <li>Replace a qualified physiotherapist or clinician.</li>
              <li>Confirm that draft content is clinically correct.</li>
            </ul>
          </section>
          <section className="side-info-card glass-panel side-info-muted">
            <h2>Provider status</h2>
            <p>
              Both providers are server-only integrations. The chat endpoint requires a signed-in session and applies
              per-user rate limiting. Indicators show whether a server key is configured, not a live uptime check.
            </p>
            <dl className="provider-facts">
              <div>
                <dt>Primary</dt>
                <dd>Gemini · {availability.gemini ? "configured" : "not configured"}</dd>
              </div>
              <div>
                <dt>Alternate</dt>
                <dd>CortexOne Rival · {availability.rival ? "configured" : "not configured"}</dd>
              </div>
              <div>
                <dt>Grounding</dt>
                <dd>{movements.length} local draft terms + 151 curated structures</dd>
              </div>
              <div>
                <dt>Transcript</dt>
                <dd>This browser tab only</dd>
              </div>
            </dl>
          </section>
        </div>
      </aside>
    </div>
  );
}
