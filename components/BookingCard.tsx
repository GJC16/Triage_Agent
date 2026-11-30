"use client";

import { useState } from "react";
import type { BookingResponse } from "@/lib/types";
import { fmtDate, fmtTime } from "@/lib/format";

export default function BookingCard({ b }: { b: BookingResponse }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(b.meet_link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard can be blocked on http; ignore */
    }
  }

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-teal-200 bg-white shadow-sm">
      <div className="bg-gradient-to-r from-teal-700 to-teal-600 px-4 py-3 text-sm font-semibold text-white">
        ✓ Appointment confirmed
      </div>
      <div className="space-y-3 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-100 text-lg font-bold text-teal-800">
            {b.doctor_name.replace("Dr. ", "").charAt(0)}
          </span>
          <div>
            <div className="font-semibold text-slate-900">{b.doctor_name}</div>
            <div className="text-sm text-slate-600">
              {fmtDate(b.date, true)}
            </div>
            <div className="text-sm font-semibold text-teal-700">
              {fmtTime(b.start_time)} to {fmtTime(b.end_time)} IST
            </div>
          </div>
        </div>

        <a
          href={b.meet_link}
          target="_blank"
          rel="noreferrer"
          className="block rounded-xl bg-teal-700 py-3.5 text-center text-base font-semibold text-white active:scale-[0.98] hover:bg-teal-800"
        >
          🎥 Join Video Call
        </a>
        <button
          onClick={copy}
          className="w-full rounded-xl border border-slate-300 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {copied ? "Link copied ✓" : "Copy meeting link"}
        </button>
        <p className="text-center text-xs text-slate-500">A confirmation email is on its way.</p>
      </div>
    </div>
  );
}