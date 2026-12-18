"use client";

import { Bot, Eraser, LoaderCircle, SendHorizontal, ShieldAlert, Square, User } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AiProvider } from "@/lib/ai/validate";
import { movements } from "@/lib/movements";

type UiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const MAX_MESSAGES = 20;

const suggestions = [
  "Explain shoulder abduction in simple terms.",
  "Quiz me on pronation versus supination.",
  "What should I review first from the draft library?",
];

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function readTextStream(
  response: Response,
  onUpdate: (text: string) => void,
): Promise<string> {
  if (!response.body) return response.text();

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let received = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const piece = decoder.decode(value, { stream: true });
    if (!piece) continue;
    received += piece;
    onUpdate(received);
  }

  received += decoder.decode();
  return received;
}

export function AiTutor({ initialMovementSlug = "" }: { initialMovementSlug?: string }) {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [provider, setProvider] = useState<AiProvider>("gemini");
  const [movementSlug, setMovementSlug] = useState(initialMovementSlug);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, pending]);

  const atMessageLimit = messages.length + 2 > MAX_MESSAGES;

  function clearConversation() {
    abortRef.current?.abort();
    abortRef.current = null;
    setPending(false);
    setMessages([]);
    setError(null);
  }

  function stopGeneration() {
    abortRef.current?.abort();
    abortRef.current = null;
    setPending(false);
  }

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || pending) return;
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
    setPending(true);

    const controller = new AbortController();
    abortRef.current = controller;

    function updateAssistant(content: string) {
      setMessages((current) =>
        current.map((message) =>
          message.id === assistantId ? { ...message, content } : message,
        ),
      );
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
        return;
      }

      const fullText = await readTextStream(response, updateAssistant);
      updateAssistant(fullText.trim() || "No response was returned. Try asking again.");
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId && !message.content.trim()
              ? { ...message, content: "Response stopped." }
              : message,
          ),
        );
      } else {
        setMessages((current) => current.filter((message) => message.id !== assistantId));
        setError("The request was interrupted. Check your connection and try again.");
      }
    } finally {
      abortRef.current = null;
      setPending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  return (
    <div className="tutor-grid">
      <section className="tutor-chat-card" aria-label="AI study partner chat">
        <header className="tutor-chat-header">
          <div>
            <p className="eyebrow"><span className="eyebrow-line" /> LIVE AI · EDUCATIONAL PROTOTYPE</p>
            <h1>AI study partner</h1>
            <p>Ask about the draft movement terms, practise recall, or plan what to review next.</p>
          </div>
          <button
            className="control-soft"
            type="button"
            onClick={clearConversation}
            disabled={pending && messages.length === 0}
          >
            <Eraser size={14} /> New chat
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
              disabled={pending}
            >
              <strong>Gemini</strong>
              <span>Google Gemini Flash-Lite · streaming</span>
            </button>
            <button
              type="button"
              className={`provider-option${provider === "rival" ? " selected" : ""}`}
              aria-pressed={provider === "rival"}
              onClick={() => setProvider("rival")}
              disabled={pending}
            >
              <strong>Rival A2A</strong>
              <span>CortexOne Rival agent · A2A v0.3</span>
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
          </label>
        </div>

        <div className="chat-transcript" aria-label="Conversation transcript" aria-live="polite">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <div className="chat-empty-icon"><Bot size={22} /></div>
              <h2>Start with a question about movement.</h2>
              <p>
                The study partner uses the 8 draft terms in this preview. It is not a clinician and cannot give
                personal medical advice.
              </p>
              <div className="chat-suggestions">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="suggestion-chip"
                    onClick={() => void sendMessage(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ol className="chat-messages">
              {messages.map((message) => (
                <li key={message.id} className={`chat-message chat-message-${message.role}`}>
                  <span className="chat-avatar" aria-hidden="true">
                    {message.role === "user" ? <User size={15} /> : <Bot size={15} />}
                  </span>
                  <div className="chat-bubble">
                    <small>{message.role === "user" ? "You" : "Study partner · draft support"}</small>
                    <p>{message.content || (pending ? "Thinking…" : "")}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <div ref={endRef} />
        </div>

        {error && <p className="form-message form-message-error" role="alert">{error}</p>}

        <form className="chat-composer" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="tutor-message">Message the AI study partner</label>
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
            placeholder={atMessageLimit ? "Session message limit reached — start a new chat." : "Ask about a movement term…"}
            rows={3}
            maxLength={4000}
            disabled={pending || atMessageLimit}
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
              <button className="button-primary" type="submit" disabled={!input.trim() || atMessageLimit}>
                <SendHorizontal size={15} /> Send
              </button>
            )}
          </div>
        </form>

        <p className="tutor-storage-note" role="status">
          Chat history stays in this browser tab for this session only and clears on refresh. Requests go to the
          selected provider — never enter personal health information.
        </p>
      </section>

      <aside className="tutor-side">
        <section className="side-info-card">
          <div className="side-info-icon"><ShieldAlert size={17} /></div>
          <h2>What this tool does</h2>
          <ul className="side-list">
            <li>Explains draft movement vocabulary in plain language.</li>
            <li>Builds practice questions and recall prompts.</li>
            <li>Suggests what to review from the draft library.</li>
          </ul>
        </section>
        <section className="side-info-card">
          <h2>What it will not do</h2>
          <ul className="side-list side-list-warn">
            <li>Diagnose symptoms or interpret injuries.</li>
            <li>Prescribe treatment, exercises, or dosage.</li>
            <li>Replace a qualified physiotherapist or clinician.</li>
            <li>Confirm that draft content is clinically correct.</li>
          </ul>
        </section>
        <section className="side-info-card side-info-muted">
          <h2>Provider status</h2>
          <p>
            Both providers are server-only integrations. The chat endpoint requires a signed-in session and applies
            per-user rate limiting.
          </p>
          <dl className="provider-facts">
            <div><dt>Primary</dt><dd>Gemini · server key</dd></div>
            <div><dt>Alternate</dt><dd>Rival A2A · server key</dd></div>
            <div><dt>Grounding</dt><dd>8 local draft terms</dd></div>
            <div><dt>Transcript</dt><dd>This browser tab only</dd></div>
          </dl>
        </section>
      </aside>
    </div>
  );
}
