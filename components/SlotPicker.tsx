"use client";

import { useEffect, useState } from "react";
import type { Slot } from "@/lib/types";
import { fmtDate, fmtTime } from "@/lib/format";

type Props = {
  slots: Slot[];
  taken: string[];
  onBook: (slot: Slot, name: string, email: string) => Promise<void>;
};

export default function SlotPicker({ slots, taken, onBook }: Props) {
  const [selected, setSelected] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const valid = name.trim().length > 1 && /^\S+@\S+\.\S+$/.test(email.trim());

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, busy]);

  async function confirm() {
    if (!selected || !valid || busy) return;
    setBusy(true);
    setError("");
    try {
      await onBook(selected, name.trim(), email.trim());
      setSelected(null);
    } catch {
      setError("Booking failed. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mt-3 space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Available slots (IST)
        </div>
        {slots.map((s, i) => {
          const isTaken = taken.includes(s.slot_id);
          return (
            <button
              key={s.slot_id}
              disabled={isTaken}
              onClick={() => {
                setError("");
                setSelected(s);
              }}
              className={`flex w-full items-center gap-3 rounded-2xl border bg-white p-3 text-left transition active:scale-[0.98]
                ${isTaken ? "cursor-not-allowed opacity-40" : "border-slate-200 hover:border-teal-600 hover:shadow-md"}`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-100 text-base font-bold text-teal-800">
                {s.doctor_name.replace("Dr. ", "").charAt(0)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate font-semibold text-slate-900">{s.doctor_name}</span>
                  {i === 0 && !isTaken && (
                    <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      EARLIEST
                    </span>
                  )}
                </span>
                <span className="block text-sm text-slate-600">
                  {fmtDate(s.date)} · {fmtTime(s.start_time)} to {fmtTime(s.end_time)}
                </span>
                {isTaken && <span className="block text-xs text-red-600">No longer available</span>}
              </span>
              <span className="text-xl text-slate-400">›</span>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <button
            aria-label="Close"
            onClick={() => !busy && setSelected(null)}
            className="anim-fade absolute inset-0 bg-slate-900/60"
          />
          <div className="anim-sheet relative w-full rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-3xl">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" />
            <div className="text-lg font-semibold text-slate-900">Confirm your appointment</div>
            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-teal-50 p-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-600 font-bold text-white">
                {selected.doctor_name.replace("Dr. ", "").charAt(0)}
              </span>
              <div>
                <div className="font-semibold text-slate-900">{selected.doctor_name}</div>
                <div className="text-sm text-slate-600">
                  {fmtDate(selected.date, true)}, {fmtTime(selected.start_time)}
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                autoComplete="name"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (we send the Meet link here)"
                type="email"
                inputMode="email"
                autoComplete="email"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            {error && <div className="mt-3 text-sm text-red-600">{error}</div>}

            <div className="mt-5 grid grid-cols-3 gap-2">
              <button
                onClick={() => setSelected(null)}
                disabled={busy}
                className="rounded-xl border border-slate-300 py-3 text-sm font-semibold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirm}
                disabled={!valid || busy}
                className="col-span-2 rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {busy ? "Booking..." : "Confirm booking"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}