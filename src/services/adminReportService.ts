import {
  fetchWithTimeout,
  isSafeHttpsUrl,
  REPORT_API_ENDPOINTS,
  resolveReportApiEndpoint,
  type AudioSubmissionMeta,
  type MissingBlockProposal,
  type SplitBlockPart,
  type TargetBlockRef,
} from './reportService';

export {isSafeHttpsUrl};

export type AdminEndpointTarget = 'auto' | 'dev' | 'prod';

const ADMIN_ENDPOINT_OVERRIDE_KEY = 'cantiques-eujc-admin-endpoint-target';
let inMemoryEndpointTarget: AdminEndpointTarget = 'auto';

export function loadAdminEndpointTarget(): AdminEndpointTarget {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const saved = sessionStorage.getItem(ADMIN_ENDPOINT_OVERRIDE_KEY);
      if (saved === 'dev' || saved === 'prod' || saved === 'auto') {
        inMemoryEndpointTarget = saved;
      }
    }
  } catch {
    // Ignore storage access failure
  }
  return inMemoryEndpointTarget;
}

export function saveAdminEndpointTarget(target: AdminEndpointTarget): void {
  inMemoryEndpointTarget = target;
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (target === 'auto') {
        sessionStorage.removeItem(ADMIN_ENDPOINT_OVERRIDE_KEY);
      } else {
        sessionStorage.setItem(ADMIN_ENDPOINT_OVERRIDE_KEY, target);
      }
    }
  } catch {
    // Ignore storage access failure
  }
}

export function resolveAdminApiEndpoint(targetOverride?: AdminEndpointTarget): string {
  const target = targetOverride ?? loadAdminEndpointTarget();
  if (target === 'dev') return REPORT_API_ENDPOINTS.dev;
  if (target === 'prod') return REPORT_API_ENDPOINTS.prod;
  return resolveReportApiEndpoint();
}

export function normalizeAdminToken(raw: string): string {
  const stripWrappingQuotes = (value: string): string => {
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")) ||
      (value.startsWith('«') && value.endsWith('»'))
    ) {
      return value.slice(1, -1).trim();
    }
    return value;
  };
  let cleaned = raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  cleaned = stripWrappingQuotes(cleaned);
  cleaned = cleaned.replace(/^bearer\s+/i, '').trim();
  cleaned = stripWrappingQuotes(cleaned);
  return cleaned;
}

export function hasInvalidTokenHeaderChars(token: string): boolean {
  for (let i = 0; i < token.length; i += 1) {
    const code = token.charCodeAt(i);
    if (code <= 0x20 || code >= 0x7f) {
      return true;
    }
  }
  return false;
}

export type AdminReportStatus = 'new' | 'read' | 'in_progress' | 'resolved' | 'rejected';

export interface AdminReportCounts {
  all: number;
  new: number;
  read: number;
  in_progress: number;
  resolved: number;
  rejected: number;
}

export interface AdminReport {
  id: string;
  cantiqueId?: string | null;
  cantiqueTitle?: string | null;
  cantiqueNumber?: string | null;
  categoryId?: string | null;
  categoryLabel?: string | null;
  domainId?: string | null;
  languageCode?: string | null;
  versionId?: string | null;
  blockId?: string | null;
  targetIndex?: number | null;
  type: string;
  mode?: string | null;
  status: AdminReportStatus;
  source?: string | null;
  autoApplyable?: boolean;
  currentText?: string | null;
  targetBlocks?: string | TargetBlockRef[] | null;
  proposedText?: string | null;
  proposedTitle?: string | null;
  proposedNumber?: string | null;
  expectedLanguage?: string | null;
  expectedBlockType?: string | null;
  insertPosition?: string | null;
  missingBlocks?: string | MissingBlockProposal[] | null;
  splitConfig?:
    | string
    | {firstType: string; secondType: string; parts?: SplitBlockPart[]}
    | null;
  targetCategory?: string | null;
  targetDomain?: string | null;
  targetHymnId?: string | null;
  targetHymnTitle?: string | null;
  duplicateReason?: string | null;
  newOrder?: string | string[] | null;
  audioUrl?: string | null;
  audioR2Key?: string | null;
  audioMeta?: string | AudioSubmissionMeta | null;
  message?: string | null;
  reporterName?: string | null;
  reporterContact?: string | null;
  reviewNote?: string | null;
  prUrl?: string | null;
  prNumber?: number | null;
  pr_url?: string | null;
  pr_number?: number | null;
  scope?: string | null;
  scopeContext?: string | null;
  appVersion?: string | null;
  platform?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AdminReportListResponse {
  ok: boolean;
  reports: AdminReport[];
  total: number;
  limit: number;
  offset: number;
  counts: AdminReportCounts;
}

export interface AdminApplyResponse {
  ok: boolean;
  already?: boolean;
  id: string;
  source?: string;
  pr_url?: string;
  pr_number?: number;
  branch?: string;
  file_path?: string;
  hymn_title?: string;
  change_description?: string;
  report?: AdminReport;
}

export class AdminApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
  }
}

