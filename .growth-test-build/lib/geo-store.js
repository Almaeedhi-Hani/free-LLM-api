"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvalidStateError = exports.PageAlreadyExistsError = exports.VersionConflictError = void 0;
exports.getPage = getPage;
exports.createPage = createPage;
exports.updatePage = updatePage;
exports.listVersions = listVersions;
exports.rollbackPage = rollbackPage;
exports.logAudit = logAudit;
exports.createJob = createJob;
exports.updateJob = updateJob;
exports.createRun = createRun;
exports.finishRun = finishRun;
exports.createApproval = createApproval;
exports.reviewApproval = reviewApproval;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const crypto_1 = require("crypto");
const storage_mode_1 = require("./storage-mode");
/** Thrown when a write is based on a stale page version. */
class VersionConflictError extends Error {
    constructor(expectedVersion, currentVersion) {
        super(`Version conflict: expected version ${expectedVersion}, ` +
            (currentVersion === null ? 'but the page no longer exists' : `current version is ${currentVersion}`));
        this.expectedVersion = expectedVersion;
        this.currentVersion = currentVersion;
        this.code = 'VERSION_CONFLICT';
        this.name = 'VersionConflictError';
    }
}
exports.VersionConflictError = VersionConflictError;
class PageAlreadyExistsError extends Error {
    constructor(slug) {
        super(`Page with slug "${slug}" already exists`);
        this.slug = slug;
        this.code = 'PAGE_EXISTS';
        this.name = 'PageAlreadyExistsError';
    }
}
exports.PageAlreadyExistsError = PageAlreadyExistsError;
class InvalidStateError extends Error {
    constructor(message) {
        super(message);
        this.code = 'INVALID_STATE';
        this.name = 'InvalidStateError';
    }
}
exports.InvalidStateError = InvalidStateError;
// ---------------------------------------------------------------------------
// Local file storage (development / tests / build phase only)
// ---------------------------------------------------------------------------
let fileLock = Promise.resolve();
function withFileLock(fn) {
    const run = fileLock.then(fn);
    fileLock = run.then(() => undefined, () => undefined);
    return run;
}
function fileDir() {
    const dir = process.env.GEO_STORE_PATH || path_1.default.join(process.cwd(), 'geo-store');
    fs_1.default.mkdirSync(dir, { recursive: true });
    return dir;
}
function filePath(name) {
    return path_1.default.join(fileDir(), name);
}
function readFile(name) {
    try {
        const raw = fs_1.default.readFileSync(filePath(name), 'utf-8');
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    }
    catch (e) {
        if (e.code === 'ENOENT')
            return [];
        throw (0, storage_mode_1.asStorageError)(`Failed to read ${name}`, e);
    }
}
function writeFile(name, data) {
    const target = filePath(name);
    const temp = `${target}.${(0, crypto_1.randomUUID)()}.tmp`;
    // Atomic replace prevents a crash mid-write from corrupting the store.
    fs_1.default.writeFileSync(temp, JSON.stringify(data, null, 2), 'utf-8');
    fs_1.default.renameSync(temp, target);
}
// ---------------------------------------------------------------------------
// Supabase REST helpers
// ---------------------------------------------------------------------------
async function sbFetch(pathname, init) {
    const cfg = (0, storage_mode_1.getSupabaseCredentials)();
    if (!cfg)
        throw new storage_mode_1.StorageUnavailableError('Supabase is not configured');
    try {
        return await fetch(`${cfg.url}/rest/v1/${pathname}`, {
            ...init,
            cache: 'no-store',
            headers: {
                apikey: cfg.key,
                Authorization: `Bearer ${cfg.key}`,
                'Content-Type': 'application/json',
                ...(init?.headers || {}),
            },
        });
    }
    catch (e) {
        throw (0, storage_mode_1.asStorageError)('Supabase request failed', e);
    }
}
async function assertOk(res, operation) {
    if (res.ok)
        return;
    let body = '';
    try {
        body = (await res.text()).slice(0, 300);
    }
    catch {
        body = '';
    }
    throw new storage_mode_1.StorageUnavailableError(`Supabase ${operation} failed: HTTP ${res.status}${body ? ` - ${body}` : ''}`);
}
async function sbJson(res, operation) {
    await assertOk(res, operation);
    return (await res.json());
}
// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------
async function getPage(slug) {
    const encoded = encodeURIComponent(slug);
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        const res = await sbFetch(`site_pages?slug=eq.${encoded}&select=*&limit=1`);
        const rows = await sbJson(res, 'getPage');
        return rows.length ? rows[0] : null;
    }
    const pages = readFile('pages.json');
    return pages.find((p) => p.slug === slug) || null;
}
async function createPage(slug, title, content, actor) {
    const cleanSlug = slug.trim();
    if (!cleanSlug)
        throw new Error('Page slug is required');
    let page;
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        const res = await sbFetch('site_pages', {
            method: 'POST',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({ slug: cleanSlug, title, content, status: 'draft', version: 1 }),
        });
        if (res.status === 409)
            throw new PageAlreadyExistsError(cleanSlug);
        const rows = await sbJson(res, 'createPage');
        page = rows[0];
        const versionRes = await sbFetch('page_versions', {
            method: 'POST',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({
                page_id: page.id,
                version: 1,
                content,
                created_by: actor ?? null,
            }),
        });
        if (!versionRes.ok) {
            // Do not leave a page without its initial snapshot behind.
            await sbFetch(`site_pages?id=eq.${page.id}`, { method: 'DELETE' }).catch(() => undefined);
            if (versionRes.status === 409)
                throw new VersionConflictError(1, 1);
            await assertOk(versionRes, 'createPageVersion');
        }
    }
    else {
        page = await withFileLock(() => {
            const pages = readFile('pages.json');
            if (pages.some((p) => p.slug === cleanSlug)) {
                throw new PageAlreadyExistsError(cleanSlug);
            }
            const now = new Date().toISOString();
            const created = {
                id: (0, crypto_1.randomUUID)(),
                slug: cleanSlug,
                title,
                content,
                status: 'draft',
                version: 1,
                created_at: now,
                updated_at: now,
            };
            pages.push(created);
            writeFile('pages.json', pages);
            try {
                const versions = readFile('page_versions.json');
                versions.push({
                    id: (0, crypto_1.randomUUID)(),
                    page_id: created.id,
                    version: 1,
                    content,
                    created_at: now,
                    created_by: actor,
                });
                writeFile('page_versions.json', versions);
            }
            catch (error) {
                // Do not leave a page without its initial snapshot behind.
                writeFile('pages.json', pages.filter((p) => p.id !== created.id));
                throw error;
            }
            return created;
        });
    }
    await logAudit('create_page', 'site_page', page.id, actor, { slug: cleanSlug, title });
    return page;
}
async function updatePage(slug, content, actor, options = {}) {
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        const current = await getPage(slug);
        if (!current)
            return null;
        const base = options.expectedVersion ?? current.version;
        if (base !== current.version)
            throw new VersionConflictError(base, current.version);
        const newVersion = base + 1;
        const now = new Date().toISOString();
        const patch = { content, version: newVersion, updated_at: now };
        if (options.title !== undefined)
            patch.title = options.title;
        if (options.status !== undefined)
            patch.status = options.status;
        // Write the immutable snapshot first. The unique (page_id, version)
        // constraint serialises concurrent writers: only one can claim newVersion.
        // If the page CAS then fails, the orphan snapshot is removed.
        const versionRes = await sbFetch('page_versions', {
            method: 'POST',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({
                page_id: current.id,
                version: newVersion,
                content,
                created_by: actor ?? null,
            }),
        });
        if (versionRes.status === 409) {
            const latest = await getPage(slug);
            throw new VersionConflictError(base, latest?.version ?? null);
        }
        await assertOk(versionRes, 'updatePageVersion');
        // Compare-and-swap on the version column: only a caller holding the
        // current version can advance the page.
        let rows;
        try {
            const res = await sbFetch(`site_pages?id=eq.${current.id}&version=eq.${base}`, {
                method: 'PATCH',
                headers: { Prefer: 'return=representation' },
                body: JSON.stringify(patch),
            });
            rows = await sbJson(res, 'updatePage');
        }
        catch (error) {
            await sbFetch(`page_versions?page_id=eq.${current.id}&version=eq.${newVersion}`, {
                method: 'DELETE',
            }).catch(() => undefined);
            throw error;
        }
        if (rows.length === 0) {
            await sbFetch(`page_versions?page_id=eq.${current.id}&version=eq.${newVersion}`, {
                method: 'DELETE',
            }).catch(() => undefined);
            const latest = await getPage(slug);
            throw new VersionConflictError(base, latest?.version ?? null);
        }
        await logAudit('update_page', 'site_page', current.id, actor, {
            slug,
            fromVersion: base,
            toVersion: newVersion,
        });
        return rows[0];
    }
    const updated = await withFileLock(() => {
        const pages = readFile('pages.json');
        const index = pages.findIndex((p) => p.slug === slug);
        if (index < 0)
            return null;
        const current = pages[index];
        const base = options.expectedVersion ?? current.version;
        if (base !== current.version)
            throw new VersionConflictError(base, current.version);
        const newVersion = base + 1;
        const now = new Date().toISOString();
        const next = {
            ...current,
            content,
            version: newVersion,
            updated_at: now,
            title: options.title ?? current.title,
            status: options.status ?? current.status,
        };
        const versions = readFile('page_versions.json');
        if (versions.some((v) => v.page_id === current.id && v.version === newVersion)) {
            throw new VersionConflictError(base, newVersion);
        }
        // Persist the snapshot before advancing the page pointer. A crash can then
        // leave an orphan snapshot (harmless) but never a page version with no
        // history.
        versions.push({
            id: (0, crypto_1.randomUUID)(),
            page_id: current.id,
            version: newVersion,
            content,
            created_at: now,
            created_by: actor,
        });
        writeFile('page_versions.json', versions);
        pages[index] = next;
        writeFile('pages.json', pages);
        return next;
    });
    if (updated) {
        await logAudit('update_page', 'site_page', updated.id, actor, {
            slug,
            fromVersion: updated.version - 1,
            toVersion: updated.version,
        });
    }
    return updated;
}
async function listVersions(slug) {
    const page = await getPage(slug);
    if (!page)
        return [];
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        const res = await sbFetch(`page_versions?page_id=eq.${page.id}&select=*&order=version.desc`);
        return sbJson(res, 'listVersions');
    }
    return readFile('page_versions.json')
        .filter((v) => v.page_id === page.id)
        .sort((a, b) => b.version - a.version);
}
async function rollbackPage(slug, version, actor, expectedVersion) {
    const page = await getPage(slug);
    if (!page)
        return null;
    const versions = await listVersions(slug);
    const target = versions.find((v) => v.version === version);
    if (!target)
        return null;
    // A rollback is a normal forward write, so it creates a new version and is
    // protected by the same optimistic lock.
    return updatePage(slug, target.content, actor, {
        expectedVersion: expectedVersion ?? page.version,
    });
}
// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------
/**
 * Records a change. Audit failures are logged but never trick the caller into
 * believing a data write was rolled back (there is no distributed transaction
 * here). Callers that need strict audit guarantees should check the boolean.
 */
