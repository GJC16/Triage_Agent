"use client";

import { useEffect, useRef, useState } from "react";
import type { BookingResponse, Slot, TriageResponse } from "@/lib/types";
import { urgencyClasses, uid } from "@/lib/ui";
import SlotPicker from "./SlotPicker";
import BookingCard from "./BookingCard";

type Msg = {
  id: number;
  role: "user" | "bot";
  text: string;
  triage?: TriageResponse;
  booking?: BookingResponse;
  error?: boolean;
};

const STEPS = ["Describe", "Assess", "Choose a time", "Confirmed"];

const GREETING =
  "Tell me what you're experiencing, how long it's been going on, and your age. I can't diagnose conditions, but I can point you to the right doctor and book a video visit.";

const PRIVACY_NOTE =
  "Your messages are processed by an AI service to suggest a specialty and urgency. Don't share your name, phone number or other identifying details here.";

const SUGGESTIONS = [
  "Fever and body ache for two days with a sore throat",
  "Headache on and off for a week",
  "Itchy skin rash on my arms",
  "I'm 52 with heart palpitations on and off for a week",
  "My 6 year old has a cough and mild fever",
  "Chest pain going to my left arm and I'm sweating",
];

/* ---------- small helpers ---------- */

function urgencyTone(u?: string) {
  const v = (u ?? "").toLowerCase();
  if (/(high|urgent|emerg|severe|critical)/.test(v)) return "bg-red-500";
  if (/(med|moder)/.test(v)) return "bg-amber-500";
  return "bg-emerald-500";
}

function Mark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-[10px] bg-[#0F1B2D] text-white ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-[55%] w-[55%]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </span>
  );
}

/* ---------- case rail (desktop side panel + mobile drawer) ---------- */

