import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { gapContent, gapRoutes, gapAlternates, gapUrl, GAP_LANGS, SITE, type GapLang } from "@/lib/gap-languages";
import PackagePriceBlock from "@/components/PackagePriceBlock";

type Page = { title: string; desc: string; lead: string; sections: { h: string; p: string[] }[]; faq: [string, string][] };

function resolve(lang: GapLang, slug?: string[]) {
  const path = (slug ?? []).join("/");
  const key = gapRoutes[path];
  if (!key) return null;
  const c = gapContent[lang] as unknown as { dir: string; label: string; brand: string; nav: Record<string, string>; pages: Record<string, Page> };
  return { path, key, c, page: c.pages[key] };
}

export function gapMetadata(lang: GapLang, slug?: string[]): Metadata {
  const r = resolve(lang, slug);
  if (!r) return {};
  const url = gapUrl(lang, r.path);
  return {
    title: r.page.title,
    description: r.page.desc,
    alternates: { canonical: url, languages: gapAlternates(r.path) },
    openGraph: { title: r.page.title, description: r.page.desc, url, siteName: "Jusur Investment", type: "article", locale: { ur: "ur_PK", hi: "hi_IN", bn: "bn_BD" }[lang], images: [{ url: SITE + "/media/riyadh-monochrome.webp", width: 1600, height: 1067, alt: "Jusur Investment — Saudi Arabia" }] },
    twitter: { card: "summary_large_image", title: r.page.title, description: r.page.desc, images: [SITE + "/media/riyadh-monochrome.webp"] },
    robots: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" },
  };
}

export default function GapLanguagePage({ lang, slug }: { lang: GapLang; slug?: string[] }) {
  const r = resolve(lang, slug);
  if (!r) notFound();
  const { c, page, path } = r!;
  const nav: [string, string][] = [
    ["", c.nav.home], ["packages", c.nav.packages], ["guides/company-formation-cost", c.nav.cost],
    ["services/company-formation", c.nav.services], ["guides/investor-guide", c.nav.articles],
  ];
  const related: [string, string][] = Object.entries(gapRoutes)
    .filter(([p]) => p && p !== path)
    .map(([p, k]) => [p, c.pages[k].title.split("|")[0].trim()]);
  const schema = [
    { "@context": "https://schema.org", "@type": "Article", headline: page.title, description: page.desc, inLanguage: lang, author: { "@id": SITE + "/#organization" }, mainEntityOfPage: gapUrl(lang, path) },
    { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: lang, mainEntity: page.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "Organization", "@id": SITE + "/#organization", name: "Jusur Investment", alternateName: c.brand, url: SITE, areaServed: "SA", address: { "@type": "PostalAddress", addressLocality: "Jeddah", addressCountry: "SA" }, sameAs: ["https://www.instagram.com/jusur.investment", "https://medium.com/@jusurinvestment"] },
  ];
  return (
    <article lang={lang} dir={c.dir} className="guide-page" style={{ maxWidth: 860, margin: "0 auto", padding: "32px 20px 56px", lineHeight: 1.9 }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <nav aria-label={c.label} style={{ display: "flex", flexWrap: "wrap", gap: 14, marginBottom: 24 }}>
        {nav.map(([p, label]) => <a key={p} href={`/${lang}${p ? "/" + p : ""}`}>{label}</a>)}
        {GAP_LANGS.filter((l) => l !== lang).map((l) => <a key={l} href={`/${l}${path ? "/" + path : ""}`} hrefLang={l}>{(gapContent[l] as { label: string }).label}</a>)}
        <a href="/en" hrefLang="en">English</a>
        <a href="/" hrefLang="ar">العربية</a>
        <a href="/zh" hrefLang="zh-Hans">中文</a>
      </nav>
      <h1>{page.title}</h1>
      <p className="guide-lead" style={{ fontSize: "1.12em" }}>{page.lead}</p>
      <PackagePriceBlock lang={lang} />
      {page.sections.map((s) => (
        <section key={s.h}><h2>{s.h}</h2>{s.p.map((x, i) => <p key={i}>{x}</p>)}</section>
      ))}
      <section>
        {page.faq.map(([q, a]) => <div key={q}><h3>{q}</h3><p>{a}</p></div>)}
      </section>
      <p>
        <a href="https://wa.me/966545059528" rel="noopener" style={{ display: "inline-block", background: "#B8860B", color: "#111827", padding: "12px 26px", borderRadius: 999, fontWeight: 700, textDecoration: "none" }}>{c.nav.whatsapp}</a>
      </p>
      <footer style={{ marginTop: 32, borderTop: "1px solid rgba(184,134,11,.45)", paddingTop: 16 }}>
        <p>{c.brand} · Jusur Investment · Jeddah, Saudi Arabia · Commercial Registration No. 7036917123</p>
      </footer>
      <nav className="guide-links" aria-label="Related" style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 28 }}>
        {related.map(([p, label]) => <a key={p} href={`/${lang}/${p}`}>{label}</a>)}
      </nav>
    </article>
  );
}
