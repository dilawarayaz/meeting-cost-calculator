"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type CurrencyCode =
  | "USD"
  | "EUR"
  | "GBP"
  | "PKR"
  | "INR"
  | "AED"
  | "SAR"
  | "CAD"
  | "AUD"
  | "JPY";

const CURRENCIES: { code: CurrencyCode; label: string; symbol: string; locale: string }[] = [
  { code: "USD", label: "US Dollar", symbol: "$", locale: "en-US" },
  { code: "EUR", label: "Euro", symbol: "€", locale: "de-DE" },
  { code: "GBP", label: "British Pound", symbol: "£", locale: "en-GB" },
  { code: "PKR", label: "Pakistani Rupee", symbol: "Rs", locale: "en-PK" },
  { code: "INR", label: "Indian Rupee", symbol: "₹", locale: "en-IN" },
  { code: "AED", label: "UAE Dirham", symbol: "AED", locale: "en-AE" },
  { code: "SAR", label: "Saudi Riyal", symbol: "SR", locale: "en-SA" },
  { code: "CAD", label: "Canadian Dollar", symbol: "CA$", locale: "en-CA" },
  { code: "AUD", label: "Australian Dollar", symbol: "A$", locale: "en-AU" },
  { code: "JPY", label: "Japanese Yen", symbol: "¥", locale: "ja-JP" },
];

type Attendee = { id: number; name: string; rate: string };

const PRESETS: { label: string; hint: string; attendees: { name: string; rate: number }[] }[] = [
  {
    label: "Quick 1:1",
    hint: "2 people · $60/hr avg",
    attendees: [
      { name: "You", rate: 60 },
      { name: "Teammate", rate: 60 },
    ],
  },
  {
    label: "Small team sync",
    hint: "5 people · $65/hr avg",
    attendees: [
      { name: "Manager", rate: 90 },
      { name: "Developer", rate: 65 },
      { name: "Designer", rate: 60 },
      { name: "QA Engineer", rate: 55 },
      { name: "Product Owner", rate: 85 },
    ],
  },
  {
    label: "Big standup",
    hint: "10 people · $70/hr avg",
    attendees: Array.from({ length: 10 }, (_, i) => ({
      name: `Person ${i + 1}`,
      rate: [95, 80, 75, 70, 70, 65, 65, 60, 60, 55][i],
    })),
  },
  {
    label: "All-hands",
    hint: "20 people · $75/hr avg",
    attendees: Array.from({ length: 20 }, (_, i) => ({
      name: `Person ${i + 1}`,
      rate: 60 + ((i * 7) % 50),
    })),
  },
];

const DURATION_PRESETS = [15, 30, 45, 60, 90, 120];

const STORAGE_KEY = "meeting-cost-calculator-v1";

