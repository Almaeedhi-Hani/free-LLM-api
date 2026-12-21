// One-time owner-authorized repair endpoint (2026-12-21). Token-gated by
// SHA-256 hash; removed in the follow-up PR after execution. Performs only:
// goals reset to the 8 approved goals, guide upsert + duplicate merge,
// FAQ prune to an explicit keep-list (pruned items archived, not deleted).
import { NextRequest, NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { getSupabaseCredentials } from "@/lib/storage-mode";

export const dynamic = "force-dynamic";
const TOKEN_HASH = "4e808170420314d7195bd41c693af8f3068c07816f530932ef6dfe3c2238bfa2";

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
  return { status: res.status, data, range: res.headers.get("content-range") };
}

const GOALS: Array<[string, string, string]> = [
  ["G1 — فهرسة الأساس", "تأكيد فهرسة الصفحات الأساسية في Search Console وتوثيق أسباب استبعاد أي صفحة", "high"],
  ["G2 — ثقة وهوية", "هوية ظاهرة كاملة ودومين حقيقي عند قرار المالك", "high"],
  ["G3 — صفحة التكلفة تحوّل", "صفحة تكلفة حقيقية بأتعاب ظاهرة ورسوم حكومية منفصلة تقود لاستشارة واتساب", "high"],
  ["G4 — حضور صيني", "دليل صيني أصيل يظهر في بحث صيني ويقود لاستشارة", "medium"],
  ["G5 — إنهاء التنافس الداخلي", "صفحة قانونية واحدة لكل نية مع تحويلات 301 من المكرر", "high"],
  ["G6 — FAQ موثوق", "أسئلة مختصرة موثقة بمصادر رسمية 30-45 لكل لغة", "medium"],
  ["G7 — قمع واتساب يُقاس", "قياس نقرات واتساب والاستشارات والطلبات دون وعود", "high"],
  ["G8 — ترجمة المجموعة الباقية فقط", "ترجمة أصلية EN/ZH للصفحات الباقية بعد الدمج فقط", "medium"],
];

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const action = body.action as string;
  const now = new Date().toISOString();
  try {
    if (action === "goals") {
      const cancelled = await rest("agent_goals?status=eq.open", "PATCH",
        { status: "cancelled", completed_at: now, updated_at: now }, "return=representation");
      const existing = await rest("agent_goals?select=title&status=eq.open", "GET");
      const have = new Set((existing.data as Array<{ title: string }>).map((g) => g.title));
      const toInsert = GOALS.filter(([t]) => !have.has(t)).map(([title, description, priority]) => ({
        title, description, priority, status: "open",
        evidence: { source: "owner-approved-2026-12-21", legacy: "278 goals classified into 8" },
        success_metrics: { review: "28-day GSC window, split by language" },
        confidence: "medium",
      }));
      const inserted = toInsert.length
        ? await rest("agent_goals", "POST", toInsert, "return=representation")
        : { status: 200, data: [] };
      return NextResponse.json({
        cancelled: Array.isArray(cancelled.data) ? cancelled.data.length : cancelled.status,
        inserted: Array.isArray(inserted.data) ? inserted.data.length : inserted.status,
      });
    }
    if (action === "content") {
      const got = await rest("content_store?id=eq.1&select=content,updated_at", "GET");
      const rows = got.data as Array<{ content: Record<string, unknown>; updated_at: string }>;
      if (!rows?.length) return NextResponse.json({ error: "content_missing" }, { status: 500 });
      const content = rows[0].content;
      const items = (content.editorialItems as Array<Record<string, unknown>>) || [];
      let upserted = 0, merged = 0;
      for (const guide of (body.guides || []) as Array<Record<string, unknown>>) {
        const idx = items.findIndex((i) => i.lang === guide.lang && i.slug === guide.slug && i.kind === "guide");
        if (idx >= 0) items[idx] = { ...items[idx], ...guide, updatedAt: now };
        else items.push({ ...guide, createdAt: now, updatedAt: now });
        upserted++;
      }
      const mergeSlugs = new Set<string>(body.mergeSlugs || []);
      for (const item of items) {
        if (item.kind === "guide" && mergeSlugs.has(item.slug as string) && item.status === "approved") {
          item.status = "rejected";
          item.updatedAt = now;
          (item as Record<string, unknown>).merged_into = body.mergedInto || "canonical-guide-2026-12-21";
          merged++;
        }
      }
      content.editorialItems = items;
      let faqKept = -1, faqArchived = 0;
      if (Array.isArray(body.faqKeepTitles) && body.faqKeepTitles.length) {
        const keep = new Set<string>(body.faqKeepTitles);
        const faqs = (content.faqs as Array<Record<string, unknown>>) || [];
        const kept = faqs.filter((f) => keep.has(f.q as string));
        const pruned = faqs.filter((f) => !keep.has(f.q as string));
        if (kept.length >= 60) {
          content.faqs = kept;
          content.faqArchive20261221 = pruned;
          faqKept = kept.length; faqArchived = pruned.length;
        }
      }
      const drafts = (content.drafts as Array<Record<string, unknown>>) || [];
      const rejectedDrafts = drafts.filter((d) => d.status === "rejected");
      if (rejectedDrafts.length) {
        content.drafts = drafts.filter((d) => d.status !== "rejected");
        content.draftArchive20261221 = rejectedDrafts;
      }
      content.updatedAt = now;
      const patched = await rest(
        `content_store?id=eq.1&updated_at=eq.${encodeURIComponent(rows[0].updated_at)}`,
        "PATCH", { content, updated_at: now }, "return=representation");
      return NextResponse.json({
        patched: Array.isArray(patched.data) ? patched.data.length : patched.status,
        upserted, merged, faqKept, faqArchived,
        draftsArchived: rejectedDrafts.length,
      });
    }
    return NextResponse.json({ error: "unknown_action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
