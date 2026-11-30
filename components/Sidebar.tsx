import type { BookingResponse, TriageResponse } from "@/lib/types";
import { fmtDate, fmtTime } from "@/lib/format";
import { urgencyClasses } from "@/lib/ui";

export const STEPS = ["Describe symptoms", "AI triage", "Choose a slot", "Confirmed"];

type Props = {
  stage: number;
  triage: TriageResponse | null;
  booking: BookingResponse | null;
  emergency: boolean;
  onReset: () => void;
  onClose?: () => void;
};

export default function Sidebar({ stage, triage, booking, emergency, onReset, onClose }: Props) {
  const hasResult = triage && triage.urgency !== "pending";

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto bg-gradient-to-b from-teal-800 to-teal-950 p-6 text-white">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11px] font-semibold tracking-[0.25em] text-teal-300">TELETRIAGE</div>
          <div className="mt-1 text-xl font-semibold leading-tight">Virtual Health Assistant</div>
          <p className="mt-2 text-sm text-teal-100/80">
            Describe how you feel. We find the right level of care and book a video consultation.
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="-mr-2 -mt-1 flex h-10 w-10 items-center justify-center rounded-full text-2xl text-teal-100 hover:bg-white/10"
          >
            ×
          </button>
        )}
      </div>

      {/* Progress */}
      <ol className="space-y-3">
        {STEPS.map((label, i) => {
          const done = i < stage || (stage === 3 && i === 3);
          const active = i === stage && !done;
          return (
            <li key={label} className="flex items-center gap-3">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition
                  ${done ? "bg-teal-300 text-teal-950" : active ? "bg-white text-teal-900 ring-4 ring-white/25" : "bg-white/10 text-teal-200"}`}
              >
                {done ? "✓" : i + 1}
              </span>
              <span className={`text-sm ${active || done ? "font-semibold text-white" : "text-teal-200/70"}`}>
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Case summary */}
      <div className="rounded-2xl bg-white/10 p-4 backdrop-blur">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-teal-200">Your case</div>
        {!triage ? (
          <p className="mt-2 text-sm text-teal-100/70">Your summary will appear here as we talk.</p>
        ) : (
          <div className="mt-2 space-y-3 text-sm">
            {hasResult && (
              <div className="flex flex-wrap gap-2">
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${urgencyClasses(triage.urgency)}`}>
                  {triage.urgency.toUpperCase()}
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                  {triage.specialty}
                </span>
              </div>
            )}
            {triage.symptoms_summary && triage.symptoms_summary !== "unknown" && (
              <div>
                <div className="text-xs text-teal-200">Symptoms</div>
                <div className="text-teal-50">{triage.symptoms_summary}</div>
              </div>
            )}
            {triage.age && triage.age !== "unknown" && (
              <div>
                <div className="text-xs text-teal-200">Age</div>
                <div className="text-teal-50">{triage.age}</div>
              </div>
            )}
          </div>
        )}
      </div>

      {booking && (
        <div className="rounded-2xl bg-teal-300/20 p-4 text-sm ring-1 ring-teal-300/40">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-teal-200">Booked</div>
          <div className="mt-1 font-semibold">{booking.doctor_name}</div>
          <div className="text-teal-50">
            {fmtDate(booking.date)} · {fmtTime(booking.start_time)}
          </div>
        </div>
      )}

      <div className="mt-auto space-y-3">
        <div
          className={`rounded-2xl p-4 text-sm ${
            emergency ? "bg-red-600 ring-2 ring-red-300" : "bg-white/10"
          }`}
        >
          <div className="font-semibold">🚨 In an emergency</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <a href="tel:112" className="rounded-lg bg-white py-2.5 text-center font-bold text-red-700">
              Call 112
            </a>
            <a href="tel:108" className="rounded-lg bg-white/90 py-2.5 text-center font-bold text-red-700">
              Ambulance 108
            </a>
          </div>
        </div>

        <button
          onClick={() => {
            onReset();
            onClose?.();
          }}
          className="w-full rounded-xl border border-white/30 py-3 text-sm font-semibold hover:bg-white/10"
        >
          Start a new chat
        </button>

        <p className="text-center text-[11px] leading-relaxed text-teal-200/70">
          Demo project for academic use. Not a medical device and not a substitute for professional advice.
        </p>
      </div>
    </div>
  );
}