function fmtMoney(value: number, currency: CurrencyCode, decimals = 2): string {
  const c = CURRENCIES.find((x) => x.code === currency) ?? CURRENCIES[0];
  return (
    c.symbol +
    " " +
    value.toLocaleString(c.locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

function fmtClock(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function verdictFor(cost: number): { text: string; tone: string } {
  if (cost <= 0) return { text: "Add attendees and start the timer to see the cost.", tone: "text-slate-500" };
  if (cost < 50) return { text: "Cheap chat — carry on.", tone: "text-emerald-700" };
  if (cost < 250) return { text: "Reasonable sync — keep it focused.", tone: "text-emerald-700" };
  if (cost < 1000) return { text: "Pricey meeting — make every minute count.", tone: "text-amber-700" };
  return { text: "Could this have been an email?", tone: "text-red-700" };
}

export default function Home() {
  const [attendees, setAttendees] = useState<Attendee[]>([
    { id: 1, name: "You", rate: "60" },
    { id: 2, name: "Teammate", rate: "60" },
    { id: 3, name: "Manager", rate: "90" },
  ]);
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [plannedMinutes, setPlannedMinutes] = useState(30);
  const [elapsed, setElapsed] = useState(0); // seconds
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const nextId = useRef(4);
  const loaded = useRef(false);

  // Restore last setup
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved.attendees) && saved.attendees.length > 0) {
          setAttendees(saved.attendees);
          nextId.current = Math.max(...saved.attendees.map((a: Attendee) => a.id)) + 1;
        }
        if (typeof saved.currency === "string") setCurrency(saved.currency);
        if (typeof saved.plannedMinutes === "number") setPlannedMinutes(saved.plannedMinutes);
      }
    } catch {
      // ignore corrupt storage
    }
    loaded.current = true;
  }, []);

  // Persist setup
  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ attendees, currency, plannedMinutes })
      );
    } catch {
      // storage unavailable — tool still works
    }
  }, [attendees, currency, plannedMinutes]);

  // Live ticking
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsed((e) => e + 0.1), 100);
    return () => clearInterval(t);
  }, [running]);

  const parsed = useMemo(
    () =>
      attendees.map((a) => {
        const n = Number(a.rate);
        return { ...a, value: Number.isFinite(n) && n >= 0 ? n : NaN };
      }),
    [attendees]
  );

  const valid = parsed.every((a) => Number.isFinite(a.value)) && parsed.length > 0;
  const totalHourly = useMemo(
    () => parsed.reduce((sum, a) => sum + (Number.isFinite(a.value) ? a.value : 0), 0),
    [parsed]
  );
  const costPerSecond = totalHourly / 3600;
  const costPerMinute = totalHourly / 60;
  const liveCost = costPerSecond * elapsed;
  const plannedCost = (totalHourly * plannedMinutes) / 60;
  const verdict = verdictFor(plannedCost);
  const maxRate = Math.max(1, ...parsed.map((a) => (Number.isFinite(a.value) ? a.value : 0)));

  const updateAttendee = (id: number, patch: Partial<Attendee>) =>
    setAttendees((list) => list.map((a) => (a.id === id ? { ...a, ...patch } : a)));

  const addAttendee = () => {
    if (attendees.length >= 50) {
      setError("Maximum 50 attendees — that's already a very expensive meeting.");
      return;
    }
    setError("");
    setAttendees((list) => [...list, { id: nextId.current++, name: `Person ${list.length + 1}`, rate: "50" }]);
  };

  const removeAttendee = (id: number) => {
    setError("");
    setAttendees((list) => (list.length <= 1 ? list : list.filter((a) => a.id !== id)));
  };

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setError("");
    setAttendees(
      p.attendees.map((a) => ({ id: nextId.current++, name: a.name, rate: String(a.rate) }))
    );
  };

  const startPause = () => {
    if (!valid) {
      setError("Fix the hourly rates first — every rate must be a number (0 or more).");
      return;
    }
    setError("");
    setRunning((r) => !r);
  };

  const resetTimer = () => {
    setRunning(false);
    setElapsed(0);
  };

  const copySummary = useCallback(async () => {
    const lines = [
      `Meeting cost summary`,
      `Attendees: ${parsed.length} — combined ${fmtMoney(totalHourly, currency, 0)}/hour`,
      `Planned: ${plannedMinutes} min → ${fmtMoney(plannedCost, currency)}`,
      `Elapsed: ${fmtClock(elapsed)} → ${fmtMoney(liveCost, currency)} so far`,
      `Cost per minute: ${fmtMoney(costPerMinute, currency)}`,
      ...parsed.map(
        (a) =>
          `  • ${a.name || "Unnamed"}: ${fmtMoney(Number.isFinite(a.value) ? a.value : 0, currency, 0)}/hr → ${fmtMoney(
            (Number.isFinite(a.value) ? a.value : 0) * (elapsed / 3600),
            currency
          )} so far`
      ),
      `Made with the Meeting Cost Calculator`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Could not copy — clipboard access was blocked by the browser.");
    }
  }, [parsed, totalHourly, currency, plannedMinutes, plannedCost, elapsed, liveCost, costPerMinute]);

  const progress = plannedMinutes > 0 ? Math.min(100, (elapsed / 60 / plannedMinutes) * 100) : 0;
  const overPlanned = elapsed / 60 > plannedMinutes;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600">
          How much is this meeting really costing?
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          Meeting Cost Calculator
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base text-slate-600 sm:text-lg">
          Add everyone in the room, start the timer, and watch the real cost tick
          up — per second, per minute, per person. Share it in the meeting and
          watch the agenda suddenly get shorter.
        </p>
      </header>

      {error && (
        <div className="mx-auto mt-6 max-w-2xl rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
          {error}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        {/* Left: setup */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="text-lg font-bold">Who&apos;s in the meeting?</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter each person&apos;s hourly rate. Use salary ÷ ~160 for a monthly salary.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => applyPreset(p)}
                title={p.hint}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-2">
            {attendees.map((a, i) => (
              <div key={a.id} className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-center text-xs font-bold text-slate-400">{i + 1}</span>
                <input
                  aria-label={`Name of attendee ${i + 1}`}
                  value={a.name}
                  onChange={(e) => updateAttendee(a.id, { name: e.target.value })}
                  placeholder="Name / role"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
                <div className="relative w-28 shrink-0">
                  <input
                    aria-label={`Hourly rate of attendee ${i + 1}`}
                    type="number"
                    min={0}
                    value={a.rate}
                    onChange={(e) => updateAttendee(a.id, { rate: e.target.value })}
                    className={`w-full rounded-lg border px-3 py-2 pr-8 text-right text-sm outline-none focus:ring-2 ${
                      Number.isFinite(parsed[i]?.value)
                        ? "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
                        : "border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-100"
                    }`}
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    /hr
                  </span>
                </div>
                <button
                  onClick={() => removeAttendee(a.id)}
                  disabled={attendees.length <= 1}
                  aria-label={`Remove attendee ${i + 1}`}
                  className="shrink-0 rounded-lg px-2 py-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <button
            onClick={addAttendee}
            className="mt-3 w-full rounded-lg border-2 border-dashed border-slate-300 py-2 text-sm font-semibold text-slate-600 transition hover:border-indigo-400 hover:text-indigo-700"
          >
            + Add attendee
          </button>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.label}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Planned length
              </span>
              <div className="mt-1 flex flex-wrap gap-1">
                {DURATION_PRESETS.map((d) => (
                  <button
                    key={d}
                    onClick={() => setPlannedMinutes(d)}
                    className={`rounded-md px-2 py-2 text-xs font-bold ${
                      plannedMinutes === d
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {d >= 60 ? `${d / 60}h` : `${d}m`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm">
            <div className="flex justify-between py-0.5">
              <span className="text-slate-500">Attendees</span>
              <strong>{parsed.length}</strong>
            </div>
            <div className="flex justify-between py-0.5">
              <span className="text-slate-500">Combined rate</span>
              <strong>{valid ? fmtMoney(totalHourly, currency, 0) + " / hour" : "—"}</strong>
            </div>
            <div className="flex justify-between py-0.5">
              <span className="text-slate-500">Cost per minute</span>
              <strong>{valid ? fmtMoney(costPerMinute, currency) : "—"}</strong>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 mt-1">
              <span className="text-slate-500">Planned {plannedMinutes} min costs</span>
              <strong className="text-indigo-700">
                {valid ? fmtMoney(plannedCost, currency) : "—"}
              </strong>
            </div>
            <p className={`mt-2 text-center text-sm font-semibold ${verdict.tone}`}>{verdict.text}</p>
          </div>
        </section>

        {/* Right: live ticker */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Live cost ticker</h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                running ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500"
              }`}
            >
              {running ? "● LIVE — money is burning" : "○ Paused"}
            </span>
          </div>

          <div className="mt-4 rounded-2xl bg-slate-900 px-4 py-6 text-center text-white sm:px-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              This meeting has cost so far
            </p>
            <p className="mt-1 font-mono text-4xl font-extrabold tracking-tight tabular-nums sm:text-6xl">
              {fmtMoney(liveCost, currency)}
            </p>
            <p className="mt-3 font-mono text-xl tabular-nums text-slate-300 sm:text-2xl">
              ⏱ {fmtClock(elapsed)}
              <span className="ml-3 text-base text-slate-400">
                {fmtMoney(costPerSecond, currency)} / second
              </span>
            </p>
            <div className="mx-auto mt-4 h-2.5 max-w-md overflow-hidden rounded-full bg-slate-700">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  overPlanned ? "bg-red-500" : "bg-indigo-500"
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {overPlanned
                ? `Over the planned ${plannedMinutes} minutes by ${Math.floor(elapsed / 60 - plannedMinutes)} min — extra cost ${fmtMoney(
                    liveCost - plannedCost,
                    currency
                  )}`
                : `${Math.max(0, plannedMinutes - Math.floor(elapsed / 60))} min left of the planned ${plannedMinutes} min`}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={startPause}
              className={`flex-1 rounded-xl px-4 py-3 text-sm font-bold text-white transition ${
                running ? "bg-amber-500 hover:bg-amber-600" : "bg-indigo-600 hover:bg-indigo-700"
              }`}
            >
              {running ? "⏸ Pause timer" : "▶ Start meeting timer"}
            </button>
            <button
              onClick={resetTimer}
              className="rounded-xl bg-slate-100 px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-200"
            >
              Reset
            </button>
            <button
              onClick={copySummary}
              className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
            >
              {copied ? "✓ Copied!" : "Copy summary"}
            </button>
          </div>

          <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-500">
            Cost per person — so far
          </h3>
          <div className="mt-2 space-y-2">
            {parsed.map((a) => {
              const v = Number.isFinite(a.value) ? a.value : 0;
              const share = (v * elapsed) / 3600;
              return (
                <div key={a.id} className="flex items-center gap-3 text-sm">
                  <span className="w-32 shrink-0 truncate font-medium">{a.name || "Unnamed"}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${(v / maxRate) * 100}%` }}
                    />
                  </div>
                  <span className="w-28 shrink-0 text-right font-mono tabular-nums">
                    {fmtMoney(share, currency)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-6 rounded-xl bg-indigo-50 p-4 text-sm text-indigo-900">
            <strong>Why this matters:</strong> a 30-minute meeting with 8 people at
            $70/hr costs <strong>$280</strong> — every single time. Shorter meetings,
            fewer people, and a clear agenda are the cheapest productivity tools
            that exist.
          </div>
        </section>
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          {
            t: "Live, per-second ticker",
            d: "See the cost climb in real time — the fastest way to end a meeting on time.",
          },
          {
            t: "Any team, any currency",
            d: "1 to 50 people, 10 currencies, individual hourly rates, and one-click presets.",
          },
          {
            t: "Share the receipt",
            d: "Copy a plain-text cost summary and paste it into the meeting notes or chat.",
          },
        ].map((f) => (
          <div key={f.t} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-bold">{f.t}</h3>
            <p className="mt-1 text-sm text-slate-600">{f.d}</p>
          </div>
        ))}
      </section>

      <footer className="mt-10 border-t border-slate-200 pt-4 text-center text-xs text-slate-400">
        Your setup is saved in your browser (localStorage) — nothing is uploaded
        anywhere. Built with Next.js, React, TypeScript &amp; Tailwind CSS.
      </footer>
    </main>
  );
}
