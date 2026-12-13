const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Riyadh", calendar: "gregory", numberingSystem: "latn",
  year: "numeric", month: "2-digit", day: "2-digit",
});
const displayFormats = {
  ar: new Intl.DateTimeFormat("ar-SA", {calendar: "gregory", numberingSystem: "latn", timeZone: "UTC", dateStyle: "long"}),
  en: new Intl.DateTimeFormat("en-GB", {timeZone: "UTC", dateStyle: "long"}),
  zh: new Intl.DateTimeFormat("zh-CN", {timeZone: "UTC", dateStyle: "long"}),
};
type Language = keyof typeof displayFormats;
type Reference = {url: string; marker: RegExp; pdf?: true};

export const publicReviewReferences = {
  "misa-license": {url: "https://misa.gov.sa/activities/laws-regulations-copy/", marker: /Updated Investment Law/i},
  "company-formation": {url: "https://misa.gov.sa/app/uploads/2026/11/Investor_Guide_13_04_EN.pdf", marker: /^%PDF-/, pdf: true},
  "corporate-banking": {url: "https://rulebook.sama.gov.sa/en/account-opening-rules", marker: /Account Opening Rules/i},
  "contract-drafting": {url: "https://www.moj.gov.sa/ar/eServices/Pages/10abd1a2-a4c2-4951-a464-ac926eb24417.aspx", marker: /دليل المحامين الممارسين/},
  "investment-funds": {url: "https://cma.gov.sa/en/RulesRegulations/Regulations/Pages/default.aspx", marker: /Implementing Regulations/i},
} satisfies Record<string, Reference>;
type ReviewScope = keyof typeof publicReviewReferences;
const originalReview = "2026-11-13";
const retryDelay = 60 * 60 * 1000;

export function riyadhReviewDay(now: Date) {
  const parts = dayFormat.formatToParts(now);
  return ["year", "month", "day"].map(type => parts.find(p => p.type === type)!.value).join("-");
}

export function formatReviewDate(date: string, lang: Language) {
  return displayFormats[lang].format(new Date(date + "T00:00:00Z"));
}

export async function checkPublicReference(ref: Reference, request = fetch) {
  try {
    const response = await request(ref.url, {
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(4500),
    });
    try {
      if (!response.ok || !response.body) return false;
      const kind = response.headers.get("content-type") ?? "";
      if (ref.pdf ? !/^application\/pdf\b/i.test(kind) : !/^text\/html\b/i.test(kind)) return false;
      const reader = response.body.getReader();
      try {
        const decoder = new TextDecoder();
        let prefix = "";
        const limit = ref.pdf ? 128 : 65536;
        while (prefix.length < limit) {
          const {done, value} = await reader.read();
          if (done) break;
          prefix += decoder.decode(value, {stream: true});
          if (ref.pdf ? ref.marker.test(prefix) : /<\/title\s*>/i.test(prefix)) break;
        }
        const title = prefix.slice(0, limit).match(/<title\b[^>]*>([^<]+)<\/title\s*>/i)?.[1];
        return ref.marker.test(ref.pdf ? prefix : title ?? "");
      } finally {
        await reader.cancel().catch(() => {});
      }
    } finally {
      if (response.body && !response.body.locked) await response.body.cancel().catch(() => {});
    }
  } catch {
    return false;
  }
}

export function createPublicSourceReviewer(
  check: (ref: Reference) => Promise<boolean> = checkPublicReference,
  now = () => new Date(),
) {
  type State = {day: string; lastGood: string; retryAt: number; pending?: Promise<string>};
  const states = new Map<string, State>();
  return async function review(scope: string): Promise<string> {
    const start = now();
    const day = riyadhReviewDay(start);
    const refs = scope === "home"
      ? [publicReviewReferences['misa-license'], publicReviewReferences['corporate-banking']]
      : Object.prototype.hasOwnProperty.call(publicReviewReferences, scope) ? [publicReviewReferences[scope as ReviewScope]] : [];
    if (!refs.length) return originalReview;
    const old = states.get(scope);
    if (old?.day === day) {
      if (old.pending) return old.pending;
      if (old.lastGood === day || old.retryAt > start.getTime()) return old.lastGood;
    }
    const state: State = {day, lastGood: old?.lastGood ?? originalReview, retryAt: 0};
    states.set(scope, state);
    state.pending = (async () => {
      try {
        const results = await Promise.all(refs.map(ref => Promise.resolve().then(() => check(ref))));
        if (results.every(Boolean) && riyadhReviewDay(now()) === day) state.lastGood = day;
      } catch {
        // An unavailable source does not advance the public date.
      } finally {
        state.retryAt = now().getTime() + retryDelay;
        state.pending = undefined;
      }
      return state.lastGood;
    })();
    return state.pending;
  };
}

export const reviewPublicSources = createPublicSourceReviewer();
