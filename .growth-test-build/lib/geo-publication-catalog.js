"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.catalogProofUrl = catalogProofUrl;
exports.isCatalogProofUrl = isCatalogProofUrl;
exports.catalogProofPage = catalogProofPage;
exports.catalogFeeFaqAnswer = catalogFeeFaqAnswer;
const package_offers_1 = require("./package-offers");
const ROOT = 'https://free-llm-api-1-didl.onrender.com';
function catalogProofUrl(locale) { return ROOT + (locale === 'ar' ? '' : '/' + locale) + '/packages'; }
function isCatalogProofUrl(url) { return ['ar', 'en', 'zh'].some(l => catalogProofUrl(l) === url); }
/** Only exact current approved product names, features and exclusions. No
 * general regulatory inference, prices, pitch/eligibility claims or new offers. */
function catalogProofPage(locale) {
    const fields = [package_offers_1.packageDisclosure[locale], ...package_offers_1.packageOffers.flatMap(p => [p.title[locale], ...p.features.map(f => f[locale]), p.exclusions[locale]])];
    const sentences = Array.from(new Set(fields.flatMap(s => s.split(/[.!?]+(?:\s+|$)|[。！？؟]+\s*|\n+/)).map(s => s.normalize('NFC').replace(/\s+/g, ' ').trim()).filter(Boolean)));
    return { url: catalogProofUrl(locale), sentences };
}
/** Narrow deterministic repair for the known fee-boundary FAQ. It copies only
 * the existing published disclosure, never a new statutory fee or legal rule. */
function catalogFeeFaqAnswer(question, locale) {
    const q = question.normalize('NFKC').trim().toLowerCase().replace(/[?？؟]+$/, '').trim().replace(/\s+/g, ' ');
    const questions = { en: ['are professional package fees the same as saudi government fees'], ar: ['هل أتعاب الباقات المهنية هي نفسها الرسوم الحكومية السعودية'], zh: ['专业服务套餐费用与沙特政府规费相同吗'] };
    return questions[locale].includes(q) ? package_offers_1.packageDisclosure[locale] : null;
}
