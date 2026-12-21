"use strict";
/**
 * Single source of truth for storage mode selection.
 *
 * Rules (fail closed):
 * 1. If SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are both present -> Supabase only.
 *    Any Supabase failure is surfaced; there is NO fallback to local files.
 * 2. A partial Supabase configuration is a hard error in every environment.
 * 3. Without Supabase credentials, local JSON file storage is allowed only in
 *    development, tests, or the Next.js production *build* phase (static
 *    generation). At production runtime the request fails instead of writing
 *    to an ephemeral filesystem.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorageConflictError = exports.StorageUnavailableError = void 0;
exports.isBuildPhase = isBuildPhase;
exports.getSupabaseCredentials = getSupabaseCredentials;
exports.resolveStorageMode = resolveStorageMode;
exports.asStorageError = asStorageError;
class StorageUnavailableError extends Error {
    constructor(message, cause) {
        super(message);
        this.cause = cause;
        this.code = 'STORAGE_UNAVAILABLE';
        this.name = 'StorageUnavailableError';
    }
}
exports.StorageUnavailableError = StorageUnavailableError;
/** Thrown when an optimistic-concurrency write could not be applied. */
class StorageConflictError extends Error {
    constructor(message = 'The record changed concurrently; reload and retry.') {
        super(message);
        this.code = 'STORAGE_CONFLICT';
        this.name = 'StorageConflictError';
    }
}
exports.StorageConflictError = StorageConflictError;
function clean(value) {
    return (value || '').trim();
}
function isBuildPhase() {
    return process.env.NEXT_PHASE === 'phase-production-build';
}
function getSupabaseCredentials() {
    const url = clean(process.env.SUPABASE_URL);
    const key = clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
    if (url && key) {
        return { url: url.replace(/\/+$/, ''), key };
    }
    if (url || key) {
        throw new StorageUnavailableError('Supabase configuration is incomplete: both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
    }
    return null;
}
function resolveStorageMode() {
    if (getSupabaseCredentials())
        return 'supabase';
    if (process.env.NODE_ENV === 'production' && !isBuildPhase()) {
        throw new StorageUnavailableError('Supabase is not configured. Local JSON fallback is disabled at production runtime.');
    }
    return 'file';
}
/** Wraps a thrown value as StorageUnavailableError without double-wrapping. */
function asStorageError(context, error) {
    if (error instanceof StorageUnavailableError)
        return error;
    const detail = error instanceof Error ? error.message : String(error);
    return new StorageUnavailableError(`${context}: ${detail}`, error);
}
