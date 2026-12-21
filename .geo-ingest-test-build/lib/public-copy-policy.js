"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasPublicCopyNotice = hasPublicCopyNotice;
exports.hasEditorialPublicCopyNotice = hasEditorialPublicCopyNotice;
const public_copy_policy_json_1 = __importDefault(require("../data/public-copy-policy.json"));
const rules = public_copy_policy_json_1.default.map(p => new RegExp(p, 'i'));
function hasPublicCopyNotice(value) {
    if (typeof value !== 'string')
        return false;
    const normalized = value.normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/\s+/g, ' ');
    return rules.some(r => r.test(normalized));
}
function hasEditorialPublicCopyNotice(e) {
    return [e.title, e.summary, e.body, ...(e.sections || []).flatMap(s => [s.h2, s.body, ...(s.subsections || []).flatMap(h => [h.h3, h.body])]), ...(e.internal_links || []).map(l => l.anchor)].some(hasPublicCopyNotice);
}
