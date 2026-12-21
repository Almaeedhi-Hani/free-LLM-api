"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.topicNodes = void 0;
exports.topicNodeById = topicNodeById;
exports.siteTopicPath = siteTopicPath;
exports.topicRelatedLiveNodes = topicRelatedLiveNodes;
exports.suggestInternalLinks = suggestInternalLinks;
exports.validateContentTree = validateContentTree;
exports.topicTreeForAgent = topicTreeForAgent;
const content_tree_json_1 = __importDefault(require("../data/content-tree.json"));
exports.topicNodes = content_tree_json_1.default.nodes;
function topicNodeById(id) { return exports.topicNodes.find(node => node.id === id); }
function siteTopicPath(id) { return topicNodeById(id)?.route || null; }
function topicRelatedLiveNodes(id) {
    const node = topicNodeById(id);
    if (!node)
        return [];
    const related = [...(node.related_nodes || []), ...(node.parent_id ? [node.parent_id] : [])];
    return Array.from(new Set(related)).map(topicNodeById).filter((x) => Boolean(x?.route && x?.id !== id));
}
/** Suggest existing, relevant internal destinations. Never suggest unpublished tree nodes.
 * These are candidates for human editorial review, not automatically inserted links. */
function suggestInternalLinks(topicId, locale, limit = 4) {
    const node = topicNodeById(topicId);
    if (!node || !['ar', 'en', 'zh'].includes(locale))
        return [];
    const related = topicRelatedLiveNodes(topicId);
    const parent = node.parent_id ? topicNodeById(node.parent_id) : undefined;
    const ordered = [...(parent?.route ? [parent] : []), ...related];
    const seen = new Set();
    return ordered.filter(n => {
        if (!n.route || n.id === topicId || n.route === node.route || n.route === '/insights' || seen.has(n.route))
            return false;
        seen.add(n.route);
        return true;
    }).slice(0, Math.max(0, Math.min(6, Math.trunc(limit) || 0))).map(n => ({ node_id: n.id, route: n.route, anchor: n.primary_keyword[locale] }));
}
function validateContentTree() {
    const byId = new Map(exports.topicNodes.map(n => [n.id, n]));
    if (byId.size !== exports.topicNodes.length)
        throw Error("Duplicate topic IDs");
    for (const node of exports.topicNodes) {
        if (node.parent_id && !byId.has(node.parent_id))
            throw Error("Orphan topic " + node.id);
        if (node.id === node.parent_id)
            throw Error("Self parent " + node.id);
        for (const ref of node.related_nodes)
            if (!byId.has(ref))
                throw Error("Broken topic reference " + ref);
        for (const lang of ["ar", "en", "zh"]) {
            if (!node.primary_keyword[lang] || !node.main_question[lang])
                throw Error("Missing " + lang + " topic context " + node.id);
        }
        const visited = new Set();
        let parent = node.parent_id;
        while (parent) {
            if (visited.has(parent) || parent === node.id)
                throw Error("Topic tree cycle at " + node.id);
            visited.add(parent);
            parent = byId.get(parent)?.parent_id || null;
        }
        if (node.route && !/^\/(?:$|[a-z0-9/\-]+$)/.test(node.route))
            throw Error("Unexpected live route " + node.id);
    }
    return { nodes: exports.topicNodes.length, live: exports.topicNodes.filter(n => n.route).length, planned: exports.topicNodes.filter(n => !n.route).length };
}
function topicTreeForAgent() {
    validateContentTree();
    return exports.topicNodes.map(n => ({ id: n.id, parent: n.parent_id, status: n.route ? "live" : "planned", live_route: n.route, intent: n.intent, primary_keyword: n.primary_keyword, question: n.main_question, schema_candidates: n.schema_candidates, related: n.related_nodes, official_sources_for_manual_verification: n.official_sources }));
}