async function logAudit(action, entityType, entityId, actor, metadata) {
    const entry = {
        id: (0, crypto_1.randomUUID)(),
        action,
        entity_type: entityType,
        entity_id: entityId,
        actor,
        metadata,
        created_at: new Date().toISOString(),
    };
    try {
        if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
            const res = await sbFetch('audit_logs', {
                method: 'POST',
                headers: { Prefer: 'return=minimal' },
                body: JSON.stringify(entry),
            });
            if (!res.ok) {
                console.error('logAudit failed:', await res.text().catch(() => res.status));
                return false;
            }
            return true;
        }
        return await withFileLock(() => {
            const logs = readFile('audit_logs.json');
            logs.push(entry);
            writeFile('audit_logs.json', logs);
            return true;
        });
    }
    catch (e) {
        console.error('logAudit failed:', e);
        return false;
    }
}
// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------
async function createJob(type, payload, scheduledAt) {
    let job;
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        const res = await sbFetch('agent_jobs', {
            method: 'POST',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({
                type,
                status: 'pending',
                payload: payload ?? null,
                scheduled_at: scheduledAt ?? null,
            }),
        });
        const rows = await sbJson(res, 'createJob');
        job = rows[0];
    }
    else {
        job = await withFileLock(() => {
            const now = new Date().toISOString();
            const created = {
                id: (0, crypto_1.randomUUID)(),
                type,
                status: 'pending',
                payload,
                scheduled_at: scheduledAt,
                created_at: now,
                updated_at: now,
            };
            const jobs = readFile('agent_jobs.json');
            jobs.push(created);
            writeFile('agent_jobs.json', jobs);
            return created;
        });
    }
    await logAudit('create_job', 'agent_job', job.id, 'system', { type });
    return job;
}
async function updateJob(id, status) {
    const now = new Date().toISOString();
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        const res = await sbFetch(`agent_jobs?id=eq.${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ status, updated_at: now }),
        });
        await assertOk(res, 'updateJob');
        return;
    }
    await withFileLock(() => {
        const jobs = readFile('agent_jobs.json');
        const index = jobs.findIndex((j) => j.id === id);
        if (index >= 0) {
            jobs[index] = { ...jobs[index], status, updated_at: now };
            writeFile('agent_jobs.json', jobs);
        }
    });
}
// ---------------------------------------------------------------------------
// Runs
// ---------------------------------------------------------------------------
async function createRun(jobId) {
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        const res = await sbFetch('agent_runs', {
            method: 'POST',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({
                job_id: jobId ?? null,
                status: 'running',
                started_at: new Date().toISOString(),
            }),
        });
        const rows = await sbJson(res, 'createRun');
        return rows[0];
    }
    return withFileLock(() => {
        const run = {
            id: (0, crypto_1.randomUUID)(),
            job_id: jobId,
            status: 'running',
            started_at: new Date().toISOString(),
        };
        const runs = readFile('agent_runs.json');
        runs.push(run);
        writeFile('agent_runs.json', runs);
        return run;
    });
}
async function finishRun(id, status, result, error) {
    const now = new Date().toISOString();
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        const res = await sbFetch(`agent_runs?id=eq.${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ status, finished_at: now, result: result ?? null, error: error ?? null }),
        });
        await assertOk(res, 'finishRun');
        return;
    }
    await withFileLock(() => {
        const runs = readFile('agent_runs.json');
        const index = runs.findIndex((r) => r.id === id);
        if (index >= 0) {
            runs[index] = {
                ...runs[index],
                status,
                finished_at: now,
                result,
                error,
            };
            writeFile('agent_runs.json', runs);
        }
    });
}
// ---------------------------------------------------------------------------
// Approvals
// ---------------------------------------------------------------------------
async function createApproval(entityType, entityId, proposedContent) {
    let request;
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        const res = await sbFetch('approval_requests', {
            method: 'POST',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({
                entity_type: entityType,
                entity_id: entityId,
                proposed_content: proposedContent,
                status: 'pending',
            }),
        });
        const rows = await sbJson(res, 'createApproval');
        request = rows[0];
    }
    else {
        request = await withFileLock(() => {
            const created = {
                id: (0, crypto_1.randomUUID)(),
                entity_type: entityType,
                entity_id: entityId,
                proposed_content: proposedContent,
                status: 'pending',
                created_at: new Date().toISOString(),
            };
            const requests = readFile('approval_requests.json');
            requests.push(created);
            writeFile('approval_requests.json', requests);
            return created;
        });
    }
    await logAudit('create_approval', entityType, entityId, 'system', { status: 'pending' });
    return request;
}
async function reviewApproval(id, status, reviewer) {
    const now = new Date().toISOString();
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        const lookup = await sbFetch(`approval_requests?id=eq.${encodeURIComponent(id)}&select=status&limit=1`);
        const rows = await sbJson(lookup, 'reviewApprovalLookup');
        if (!rows.length)
            throw new Error(`Approval request ${id} not found`);
        if (rows[0].status !== 'pending') {
            throw new InvalidStateError(`Approval request ${id} was already ${rows[0].status}`);
        }
        // Guard against a concurrent reviewer: only pending rows can transition.
        const res = await sbFetch(`approval_requests?id=eq.${encodeURIComponent(id)}&status=eq.pending`, {
            method: 'PATCH',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({ status, reviewed_at: now, reviewer }),
        });
        const updated = await sbJson(res, 'reviewApproval');
        if (!updated.length) {
            throw new InvalidStateError(`Approval request ${id} was reviewed concurrently`);
        }
    }
    else {
        await withFileLock(() => {
            const requests = readFile('approval_requests.json');
            const index = requests.findIndex((r) => r.id === id);
            if (index < 0)
                throw new Error(`Approval request ${id} not found`);
            if (requests[index].status !== 'pending') {
                throw new InvalidStateError(`Approval request ${id} was already ${requests[index].status}`);
            }
            requests[index] = {
                ...requests[index],
                status,
                reviewed_at: now,
                reviewer,
            };
            writeFile('approval_requests.json', requests);
        });
    }
    await logAudit('review_approval', 'approval_request', id, reviewer, { status });
}