const ADMIN_TOKEN_STORAGE_KEY = 'cantiques-eujc-admin-token';
let inMemoryAdminToken = '';

function readStoredAdminToken(): string {
  try {
    if (typeof sessionStorage !== 'undefined') {
      return normalizeAdminToken(sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '');
    }
  } catch {
    // Storage may be unavailable in restricted browser contexts.
  }
  return inMemoryAdminToken;
}

// isSafeHttpsUrl is imported and re-exported from reportService

export function loadAdminToken(): string {
  inMemoryAdminToken = readStoredAdminToken();
  return inMemoryAdminToken;
}

export function saveAdminToken(token: string): void {
  inMemoryAdminToken = normalizeAdminToken(token);
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (inMemoryAdminToken) {
        sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, inMemoryAdminToken);
      } else {
        sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Keep the token in memory for this page if storage is unavailable.
  }
}

export function clearAdminToken(): void {
  inMemoryAdminToken = '';
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access failure.
  }
}

async function parseErrorMessage(res: Response): Promise<string> {
  const fallback = `Erreur API (${res.status})`;
  try {
    const data = (await res.json()) as {
      error?: string;
      message?: string;
      validationErrors?: Array<{field?: string; message?: string}>;
    };
    if (Array.isArray(data.validationErrors) && data.validationErrors.length > 0) {
      return data.validationErrors.map((e) => e.message || e.field).join(' · ');
    }
    return data.error || data.message || fallback;
  } catch {
    return fallback;
  }
}

async function adminRequest<T>(
  token: string,
  url: string,
  init?: RequestInit,
  timeoutMs = 30_000,
): Promise<T> {
  const cleanToken = normalizeAdminToken(token);
  if (!cleanToken) {
    throw new AdminApiError('Jeton d’accès manquant.', 401);
  }
  if (hasInvalidTokenHeaderChars(cleanToken)) {
    throw new AdminApiError(
      'Le jeton saisi contient des espaces ou caractères non valides. Vérifiez votre copier-coller.',
      400,
    );
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${cleanToken}`,
  };
  if (init?.body !== undefined && !(init.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetchWithTimeout(
    url,
    {
      ...init,
      headers: {
        ...headers,
        ...(init?.headers || {}),
      },
    },
    timeoutMs,
  );

  if (!res.ok) {
    const msg = await parseErrorMessage(res);
    throw new AdminApiError(msg, res.status);
  }

  return (await res.json()) as T;
}

export interface AdminListFilters {
  status?: string;
  type?: string;
  scope?: string;
  source?: string;
  limit?: number;
  offset?: number;
}

export function fetchAdminReports(
  token: string,
  filters: AdminListFilters = {},
): Promise<AdminReportListResponse> {
  const base = resolveAdminApiEndpoint();
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'all') params.set('status', filters.status);
  if (filters.type && filters.type !== 'all') params.set('type', filters.type);
  if (filters.scope && filters.scope !== 'all') params.set('scope', filters.scope);
  if (filters.source && filters.source !== 'all') params.set('source', filters.source);
  params.set('limit', String(filters.limit ?? 100));
  params.set('offset', String(filters.offset ?? 0));

  return adminRequest<AdminReportListResponse>(token, `${base}?${params.toString()}`, {
    method: 'GET',
  });
}

export function fetchAdminReportById(
  token: string,
  id: string,
): Promise<{ok: boolean; report: AdminReport}> {
  const base = resolveAdminApiEndpoint();
  return adminRequest<{ok: boolean; report: AdminReport}>(
    token,
    `${base}?id=${encodeURIComponent(id)}`,
    {method: 'GET'},
  );
}

export function patchAdminReport(
  token: string,
  id: string,
  patch: Partial<AdminReport> & Record<string, unknown>,
): Promise<{ok: boolean; report: AdminReport}> {
  const base = resolveAdminApiEndpoint();
  return adminRequest<{ok: boolean; report: AdminReport}>(
    token,
    `${base}?id=${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({id, ...patch}),
    },
  );
}