function Rail({
  stage,
  triage,
  booking,
  emergency,
  onReset,
  onClose,
}: {
  stage: number;
  triage: TriageResponse | null;
  booking: BookingResponse | null;
  emergency: boolean;
  onReset: () => void;
  onClose?: () => void;
}) {
  const complete = triage?.status === "triage_complete" ? triage : null;

  return (
    <div className="flex h-full flex-col bg-[#0F1B2D] text-slate-300">
      <div className="flex items-center justify-between px-7 pb-6 pt-8">
        <div className="flex items-center gap-3">
          <Mark className="h-9 w-9 !bg-[#2F6BFF]" />
          <div>
            <div className="text-[17px] font-semibold tracking-tight text-white">Teletriage</div>
            <div className="text-xs text-slate-400">Find the right doctor, fast</div>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-lg text-white active:bg-white/20"
          >
            ✕
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-7 pb-6">
        {/* progress */}
        <ol className="relative">
          {STEPS.map((s, i) => {
            const done = i < stage || (i === 3 && stage === 3);
            const active = i === stage && !done;
            return (
              <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
                {i < STEPS.length - 1 && (
                  <span
                    className={`absolute left-[11px] top-7 h-[calc(100%-1.5rem)] w-px ${
                      i < stage ? "bg-[#2F6BFF]" : "bg-white/15"
                    }`}
                  />
                )}
                <span
                  className={`relative z-10 mt-0.5 flex h-[23px] w-[23px] shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${
                    done
                      ? "bg-[#2F6BFF] text-white"
                      : active
                      ? "border-2 border-[#2F6BFF] bg-[#0F1B2D] text-white"
                      : "border border-white/20 text-slate-500"
                  }`}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span
                  className={`text-[15px] leading-7 ${
                    active ? "font-semibold text-white" : done ? "text-slate-200" : "text-slate-500"
                  }`}
                >
                  {s}
                </span>
              </li>
            );
          })}
        </ol>

        {/* case notes */}
        <div className="mt-8 rounded-2xl bg-white/[0.06] p-5 ring-1 ring-white/10">
          <div className="text-sm font-semibold text-white">Your case notes</div>
          {complete ? (
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="text-xs text-slate-400">Suggested specialty</dt>
                <dd className="mt-0.5 text-base font-semibold text-white">{complete.specialty}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Urgency</dt>
                <dd className="mt-1 flex items-center gap-2 text-white">
                  <span className={`h-2.5 w-2.5 rounded-full ${urgencyTone(complete.urgency)}`} />
                  <span className="capitalize">{complete.urgency}</span>
                </dd>
              </div>
              {complete.age ? (
                <div>
                  <dt className="text-xs text-slate-400">Age</dt>
                  <dd className="mt-0.5 text-white">{complete.age}</dd>
                </div>
              ) : null}
              {complete.symptoms_summary ? (
                <div>
                  <dt className="text-xs text-slate-400">Symptoms</dt>
                  <dd className="mt-0.5 leading-relaxed text-slate-200">{complete.symptoms_summary}</dd>
                </div>
              ) : null}
            </dl>
          ) : emergency ? (
            <p className="mt-3 text-sm leading-relaxed text-red-200">
              Your symptoms may need immediate care. Please call 112 or go to the nearest hospital.
            </p>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Once you describe your symptoms, a summary of what I understood will appear here.
            </p>
          )}
          {booking && (
            <div className="mt-4 rounded-xl bg-emerald-500/15 px-3 py-2 text-sm font-medium text-emerald-200">
              Video visit booked
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3 border-t border-white/10 px-7 py-5">
        <button
          onClick={onReset}
          className="w-full rounded-xl bg-white/10 py-2.5 text-sm font-medium text-white transition hover:bg-white/15 active:scale-[0.99]"
        >
          Start over
        </button>
        
        <a href="/evaluation" className="inline-block text-xs text-slate-400 underline underline-offset-2 hover:text-white">
          View system evaluation
        </a>
      </div>
    </div>
  );
}

/* ---------- main component ---------- */

export default function Chat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [slotsShown, setSlotsShown] = useState<number | null>(null);
  const [emergency, setEmergency] = useState(false);
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [taken, setTaken] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);

  const add = (m: Omit<Msg, "id">) =>
    setMessages((p) => [...p, { ...m, id: nextId.current++ }]);

  function reset() {
    setSessionId(uid());
    setMessages([{ id: nextId.current++, role: "bot", text: GREETING }]);
    setInput("");
    setSlotsShown(null);
    setEmergency(false);
    setBooking(null);
    setTaken([]);
    setMenuOpen(false);
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reset(); }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading, slotsShown]);

  async function send(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || loading || !sessionId) return;
    setInput("");
    add({ role: "user", text });
    setLoading(true);
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, message: text }),
      });
      if (!res.ok) throw new Error();
      const data: TriageResponse = await res.json();
      add({ role: "bot", text: data.message, triage: data });
      if (data.status === "emergency") setEmergency(true);
    } catch {
      add({
        role: "bot",
        text: "I couldn't reach the assistant. Check that n8n is running, then send your message again.",
        error: true,
      });
    } finally {
      setLoading(false);
    }
  }

  async function book(slot: Slot, name: string, email: string, t: TriageResponse) {
    const res = await fetch("/api/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slot_id: slot.slot_id,
        patient_name: name,
        patient_email: email,
        age: t.age,
        symptoms_summary: t.symptoms_summary,
        urgency: t.urgency,
        specialty: t.specialty,
      }),
    });
    if (res.status === 409) {
      setTaken((p) => [...p, slot.slot_id]);
      add({ role: "bot", text: "That time was just taken. Please choose another slot.", error: true });
      return;
    }
    if (!res.ok) throw new Error("booking failed");
    const data: BookingResponse = await res.json();
    setBooking(data);
    add({
      role: "bot",
      text: "Your appointment is confirmed. A confirmation email with the video link is on its way.",
      booking: data,
    });
  }

  // derived state
  const lastTriage = [...messages].reverse().find((m) => m.triage)?.triage ?? null;
  const lastCompleteId = [...messages].reverse().find((m) => m.triage?.status === "triage_complete")?.id;
  const userSpoke = messages.some((m) => m.role === "user");
  const stage = booking ? 3 : lastTriage?.status === "triage_complete" ? 2 : userSpoke ? 1 : 0;
  const finished = emergency || !!booking;

  const railProps = { stage, triage: lastTriage, booking, emergency, onReset: reset };

  return (
    <div className="flex h-dvh w-full bg-[#F3F5F8] text-slate-900 antialiased">
      {/* Desktop rail */}
      <aside className="hidden w-[340px] shrink-0 lg:block">
        <Rail {...railProps} />
      </aside>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="anim-fade absolute inset-0 bg-[#0F1B2D]/60 backdrop-blur-sm"
          />
          <div className="anim-drawer absolute right-0 top-0 h-full w-[88%] max-w-sm shadow-2xl">
            <Rail {...railProps} onClose={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Chat column */}
      <section className="relative flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="border-b border-slate-200/80 bg-white/90 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 py-2">
            <div className="flex items-center gap-2.5">
              <Mark className="h-8 w-8" />
              <div className="text-[17px] font-semibold tracking-tight">Teletriage</div>
            </div>
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Open case notes"
              className="flex h-10 items-center gap-2 rounded-full bg-slate-100 px-3.5 text-sm font-medium text-slate-700 active:bg-slate-200"
            >
              <span>Step {stage + 1} of 4</span>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h10" />
              </svg>
            </button>
          </div>
          <div className="flex gap-1 px-4 pb-2.5">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                  i <= stage ? "bg-[#2F6BFF]" : "bg-slate-200"
                }`}
              />
            ))}
          </div>
        </header>

        {/* Desktop header */}
        <header className="hidden items-center justify-between px-10 py-5 lg:flex">
          <div className="text-sm text-slate-500">
            {STEPS[stage]}
            <span className="mx-2 text-slate-300">/</span>
            Step {stage + 1} of 4
          </div>
          <div className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Assistant online
          </div>
        </header>

        {/* Emergency bar */}
        {emergency && (
          <div className="anim-rise mx-3 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-600 px-5 py-4 text-white shadow-lg shadow-red-600/20 lg:mx-10 lg:mt-0">
            <div>
              <div className="text-base font-semibold">This may be a medical emergency</div>
              <div className="text-sm text-red-100">Don't wait for an appointment. Get help now.</div>
            </div>
            <div className="flex gap-2">
              <a href="tel:112" className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-red-700 active:scale-95">
                Call 112
              </a>
              <a href="tel:108" className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white ring-1 ring-white/30 active:scale-95">
                Ambulance 108
              </a>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-[44rem] px-4 pb-6 pt-4 sm:px-6">
            {!userSpoke ? (
              /* Empty state */
              <div className="anim-rise pt-6 sm:pt-14">
                <h1 className="text-[2rem] font-semibold leading-[1.1] tracking-tight text-[#0F1B2D] sm:text-5xl">
                  What's bothering you today?
                </h1>
                <p className="mt-4 max-w-[34rem] text-base leading-7 text-slate-600">{GREETING}</p>

                
              </div>
            ) : (
              <div className="space-y-7 pt-2">
                {messages.map((m) => {
                  const isUser = m.role === "user";
                  const t = m.triage;
                  const isEmergency = t?.status === "emergency";
                  const complete = t?.status === "triage_complete" ? t : null;

                  if (isUser) {
                    return (
                      <div key={m.id} className="anim-rise flex justify-end">
                        <div className="max-w-[85%] whitespace-pre-wrap rounded-[22px] rounded-br-md bg-[#0F1B2D] px-4 py-3 text-[15px] leading-relaxed text-white sm:max-w-[75%]">
                          {m.text}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={m.id} className="anim-rise flex items-start gap-3">
                      <Mark className="mt-0.5 h-7 w-7" />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`whitespace-pre-wrap text-[15.5px] leading-7 ${
                            isEmergency
                              ? "rounded-xl border-l-4 border-red-500 bg-red-50 px-4 py-3 text-red-900"
                              : m.error
                              ? "rounded-xl border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-amber-900"
                              : "text-slate-800"
                          }`}
                        >
                          {m.text}
                        </div>

                        {/* Triage result */}
                        {complete && (
                          <div className="mt-4 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
                            <div className="flex items-stretch">
                              <span className={`w-1.5 shrink-0 ${urgencyTone(complete.urgency)}`} />
                              <div className="flex flex-1 flex-wrap items-center justify-between gap-3 px-5 py-4">
                                <div>
                                  <div className="text-xs text-slate-500">Recommended specialist</div>
                                  <div className="text-xl font-semibold tracking-tight text-[#0F1B2D]">
                                    {complete.specialty}
                                  </div>
                                </div>
                                <span className={`rounded-full px-3 py-1 text-sm font-semibold capitalize ${urgencyClasses(complete.urgency)}`}>
                                  {complete.urgency} urgency
                                </span>
                              </div>
                            </div>

                            {(() => {
                              const tips = (complete.guidance ?? []).filter(
                                (g) => g && g.toLowerCase() !== "none"
                              );
                              return tips.length > 0 ? (
                                <div className="border-t border-slate-100 px-5 py-4">
                                  <div className="text-sm font-semibold text-slate-900">Until you see the doctor</div>
                                  <ul className="mt-2.5 space-y-2 text-sm leading-6 text-slate-600">
                                    {tips.map((g, i) => (
                                      <li key={i} className="flex gap-3">
                                        <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-[#2F6BFF]" />
                                        <span>{g}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ) : null;
                            })()}

                            {m.id === lastCompleteId && !booking && (
                              <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4">
                                {slotsShown === m.id ? (
                                  complete.slots?.length ? (
                                    <SlotPicker
                                      slots={complete.slots}
                                      taken={taken}
                                      onBook={(s, n, e) => book(s, n, e, complete)}
                                    />
                                  ) : (
                                    <p className="text-sm text-slate-500">
                                      No slots are open right now. Please check back later.
                                    </p>
                                  )
                                ) : (
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <p className="max-w-[18rem] text-sm leading-6 text-slate-600">
                                      Talk to a {complete.specialty} doctor over video.
                                    </p>
                                    <button
                                      onClick={() => setSlotsShown(m.id)}
                                      className="rounded-xl bg-[#2F6BFF] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/30 transition hover:bg-[#2559d9] active:scale-[0.98]"
                                    >
                                      See available times
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {m.booking && (
                          <div className="mt-4">
                            <BookingCard b={m.booking} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {loading && (
                  <div className="flex items-center gap-3">
                    <Mark className="h-7 w-7" />
                    <div className="flex gap-1.5">
                      <span className="anim-dot h-2 w-2 rounded-full bg-slate-400" />
                      <span className="anim-dot h-2 w-2 rounded-full bg-slate-400" style={{ animationDelay: "0.15s" }} />
                      <span className="anim-dot h-2 w-2 rounded-full bg-slate-400" style={{ animationDelay: "0.3s" }} />
                    </div>
                  </div>
                )}
              </div>
            )}
            <div ref={endRef} />
          </div>
        </div>

        {/* Composer */}
        <footer className="px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6">
          <div className="mx-auto w-full max-w-[44rem]">
            {finished ? (
              <button
                onClick={reset}
                className="w-full rounded-2xl bg-[#0F1B2D] py-4 text-sm font-semibold text-white shadow-lg shadow-slate-900/10 transition hover:bg-[#182a45] active:scale-[0.99]"
              >
                Start a new chat
              </button>
            ) : (
              <div className="flex items-end gap-2 rounded-[26px] bg-white p-2 pl-5 shadow-[0_8px_30px_-8px_rgba(15,27,45,0.18)] ring-1 ring-slate-200 transition focus-within:ring-2 focus-within:ring-[#2F6BFF]/60">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder="Describe your symptoms"
                  enterKeyHint="send"
                  disabled={loading}
                  className="min-w-0 flex-1 bg-transparent py-3 text-base text-slate-900 outline-none placeholder:text-slate-400 disabled:opacity-60"
                />
                <button
                  onClick={() => send()}
                  disabled={loading || !input.trim()}
                  aria-label="Send message"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2F6BFF] text-white transition hover:bg-[#2559d9] active:scale-95 disabled:bg-slate-200 disabled:text-slate-400"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                </button>
              </div>
            )}
            <p className="mx-auto mt-2.5 max-w-xl text-center text-[11px] leading-snug text-slate-400">
              {PRIVACY_NOTE}
              <span className="lg:hidden"> Demo project, not a medical device. In an emergency call 112.</span>
            </p>
          </div>
        </footer>
      </section>
    </div>
  );
}