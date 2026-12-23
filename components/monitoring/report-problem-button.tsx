"use client";

import { useState } from "react";

const TOPICS = [
  { value: "site", label: "Something on the website isn't working" },
  { value: "admin", label: "Editing content in the admin" },
  { value: "payments", label: "Payments" },
  { value: "other", label: "Something else" },
];

const toBase64 = (f: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(f);
  });

/** "Report a problem" for the site's admins: they describe what went wrong (optionally with a screenshot) and the ZeoFex team is told at once. */
export function ReportProblemButton() {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("site");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit() {
    if (note.trim().length < 5) return setMsg({ ok: false, text: "Tell us a little about what happened." });
    if (file && file.size > 1_000_000) return setMsg({ ok: false, text: "The screenshot is too big. Please use one under 1 MB." });
    setBusy(true);
    setMsg(null);
    try {
      const screenshot = file ? { mime: file.type, base64: await toBase64(file) } : undefined;
      const res = await fetch("/api/zf-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "REPORT", topic, note, url: location.pathname, screenshot }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not send");
      setNote("");
      setFile(null);
      setMsg({ ok: true, text: "Thank you. The ZeoFex team has your report and will look at it." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not send. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  const close = () => {
    setOpen(false);
    setMsg(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white/95 px-3 py-2 text-xs font-medium text-neutral-800 shadow-md backdrop-blur hover:bg-neutral-50"
      >
        <span aria-hidden>🛟</span> Report a problem
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="zf-report-title" onClick={(e) => e.target === e.currentTarget && close()}>
          <div className="w-full max-w-md rounded-2xl bg-white p-5 text-neutral-900 shadow-xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 id="zf-report-title" className="text-lg font-semibold">Report a problem</h2>
                <p className="text-sm text-neutral-500">Tell us what went wrong. The ZeoFex team gets it straight away.</p>
              </div>
              <button type="button" aria-label="Close" onClick={close} className="rounded-full px-2 py-1 text-neutral-500 hover:bg-neutral-100">
                ×
              </button>
            </div>
            <div className="space-y-3">
              <label className="block text-sm font-medium">
                What is it about?
                <select className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  {TOPICS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium">
                What happened?
                <textarea className="mt-1 min-h-28 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: saving a blog post shows an error." />
              </label>
              <label className="block text-sm font-medium">
                Screenshot (optional)
                <input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
              <p className="text-xs text-neutral-500">Please don&apos;t include passwords or card numbers.</p>
              {msg && <p className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={close} className="rounded-lg border border-neutral-200 px-4 py-2 text-sm font-medium hover:bg-neutral-50">Close</button>
              <button type="button" onClick={submit} disabled={busy} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-60">
                {busy ? "Sending…" : "Send report"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
