// One-time owner-authorized FAQ trim endpoint (2026-12-21). Token-gated by
// SHA-256 hash; removed in the follow-up PR after execution. Actions:
// export current FAQs (pre-change backup) and replace FAQs with the approved
// 120-item set (42 ar / 40 en / 38 zh), archiving the pruned set in content.
import { NextRequest, NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { getSupabaseCredentials } from "@/lib/storage-mode";

export const dynamic = "force-dynamic";
const TOKEN_HASH = "72bd9fd99e0141a66ad6fe4da88afe1eaa5bb8f7207b5d5743428a7c4b04ea31";

function authorized(req: NextRequest): boolean {
  const token = req.headers.get("x-repair-token") || "";
  const hash = createHash("sha256").update(token).digest();
  const expected = Buffer.from(TOKEN_HASH, "hex");
  return hash.length === expected.length && timingSafeEqual(hash, expected);
}

async function rest(path: string, method: string, body?: unknown, prefer?: string) {
  const cfg = getSupabaseCredentials();
  if (!cfg) throw new Error("storage_unavailable");
  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    cache: "no-store",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text.slice(0, 300); }
  return { status: res.status, data };
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const action = body.action as string;
  const now = new Date().toISOString();
  try {
    const got = await rest("content_store?id=eq.1&select=content,updated_at", "GET");
    const rows = got.data as Array<{ content: Record<string, unknown>; updated_at: string }>;
    if (!rows?.length) return NextResponse.json({ error: "content_missing" }, { status: 500 });
    const content = rows[0].content;
    const faqs = (content.faqs as Array<Record<string, unknown>>) || [];
    if (action === "export") {
      return NextResponse.json({ count: faqs.length, updatedAt: rows[0].updated_at, faqs });
    }
    if (action === "replace") {
      const next = body.faqs as Array<{ q: string; a: string; lang: string }>;
      if (!Array.isArray(next) || next.length !== 120) {
        return NextResponse.json({ error: "expected_120" }, { status: 400 });
      }
      const counts: Record<string, number> = {};
      for (const f of next) {
        if (!f.q?.trim() || !f.a?.trim() || !["ar", "en", "zh"].includes(f.lang)) {
          return NextResponse.json({ error: "invalid_faq" }, { status: 400 });
        }
        counts[f.lang] = (counts[f.lang] || 0) + 1;
      }
      if (counts.ar !== 42 || counts.en !== 40 || counts.zh !== 38) {
        return NextResponse.json({ error: "bad_lang_counts", counts }, { status: 400 });
      }
      if (faqs.length === 120) {
        return NextResponse.json({ alreadyDone: true, count: 120 });
      }
      content.faqArchive20261221 = faqs;
      content.faqs = next;
      content.updatedAt = now;
      const patched = await rest(
        `content_store?id=eq.1&updated_at=eq.${encodeURIComponent(rows[0].updated_at)}`,
        "PATCH", { content, updated_at: now }, "return=representation");
      const ok = Array.isArray(patched.data) && patched.data.length === 1;
      return NextResponse.json({
        patched: ok ? 1 : patched.status,
        before: faqs.length, after: next.length, counts,
        archived: faqs.length,
      }, { status: ok ? 200 : 500 });
    }
    return NextResponse.json({ error: "unknown_action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
