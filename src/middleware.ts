import { NextRequest, NextResponse } from "next/server";
import {CONSENT_NAME,allowsLanguagePreference} from "@/lib/investor-events";
type Locale = "ar" | "en" | "zh";
const supported = new Set<Locale>(["ar", "en", "zh"]);
function preferredLanguage(header: string | null): Locale {
  const choices = (header || "").split(",").map((part) => {
    const [tag, ...params] = part.trim().split(";");
    const q = params.find((v) => v.trim().startsWith("q="));
    const weight = q ? Number(q.trim().slice(2)) : 1;
    return {tag: tag.toLowerCase(), weight: Number.isFinite(weight) ? weight : 0};
  }).filter((v) => v.weight > 0).sort((a,b) => b.weight - a.weight);
  for (const choice of choices) {
    const base = choice.tag.split("-")[0];
    if (base === "ar" || base === "en" || base === "zh") return base;
  }
  return "ar";
}
function preferred(req: NextRequest): Locale {
  const saved = req.cookies.get("site-language")?.value as Locale | undefined;
  if (saved && supported.has(saved) && allowsLanguagePreference(req.cookies.get(CONSENT_NAME)?.value)) return saved;
  return preferredLanguage(req.headers.get("accept-language"));
}
const REVISED_2026_12_29 = new Set(["/packages", "/services/company-formation", "/services/misa-license", "/services/corporate-banking", "/services/contract-drafting", "/services/premium-residency", "/services/investment-funds", "/guides/company-formation-cost", "/guides/company-formation-timeline", "/guides/jeddah-company-formation", "/guides/remote-company-setup-non-residents", "/faq", "/guides/saudi-arabia-vs-uae-company-formation", "/guides/chinese-investor-guide"]);
function freshness(req: NextRequest, res: NextResponse) {
  const bare = req.nextUrl.pathname.replace(/^\/(ar|en|zh|ur|hi|bn)(?=\/|$)/, "") || "/";
  if (REVISED_2026_12_29.has(bare) || /^\/(ur|hi|bn)(\/|$)/.test(req.nextUrl.pathname)) {
    res.headers.set("Last-Modified", "Tue, 29 Dec 2026 00:00:00 GMT");
    res.headers.set("ETag", `W/"jusur-2026-12-29-${bare.replace(/[^a-z0-9]+/gi, "-")}"`);
  }
  return res;
}
export function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const gap = pathname.match(/^\/(ur|hi|bn)(?=\/|$)/);
  if (gap) {
    const headers = new Headers(req.headers);
    headers.set("x-gap-locale", gap[1]);
    return freshness(req, NextResponse.next({request:{headers}}));
  }
  if (req.nextUrl.searchParams.has("offer")) {
    const target = req.nextUrl.clone();
    target.searchParams.delete("offer");
    return NextResponse.redirect(target, 308);
  }
  if(pathname==='/llms.txt'){
    const target=req.nextUrl.clone();target.pathname='/llms/index.txt';
    return NextResponse.rewrite(target);
  }
  const match = pathname.match(/^\/(ar|en|zh)(?=\/|$)/);
  const lang: Locale = match ? match[1] as Locale : "ar";
  const stripped = match ? pathname.slice(match[0].length) || "/" : pathname;
  // Never redirect APIs, admin, assets or other non-editorial routes.
  if (stripped !== "/" && !stripped.startsWith("/services/") && stripped !== "/packages" && stripped !== "/faq" && stripped !== "/external-articles" && !stripped.startsWith("/guides/") && !stripped.startsWith("/cities/") && stripped !== "/insights" && !stripped.startsWith("/insights/")) return NextResponse.next();
  if (lang === "ar" && match) {
    const target = req.nextUrl.clone();
    target.pathname = stripped;
    return NextResponse.redirect(target, 308);
  }
  if (match) {
    const headers = new Headers(req.headers);
    headers.set("x-site-locale", lang);
    const target = req.nextUrl.clone();
    target.pathname = stripped;
    return freshness(req, NextResponse.rewrite(target, {request:{headers}}));
  }
  // Only the landing page auto-selects a language. Service URLs retain stable
  // canonical URLs, and crawlers always see the default landing page.
  if (pathname === "/" && req.nextUrl.searchParams.get('lang')!=='ar' && !/bot|crawler|spider|google|bing|yandex|baidu|duckduckgo|facebookexternalhit|twitterbot/i.test(req.headers.get("user-agent") || "")) {
    const selected = preferred(req);
    if (selected !== "ar") {
      const target = req.nextUrl.clone();
      target.pathname = `/${selected}`;
      const response = NextResponse.redirect(target, 307);
      response.headers.set("Vary", "Accept-Language, Cookie");
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    }
  }
  const headers = new Headers(req.headers);
  headers.set("x-site-locale", "ar");
  return freshness(req, NextResponse.next({request:{headers}}));
}
export const config = {
  matcher: ["/", "/packages", "/faq", "/external-articles", "/llms.txt", "/services/:path*", "/insights/:path*", "/guides/:path*", "/cities/:path*", "/ar/:path*", "/en/:path*", "/zh/:path*", "/ur/:path*", "/hi/:path*", "/bn/:path*"],
};