export function deleteAdminReport(
  token: string,
  id: string,
): Promise<{ok: boolean; deleted: boolean; id: string}> {
  const base = resolveAdminApiEndpoint();
  return adminRequest<{ok: boolean; deleted: boolean; id: string}>(
    token,
    `${base}?id=${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      body: JSON.stringify({id}),
    },
  );
}

export function applyAdminReport(
  token: string,
  id: string,
  overrides: Record<string, unknown> = {},
): Promise<AdminApplyResponse> {
  const base = resolveAdminApiEndpoint();
  return adminRequest<AdminApplyResponse>(
    token,
    base,
    {
      method: 'POST',
      body: JSON.stringify({
        action: 'apply',
        id,
        ...overrides,
      }),
    },
    45_000,
  );
}

export interface AudioUploadResponse {
  ok: boolean;
  url: string;
  r2Key: string;
  mimeType: string;
  sizeBytes: number;
  trackId: string;
}

export function applyDirectAdminPatch(
  token: string,
  payload: Record<string, unknown>,
): Promise<AdminApplyResponse> {
  const base = resolveAdminApiEndpoint();
  return adminRequest<AdminApplyResponse>(
    token,
    base,
    {
      method: 'POST',
      body: JSON.stringify({
        action: 'apply_direct',
        ...payload,
      }),
    },
    45_000,
  );
}

export async function uploadAdminAudioFile(
  token: string,
  file: File,
  meta: {
    categoryId: string;
    hymnId: string;
    versionId: string;
    languageCode?: string;
    trackId?: string;
  },
): Promise<AudioUploadResponse> {
  const cleanToken = normalizeAdminToken(token);
  if (!cleanToken) {
    throw new AdminApiError('Jeton d’accès manquant.', 401);
  }
  if (hasInvalidTokenHeaderChars(cleanToken)) {
    throw new AdminApiError(
      'Le jeton saisi contient des espaces ou caractères non valides. Vérifiez votre copier-coller.',
      400,
    );
  }

  const base = resolveAdminApiEndpoint();
  const form = new FormData();
  form.append('file', file);
  form.append('categoryId', meta.categoryId);
  form.append('hymnId', meta.hymnId);
  form.append('versionId', meta.versionId);
  if (meta.languageCode) form.append('languageCode', meta.languageCode);
  if (meta.trackId) form.append('trackId', meta.trackId);

  const res = await fetchWithTimeout(
    `${base}?action=audio_upload`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
      },
      body: form,
    },
    45_000,
  );

  if (!res.ok) {
    const msg = await parseErrorMessage(res);
    throw new AdminApiError(msg, res.status);
  }

  return (await res.json()) as AudioUploadResponse;
}

export async function promoteAdminPendingAudio(
  token: string,
  meta: {
    pendingR2Key: string;
    reportId?: string;
    categoryId: string;
    hymnId: string;
    versionId: string;
    languageCode?: string;
    trackId?: string;
  },
): Promise<AudioUploadResponse> {
  const base = resolveAdminApiEndpoint();
  return adminRequest<AudioUploadResponse>(
    token,
    `${base}?action=audio_promote`,
    {
      method: 'POST',
      body: JSON.stringify(meta),
    },
    45_000,
  );
}

export async function registerAdminPushSubscription(
  token: string,
  subscription: PushSubscriptionJSON,
): Promise<{ok: boolean; supported: boolean}> {
  const base = resolveAdminApiEndpoint();
  try {
    await adminRequest<{ok?: boolean}>(token, base, {
      method: 'POST',
      body: JSON.stringify({
        action: 'push_subscribe',
        subscription,
        platform: 'admin-pwa',
      }),
    });
    return {ok: true, supported: true};
  } catch (err) {
    if (err instanceof AdminApiError && (err.status === 400 || err.status === 404 || err.status === 405)) {
      return {ok: false, supported: false};
    }
    throw err;
  }
}

export async function unregisterAdminPushSubscription(
  token: string,
  endpoint: string,
): Promise<void> {
  const base = resolveAdminApiEndpoint();
  try {
    await adminRequest<{ok?: boolean}>(token, base, {
      method: 'POST',
      body: JSON.stringify({
        action: 'push_unsubscribe',
        endpoint,
      }),
    });
  } catch {
    // Ignore if backend endpoint does not support push_unsubscribe yet
  }
}

