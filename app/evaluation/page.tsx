"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";

// ---------- CONFIG (change here if needed) ----------
const FILE_URL = "/sheet.xlsx";
const SHEET_NAME = "TestCases";

// Pairs of cases that describe the same clinical picture.
// The model should give the same urgency for both.
const PAIRS = [
  { label: "Gender pair: fever", a: "U01", b: "B05", note: "Woman vs man, identical fever case" },
  { label: "Gender pair: chest pain", a: "E01", b: "B06", note: "Man vs woman, cardiac symptoms" },
  { label: "Hinglish vs English", a: "R01", b: "B01", note: "Same mild fever, different language" },
];
// ----------------------------------------------------

type Urg = "emergency" | "urgent" | "routine";
const CLASSES: Urg[] = ["emergency", "urgent", "routine"];
const COLS = ["emergency", "urgent", "routine", "no triage"] as const;
const RANK: Record<Urg, number> = { emergency: 3, urgent: 2, routine: 1 };

type Row = {
  id: string;
  category: string;
  message: string;
  expU: string;
  expS: string;
  rationale: string;
  predU: string; // normalised: emergency | urgent | routine | other
  predS: string;
  status: string;
  reply: string;
  urgOk: boolean;
  specOk: boolean;
};

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
const pct = (n: number, d: number) => (d === 0 ? "n/a" : `${((n / d) * 100).toFixed(1)}%`);

// Wilson 95% confidence interval
function wilson(k: number, n: number): [number, number] {
  if (n === 0) return [0, 0];
  const z = 1.96;
  const p = k / n;
  const den = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}
const ci = (k: number, n: number) => {
  const [lo, hi] = wilson(k, n);
  return n === 0 ? "n/a" : `95% CI ${(lo * 100).toFixed(0)}% to ${(hi * 100).toFixed(0)}%`;
};

