import { NextRequest, NextResponse } from "next/server";
import { CLIENT_NAME, currentAdmin } from "@/lib/monitoring/current-admin";
import { allowReport, reportIncident } from "@/lib/monitoring/zeofex-monitor";

const TOPICS: Record<string, { label: string; payment: boolean }> = {
  site: { label: "Website not working", payment: false },
  admin: { label: "Admin and content editing", payment: false },
  payments: { label: "Payments", payment: true },
  other: { label: "Something else", payment: false },
};
const SHOT_TYPES = ["image/png", "image/jpeg", "image/webp"];
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);

/**
 * Browser errors and "Report a problem" from the site and its admins, passed on to the ZeoFex Workspace. The browser never sees the Workspace secret: this route signs on the server.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowReport(`zf-report:${ip}`)) return NextResponse.json({ error: "Too many reports. Try again in a few minutes." }, { status: 429 });
  const raw = await req.text();
  if (raw.length > 1_500_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  // Which client and which of their admins, if one is signed in (never trusted from the browser).
  let customerRef: string | undefined;
  let customerName: string | undefined;
  let reporterName: string | undefined;
  let reporterRole: string | undefined;
  try {
    const who = await currentAdmin();
    if (who) {
      customerRef = who.id;
      customerName = CLIENT_NAME;
      reporterName = who.name;
      reporterRole = who.role;
    }
  } catch {
    /* not signed in */
  }

  if (b.kind === "REPORT") {
    // Reports come from the admin area only, so strangers can't fill the board.
    if (!customerRef) return NextResponse.json({ error: "Please sign in to the admin first." }, { status: 401 });
    const topic = TOPICS[String(b.topic)] ?? TOPICS.other!;
    const note = str(b.note, 2000)?.trim();
    if (!note || note.length < 5) return NextResponse.json({ error: "Tell us what happened." }, { status: 422 });
    let screenshot: { mime: string; base64: string } | undefined;
    const s = b.screenshot as { mime?: unknown; base64?: unknown } | undefined;
    if (s && typeof s.mime === "string" && SHOT_TYPES.includes(s.mime) && typeof s.base64 === "string" && s.base64.length < 1_400_000) screenshot = { mime: s.mime, base64: s.base64 };
    await reportIncident({
      kind: "REPORT",
      title: `${topic.label}: ${note.split("\n")[0]!.slice(0, 120)}`,
      message: "Report a problem",
      url: str(b.url, 500),
      category: topic.payment ? "PAYMENT" : "GENERAL",
      customerRef,
      customerName,
      reporterName,
      reporterRole,
      userNote: note,
      data: { topic: String(b.topic ?? "other"), userAgent: req.headers.get("user-agent")?.slice(0, 200) },
      screenshot,
    });
    return NextResponse.json({ ok: true });
  }

  const title = str(b.title, 200);
  if (!title) return NextResponse.json({ ok: true });
  await reportIncident({
    kind: "BROWSER",
    title,
    message: str(b.message, 2000),
    stack: str(b.stack, 8000),
    url: str(b.url, 500),
    customerRef,
    customerName,
    reporterName,
    reporterRole,
    data: { userAgent: req.headers.get("user-agent")?.slice(0, 200) },
  });
  return NextResponse.json({ ok: true });
}
