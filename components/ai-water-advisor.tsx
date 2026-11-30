"use client";

import { useRef, useState, type FormEvent } from "react";
import { AlertCircle, ArrowUp, BrainCircuit, Check, Cpu, LoaderCircle, LockKeyhole, RotateCcw, Sparkles } from "lucide-react";
import { fmt, type PlanningInputs } from "@/lib/hydrology";

const API_URL = process.env.NEXT_PUBLIC_ADVISOR_API_URL || "https://hydrolens-advisor-rithvik7.onrender.com";
const STARTERS = ["Explain my water balance", "How can I reduce overflow?", "What assumptions matter most?"];
type Message = { role: "user" | "assistant"; content: string; local?: boolean };

export function AIWaterAdvisor({
  inputs, city, neighborhood, annualCollection, waterSupplied, overflow, demandMet, suggestedTank, rainfallLabel,
}: {
  inputs: PlanningInputs;
  city: string;
  neighborhood: string;
  annualCollection: number;
  waterSupplied: number;
  overflow: number;
  demandMet: number;
  suggestedTank: number | null;
  rainfallLabel: string;
}) {
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const feed = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  function scrollToLatest() {
    requestAnimationFrame(() => feed.current?.scrollTo({ top: feed.current.scrollHeight }));
  }

  function explain(question: string, index: number) {
    const summaries = [
      "Your roof could collect " + fmt(annualCollection) + " L in a modeled year. With your " + fmt(inputs.tank) + " L tank, the model supplies " + fmt(waterSupplied) + " L, covering " + demandMet.toFixed(1) + "% of the demand you entered.",
      "The model estimates " + fmt(overflow) + " L of overflow during the year. Try a different capacity in Storage and compare overflow and supply." + (suggestedTank ? " The model suggests starting with " + fmt(suggestedTank) + " L." : ""),
      "Collection depends on the " + fmt(inputs.area) + " m² roof, monthly rainfall and collection losses. Supply also depends on the " + fmt(inputs.tank) + " L tank and " + fmt(inputs.people * inputs.dailyPerPerson) + " L of daily demand. The model spreads rainfall across estimated wet days.",
    ];
    setError("");
    setMessages((current) => [...current, { role: "user", content: question, local: true }, { role: "assistant", content: summaries[index], local: true }]);
    scrollToLatest();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || busy.current) return;
    busy.current = true;
    setAsking(true);
    setError("");
    setDraft("");
    const history: Message[] = [...messages, { role: "user", content: question }];
    setMessages([...history, { role: "assistant", content: "" }]);
    scrollToLatest();
    try {
      const response = await fetch(API_URL + "/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inputs, messages: history.filter((message) => !message.local).slice(-7).map(({ role, content }) => ({ role, content })) }),
        signal: AbortSignal.timeout(90_000),
      });
      const data = await response.json() as { answer?: string; error?: string };
      if (!response.ok || typeof data.answer !== "string") throw new Error(data.error || "Gemini is unavailable. Try again shortly.");
      setMessages([...history, { role: "assistant", content: data.answer }]);
    } catch (cause) {
      setMessages(messages);
      setDraft(question);
      setError(cause instanceof Error && !["TimeoutError", "TypeError", "SyntaxError"].includes(cause.name)
        ? cause.message : "Gemini is temporarily unavailable. You can retry or use a quick explanation.");
    } finally {
      busy.current = false;
      setAsking(false);
      scrollToLatest();
    }
  }

  return <section className="ai-advisor" aria-labelledby="ai-advisor-title">
    <div className="ai-advisor-hero">
      <div className="ai-advisor-copy">
        <h2 id="ai-advisor-title">Ask about your roof, rain or tank.</h2>
        <p>Read a quick explanation from your calculations or ask Google Gemini a follow-up.</p>
      </div>
      <div className="ai-orb" aria-hidden="true"><BrainCircuit size={36} strokeWidth={1.35} /></div>
    </div>
    <div className="ai-workspace">
      <div className="ai-chat-panel">
        <header className="ai-chat-header">
          <div><strong>HydroLens Advisor</strong><small>Plan explanations and Google Gemini chat</small></div>
          {messages.length > 0 && <button className="ai-reset" type="button" onClick={() => { setMessages([]); setError(""); }} disabled={asking} aria-label="Clear conversation"><RotateCcw size={16} /></button>}
        </header>
        <div ref={feed} className="ai-chat-feed" aria-live="polite" aria-label="Advisor conversation">
          {messages.length === 0 && <div className="ai-welcome"><div className="ai-welcome-icon"><BrainCircuit size={23} /></div><strong>Start with your numbers.</strong><p>Quick explanations are calculated on this device.</p></div>}
          {messages.map((message, index) => <div key={index} className={"ai-message " + message.role}>
            {message.role === "assistant" && <span className="ai-message-mark"><Sparkles size={13} /></span>}
            <p>{message.role === "assistant" && message.local && <strong className="ai-local-label">Based on your calculations</strong>}
              {message.content || (asking && index === messages.length - 1 ? <><LoaderCircle size={14} className="ai-spin" /> Waiting for Gemini…</> : "")}</p>
          </div>)}
          {error && <div className="ai-inline-error" role="status"><AlertCircle size={15} /><span>{error}</span></div>}
        </div>
        <div className="ai-quick-answers" aria-label="Quick explanations">
          {STARTERS.map((prompt, index) => <button className="ai-starter" type="button" key={prompt} disabled={asking} onClick={() => explain(prompt, index)}>{prompt}</button>)}
        </div>
        <form className="ai-compose" onSubmit={submit}>
          <label className="sr-only" htmlFor="ai-prompt">Ask the HydroLens advisor</label>
          <textarea id="ai-prompt" rows={2} maxLength={500} placeholder="Ask Gemini about this plan…" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }} disabled={asking} />
          <button className="ai-send" type="submit" disabled={asking || !draft.trim()} aria-label="Send message"><ArrowUp size={18} /></button>
        </form>
        <div className="ai-privacy"><LockKeyhole size={13} /> Gemini chat sends your question and numeric planning inputs to the service. Roof images stay in your browser.</div>
      </div>
      <aside className="ai-plan-context" aria-label="Scenario the advisor will use">
        <div className="ai-context-title"><Cpu size={15} /><span>CURRENT PLAN</span><Check size={15} /></div>
        <strong>{[city, neighborhood].filter(Boolean).join(", ")}</strong>
        <p>Roof area <b>{inputs.area.toLocaleString("en-IN")} m²</b></p>
        <p>Annual collection <b>{fmt(annualCollection)} L</b></p>
        <p>Supplied in simulation <b>{fmt(waterSupplied)} L</b></p>
        <p>Storage comparison <b>{suggestedTank === null ? "No useful supply" : fmt(suggestedTank) + " L suggested"}</b></p>
        <div className="ai-context-note"><AlertCircle size={15} /> {rainfallLabel}. Supply and overflow use modeled storm timing.</div>
      </aside>
    </div>
  </section>;
}