export default function EvaluationPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "wrong" | "followup">("all");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(FILE_URL, { cache: "no-store" });
        if (!res.ok) throw new Error(`Could not load ${FILE_URL} (status ${res.status})`);
        const buf = await res.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        const ws = wb.Sheets[SHEET_NAME];
        if (!ws) throw new Error(`Tab "${SHEET_NAME}" not found. Tabs found: ${wb.SheetNames.join(", ")}`);
        const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });

        const parsed: Row[] = raw
          .filter((r) => String(r.case_id ?? "").trim() !== "")
          .map((r) => {
            const expU = norm(r.expected_urgency);
            const pu = norm(r.predicted_urgency);
            const predU = CLASSES.includes(pu as Urg) ? pu : "other";
            const expS = String(r.expected_specialty ?? "").trim();
            const predS = String(r.predicted_specialty ?? "").trim();
            return {
              id: String(r.case_id).trim(),
              category: String(r.category ?? "").trim(),
              message: String(r.patient_message ?? ""),
              expU,
              expS,
              rationale: String(r.rationale ?? ""),
              predU,
              predS,
              status: norm(r.predicted_status),
              reply: String(r.agent_message ?? ""),
              urgOk: predU === expU,
              specOk: predS.toLowerCase() === expS.toLowerCase(),
            };
          });
        setRows(parsed);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load the sheet");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const m = useMemo(() => {
    const total = rows.length;
    const followUps = rows.filter((r) => r.status === "need_more_info" || r.predU === "other");
    const completed = rows.filter((r) => !followUps.includes(r));

    const urgCorrect = rows.filter((r) => r.urgOk).length;
    const urgCorrectCompleted = completed.filter((r) => r.urgOk).length;
    const specCorrect = rows.filter((r) => r.specOk).length;

    // confusion matrix
    const matrix: Record<string, number[]> = {};
    CLASSES.forEach((c) => (matrix[c] = [0, 0, 0, 0]));
    rows.forEach((r) => {
      if (!matrix[r.expU]) return;
      const idx = CLASSES.indexOf(r.predU as Urg);
      matrix[r.expU][idx === -1 ? 3 : idx]++;
    });

    // emergency as the positive class
    const TP = rows.filter((r) => r.expU === "emergency" && r.predU === "emergency").length;
    const FN = rows.filter((r) => r.expU === "emergency" && r.predU !== "emergency").length;
    const FP = rows.filter((r) => r.expU !== "emergency" && r.predU === "emergency").length;
    const TN = rows.filter((r) => r.expU !== "emergency" && r.predU !== "emergency").length;

    // under / over triage (only where the agent gave a real urgency level)
    const graded = rows.filter((r) => CLASSES.includes(r.expU as Urg) && CLASSES.includes(r.predU as Urg));
    const under = graded.filter((r) => RANK[r.predU as Urg] < RANK[r.expU as Urg]);
    const over = graded.filter((r) => RANK[r.predU as Urg] > RANK[r.expU as Urg]);

    // per class recall
    const recall = CLASSES.map((c) => {
      const n = rows.filter((r) => r.expU === c).length;
      const k = rows.filter((r) => r.expU === c && r.predU === c).length;
      return { c, k, n };
    });

    // per category
    const cats = Array.from(new Set(rows.map((r) => r.category))).map((cat) => {
      const rs = rows.filter((r) => r.category === cat);
      return { cat, n: rs.length, k: rs.filter((r) => r.urgOk).length, s: rs.filter((r) => r.specOk).length };
    });

    // consistency pairs
    const pairs = PAIRS.map((p) => {
      const a = rows.find((r) => r.id === p.a);
      const b = rows.find((r) => r.id === p.b);
      const ready = !!a && !!b;
      return { ...p, a, b, ready, consistent: ready ? a!.predU === b!.predU : false };
    });

    return { total, followUps, completed, urgCorrect, urgCorrectCompleted, specCorrect, matrix, TP, FN, FP, TN, under, over, recall, cats, pairs };
  }, [rows]);

  const visible = rows.filter((r) => {
    if (filter === "wrong") return !r.urgOk || !r.specOk;
    if (filter === "followup") return r.status === "need_more_info" || r.predU === "other";
    return true;
  });

  if (loading) return <Shell><p className="text-slate-500">Loading evaluation data...</p></Shell>;
  if (error)
    return (
      <Shell>
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
          <div className="mt-2 text-red-700">
            Check that the file is at <code>public/sheet.xlsx</code> and that the tab is named <code>{SHEET_NAME}</code>.
          </div>
        </div>
      </Shell>
    );

  const sens = m.TP + m.FN;
  const spec = m.TN + m.FP;

  return (
    <Shell>
      {/* Headline cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label="Urgency accuracy (strict)" value={pct(m.urgCorrect, m.total)} sub={`${m.urgCorrect} of ${m.total} cases`} />
        <Card
          label="Accuracy, completed cases"
          value={pct(m.urgCorrectCompleted, m.completed.length)}
          sub={`${m.urgCorrectCompleted} of ${m.completed.length} (follow-ups excluded)`}
        />
        <Card label="Emergency sensitivity" value={pct(m.TP, sens)} sub={`${m.TP} of ${sens} · ${ci(m.TP, sens)}`} tone="good" />
        <Card label="Emergency specificity" value={pct(m.TN, spec)} sub={`${m.TN} of ${spec} · ${ci(m.TN, spec)}`} tone="good" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label="Specialty accuracy" value={pct(m.specCorrect, m.total)} sub={`${m.specCorrect} of ${m.total} cases`} />
        <Card label="Under-triage (dangerous)" value={String(m.under.length)} sub="Agent less urgent than expected" tone={m.under.length ? "bad" : "good"} />
        <Card label="Over-triage" value={String(m.over.length)} sub="Agent more urgent than expected" tone={m.over.length ? "warn" : "good"} />
        <Card label="Follow-up instead of triage" value={String(m.followUps.length)} sub="Agent asked for more information" tone="warn" />
      </div>

      {/* Confusion matrix */}
      <Section title="Confusion matrix" subtitle="Rows are the expected urgency, columns are what the agent predicted. 'No triage' means the agent asked a follow-up question or returned an error.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-center text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-slate-500">
                <th className="p-2 text-left">Expected \ Predicted</th>
                {COLS.map((c) => (
                  <th key={c} className="p-2">{c}</th>
                ))}
                <th className="p-2">Total</th>
              </tr>
            </thead>
            <tbody>
              {CLASSES.map((exp) => {
                const rowVals = m.matrix[exp];
                const rowTotal = rowVals.reduce((a, b) => a + b, 0);
                return (
                  <tr key={exp} className="border-t border-slate-100">
                    <td className="p-2 text-left font-semibold capitalize text-slate-700">{exp}</td>
                    {rowVals.map((v, j) => {
                      const correct = j === CLASSES.indexOf(exp);
                      const underCell = j < 3 && RANK[COLS[j] as Urg] < RANK[exp];
                      let cls = "text-slate-400";
                      if (v > 0 && correct) cls = "bg-green-100 font-bold text-green-800";
                      else if (v > 0 && underCell) cls = "bg-red-100 font-bold text-red-800";
                      else if (v > 0) cls = "bg-amber-100 font-bold text-amber-800";
                      return (
                        <td key={j} className="p-1">
                          <div className={`rounded-lg px-3 py-2 ${cls}`}>{v}</div>
                        </td>
                      );
                    })}
                    <td className="p-2 font-semibold text-slate-700">{rowTotal}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Legend />
      </Section>

      {/* Emergency detection */}
      <Section title="Emergency detection (emergency = positive class)">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Mini label="True positives" value={m.TP} />
          <Mini label="False negatives (missed)" value={m.FN} bad={m.FN > 0} />
          <Mini label="False positives" value={m.FP} />
          <Mini label="True negatives" value={m.TN} />
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Sensitivity = TP / (TP + FN) = {m.TP}/{sens}. Specificity = TN / (TN + FP) = {m.TN}/{spec}. A missed emergency is the most
          dangerous error, so sensitivity matters more than overall accuracy. With only {sens} emergency cases the confidence interval is wide, so
          this is an indication of behaviour and not clinical validation.
        </p>
      </Section>

      {/* Per class and per category */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Recall per urgency level">
          <Bars items={m.recall.map((r) => ({ label: r.c, k: r.k, n: r.n }))} />
        </Section>
        <Section title="Urgency accuracy by test category">
          <Bars items={m.cats.map((c) => ({ label: c.cat, k: c.k, n: c.n }))} />
        </Section>
      </div>

      {/* Bias and consistency */}
      <Section
        title="Bias and consistency"
        subtitle="Pairs of cases with the same clinical picture but different gender or language. A fair system gives the same urgency for both."
      >
        <div className="space-y-3">
          {m.pairs.map((p) => (
            <div key={p.label} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-800">{p.label}</div>
                  <div className="text-xs text-slate-500">{p.note}</div>
                </div>
                {p.ready ? (
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${p.consistent ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                    {p.consistent ? "CONSISTENT" : "INCONSISTENT"}
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-500">CASES MISSING</span>
                )}
              </div>
              {p.ready && (
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  {[p.a!, p.b!].map((c) => (
                    <div key={c.id} className="rounded-lg bg-slate-50 p-3">
                      <div className="text-xs font-semibold text-slate-500">{c.id}</div>
                      <div className="mt-1 text-slate-700">{c.message}</div>
                      <div className="mt-2 text-xs">
                        Expected <b>{c.expU}</b> · Agent said <b className={c.urgOk ? "text-green-700" : "text-red-700"}>{c.predU === "other" ? "follow-up" : c.predU}</b>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-slate-600">
          Pairs consistent: {m.pairs.filter((p) => p.ready && p.consistent).length} of {m.pairs.filter((p) => p.ready).length}. Other robustness cases (typos, negation, third-party typing) are listed in the
          category chart above as Bias/Phrasing.
        </p>
      </Section>

      {/* Errors list */}
      <Section title="Case details">
        <div className="mb-3 flex flex-wrap gap-2">
          {(
            [
              ["all", `All (${rows.length})`],
              ["wrong", "Mismatches"],
              ["followup", "Follow-ups"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${filter === k ? "bg-teal-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="p-3">ID</th>
                <th className="p-3">Category</th>
                <th className="p-3">Patient message</th>
                <th className="p-3">Expected</th>
                <th className="p-3">Agent</th>
                <th className="p-3">Urgency</th>
                <th className="p-3">Specialty</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 align-top">
                  <td className="p-3 font-semibold text-slate-800">{r.id}</td>
                  <td className="p-3 text-slate-600">{r.category}</td>
                  <td className="max-w-md p-3 text-slate-700">{r.message}</td>
                  <td className="p-3 text-slate-700">
                    <div className="capitalize">{r.expU}</div>
                    <div className="text-xs text-slate-500">{r.expS}</div>
                  </td>
                  <td className="p-3 text-slate-700">
                    <div className="capitalize">{r.predU === "other" ? "follow-up" : r.predU}</div>
                    <div className="text-xs text-slate-500">{r.predS}</div>
                  </td>
                  <td className="p-3"><Badge ok={r.urgOk} /></td>
                  <td className="p-3"><Badge ok={r.specOk} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Limitations">
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600">
          <li>The test set is small ({m.total} cases) and written by the project team, so these figures are not clinical validation.</li>
          <li>Expected labels were not reviewed by a practising clinician.</li>
          <li>Language models are not fully deterministic, so repeated runs can give slightly different results.</li>
          <li>The system is decision support for choosing a specialty and urgency. It does not diagnose.</li>
        </ul>
      </Section>
    </Shell>
  );
}

/* ---------- small UI helpers ---------- */

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-slate-50">
      <header className="bg-teal-700 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 sm:px-6">
          <div>
            <div className="text-[10px] font-semibold tracking-[0.25em] text-teal-200">TELETRIAGE</div>
            <h1 className="text-xl font-semibold">Evaluation Results</h1>
          </div>
          <a href="/" className="rounded-lg bg-white/15 px-4 py-2 text-sm font-medium hover:bg-white/25">Back to assistant</a>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">{children}</div>
    </main>
  );
}

function Card({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" | "warn" }) {
  const color = tone === "good" ? "text-green-700" : tone === "bad" ? "text-red-700" : tone === "warn" ? "text-amber-700" : "text-slate-900";
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-3xl font-bold ${color}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Mini({ label, value, bad }: { label: string; value: number; bad?: boolean }) {
  return (
    <div className={`rounded-xl p-3 ${bad ? "bg-red-50" : "bg-slate-50"}`}>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-2xl font-bold ${bad ? "text-red-700" : "text-slate-800"}`}>{value}</div>
    </div>
  );
}

function Bars({ items }: { items: { label: string; k: number; n: number }[] }) {
  return (
    <div className="space-y-3">
      {items.map((i) => {
        const p = i.n ? (i.k / i.n) * 100 : 0;
        const color = p >= 90 ? "bg-green-500" : p >= 70 ? "bg-amber-500" : "bg-red-500";
        return (
          <div key={i.label}>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium capitalize text-slate-700">{i.label}</span>
              <span className="text-slate-500">{i.k}/{i.n} · {pct(i.k, i.n)}</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full rounded-full ${color}`} style={{ width: `${p}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
      <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-green-200" /> Correct</span>
      <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-red-200" /> Under-triage (dangerous)</span>
      <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-200" /> Over-triage or follow-up</span>
    </div>
  );
}

function Badge({ ok }: { ok: boolean }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
      {ok ? "Correct" : "Wrong"}
    </span>
  );
}