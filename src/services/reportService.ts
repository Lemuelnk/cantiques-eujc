import type {AudioVariant, ReportMode, ReportScope, ReportType} from '../core/types';

export const APP_VERSION = '2.0.0';
export const PUBLIC_AUDIO_MAX_BYTES = 25 * 1024 * 1024; // 25 Mo

const EXTENSION_MIME_MAP: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  wav: 'audio/wav',
  flac: 'audio/flac',
  webm: 'audio/webm',
};

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/aacp',
  'audio/ogg',
  'audio/opus',
  'audio/wav',
  'audio/x-wav',
  'audio/vnd.wave',
  'audio/flac',
  'audio/x-flac',
  'audio/webm',
  'application/ogg',
]);

export function isSafeHttpsUrl(rawUrl?: string | null): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol.toLowerCase() === 'https:';
  } catch {
    return false;
  }
}

export function validatePublicAudioFile(file: {
  name: string;
  size: number;
  type?: string;
}): {ok: true; extension: string; mimeType: string} | {ok: false; error: string} {
  if (!file || typeof file.size !== 'number' || !Number.isFinite(file.size) || file.size <= 0) {
    return {ok: false, error: 'Le fichier audio sélectionné est vide.'};
  }
  if (file.size > PUBLIC_AUDIO_MAX_BYTES) {
    return {
      ok: false,
      error: 'Le fichier audio dépasse la taille maximale autorisée (25 Mo).',
    };
  }

  const trimmedName = (file.name || '').trim();
  const dotIdx = trimmedName.lastIndexOf('.');
  const extension = dotIdx >= 0 ? trimmedName.slice(dotIdx + 1).toLowerCase() : '';
  const rawMime = (file.type || '').split(';')[0].trim().toLowerCase();

  if (extension && !Object.prototype.hasOwnProperty.call(EXTENSION_MIME_MAP, extension)) {
    return {
      ok: false,
      error:
        'Format non pris en charge. Formats acceptés : MP3, M4A, AAC, OGG, OPUS, WAV, FLAC ou WEBM.',
    };
  }

  if (!extension && (!rawMime || !ALLOWED_AUDIO_MIME_TYPES.has(rawMime))) {
    return {
      ok: false,
      error:
        'Type de fichier audio non reconnu. Utilisez un fichier MP3, M4A, AAC, OGG, OPUS, WAV ou FLAC.',
    };
  }

  if (
    rawMime &&
    !ALLOWED_AUDIO_MIME_TYPES.has(rawMime) &&
    !(extension === 'm4a' && rawMime === 'video/mp4')
  ) {
    return {
      ok: false,
      error: 'Le fichier sélectionné ne semble pas être un enregistrement audio valide.',
    };
  }

  const normalizedMime =
    (rawMime && ALLOWED_AUDIO_MIME_TYPES.has(rawMime) ? rawMime : '') ||
    (extension ? EXTENSION_MIME_MAP[extension] : '') ||
    'audio/mpeg';

  return {
    ok: true,
    extension: extension || 'mp3',
    mimeType: normalizedMime,
  };
}

export const REPORT_API_ENDPOINTS = {
  dev: 'https://dev.lnk-studio.com/api/cantiques-reports',
  prod: 'https://lnk-studio.com/api/cantiques-reports',
} as const;

export type ApiEnvironmentKind = 'dev' | 'prod' | 'unknown';

export function detectApiEnvironment(endpoint: string): ApiEnvironmentKind {
  try {
    const hostname = new URL(endpoint).hostname.toLowerCase();
    if (
      hostname === 'dev.lnk-studio.com' ||
      hostname === 'dev-lnk-studio.pages.dev' ||
      hostname.endsWith('.dev-lnk-studio.pages.dev') ||
      hostname === 'lnk-studio-dev.pages.dev' ||
      hostname.endsWith('.lnk-studio-dev.pages.dev')
    ) {
      return 'dev';
    }
    if (
      hostname === 'lnk-studio.com' ||
      hostname === 'www.lnk-studio.com' ||
      hostname === 'lnk-studio.pages.dev'
    ) {
      return 'prod';
    }
  } catch {
    // Unrecognized URL must never be labeled as production.
  }
  return 'unknown';
}

export function isDevHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  return (
    host === 'dev-cantiques-eujc.lnk-studio.com' ||
    host === 'dev-cantiques-eujc.pages.dev' ||
    host.endsWith('.dev-cantiques-eujc.pages.dev') ||
    host.endsWith('.cantiques-eujc.pages.dev') ||
    host === 'cantiques-eujc-refonte.pages.dev' ||
    host.endsWith('.cantiques-eujc-refonte.pages.dev') ||
    host === 'cantiques-eujc-dev.pages.dev' ||
    host.endsWith('.cantiques-eujc-dev.pages.dev') ||
    host.startsWith('cantiques-eujc-dev.') ||
    host === 'localhost' ||
    host.startsWith('127.') ||
    host.endsWith('.run.app')
  );
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 12_000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, {
      ...init,
      signal: init.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Délai d’attente dépassé. Vérifiez votre connexion.');
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export function resolveReportApiEndpointForHost(
  hostname?: string,
  configuredEndpoint?: string,
  appEnv?: string,
): string {
  const configured = configuredEndpoint?.trim();
  const browserDevHost = Boolean(hostname && isDevHostname(hostname));
  const envIsDev = appEnv?.trim().toLowerCase() === 'development';

  if (configured) {
    if (browserDevHost && detectApiEnvironment(configured) === 'prod') {
      return REPORT_API_ENDPOINTS.dev;
    }
    return configured;
  }

  if (browserDevHost || envIsDev) {
    return REPORT_API_ENDPOINTS.dev;
  }

  return REPORT_API_ENDPOINTS.prod;
}

export function resolveReportApiEndpoint(): string {
  const env = (import.meta as {env?: Record<string, string | undefined>}).env;
  const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
  return resolveReportApiEndpointForHost(
    hostname,
    env?.VITE_REPORT_API_ENDPOINT,
    env?.VITE_APP_ENV,
  );
}

export const REPORT_API_ENDPOINT = resolveReportApiEndpoint();
export const TURNSTILE_SITE_KEY =
  (import.meta as {env?: Record<string, string | undefined>}).env?.VITE_TURNSTILE_SITE_KEY?.trim() ||
  '';

export interface TargetBlockRef {
  index: number;
  blockId?: string;
  blockType?: string;
  currentText?: string;
}

export interface MissingBlockProposal {
  expectedBlockType: string;
  insertPosition: string;
  proposedText?: string;
}

export interface SplitBlockPart {
  blockType: string;
  text?: string;
}

export interface AudioSubmissionMeta {
  variant?: AudioVariant;
  title?: string;
  attribution?: string;
  durationSec?: number;
  mimeType?: string;
  sizeBytes?: number;
  originalFileName?: string;
  rightsConfirmed?: boolean;
}

export interface ReportPayload {
  scope: ReportScope;
  mode: ReportMode;
  type: ReportType;
  cantiqueId?: string;
  cantiqueTitle?: string;
  cantiqueNumber?: string;
  categoryId?: string;
  categoryLabel?: string;
  domainId?: string;
  scopeContext?: string;
  languageCode?: string;
  versionId?: string;
  targetIndex?: number;
  blockId?: string;
  blockType?: string;
  currentText?: string;
  targetBlocks?: TargetBlockRef[];
  proposedText?: string;
  proposedTitle?: string;
  proposedNumber?: string;
  expectedLanguage?: string;
  expectedBlockType?: string;
  insertPosition?: string;
  missingBlocks?: MissingBlockProposal[];
  splitConfig?: {
    firstType: string;
    secondType: string;
    parts?: SplitBlockPart[];
  };
  audioMeta?: AudioSubmissionMeta;
  targetCategory?: string;
  targetDomain?: string;
  targetHymnId?: string;
  targetHymnTitle?: string;
  duplicateReason?: string;
  newOrder?: string;
  message?: string;
  reporterName?: string;
  reporterContact?: string;
  appVersion: string;
  platform: 'pwa';
  'cf-turnstile-response': string | null;
}

export interface SubmitReportResult {
  ok: boolean;
  reportId?: string;
  status?: string;
  audioUrl?: string;
  error?: string;
}

export async function submitReport(
  payload: ReportPayload,
  audioFile?: File | null,
): Promise<SubmitReportResult> {
  const endpoint = resolveReportApiEndpoint();
  let requestInit: RequestInit;
  let timeoutMs = 12_000;

  if (audioFile) {
    const check = validatePublicAudioFile(audioFile);
    if (!check.ok) {
      return {ok: false, error: check.error};
    }

    const enrichedPayload: ReportPayload = {
      ...payload,
      audioMeta: {
        ...payload.audioMeta,
        mimeType: check.mimeType,
        sizeBytes: audioFile.size,
        originalFileName: audioFile.name,
      },
    };

    const formData = new FormData();
    formData.append('payload', JSON.stringify(enrichedPayload));
    formData.append('file', audioFile, audioFile.name);
    if (enrichedPayload['cf-turnstile-response']) {
      formData.append('cf-turnstile-response', enrichedPayload['cf-turnstile-response']);
    }

    requestInit = {
      method: 'POST',
      body: formData,
    };
    timeoutMs = 45_000;
  } else {
    requestInit = {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    };
  }

  let res: Response;
  try {
    res = await fetchWithTimeout(endpoint, requestInit, timeoutMs);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur réseau lors de l’envoi.',
    };
  }

  if (!res.ok) {
    let errorMsg = `Erreur serveur (${res.status})`;
    if (res.status === 413) {
      errorMsg = 'Le fichier audio dépasse la taille maximale autorisée par le serveur (25 Mo).';
    } else if (res.status === 415) {
      errorMsg = 'Ce format de fichier audio n’est pas pris en charge par le serveur.';
    }
    try {
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        validationErrors?: Array<{field: string; message: string}>;
      };
      if (data.validationErrors && data.validationErrors.length > 0) {
        errorMsg = data.validationErrors.map((e) => e.message).join(' · ');
      } else {
        errorMsg = data.error || data.message || errorMsg;
      }
    } catch {
      // Ignore parse failure
    }
    return {ok: false, error: errorMsg};
  }

  try {
    const data = (await res.json()) as {
      ok?: boolean;
      reportId?: string;
      status?: string;
      audioUrl?: string;
    };
    return {
      ok: data.ok !== false,
      reportId: data.reportId,
      status: data.status,
      audioUrl: data.audioUrl,
    };
  } catch {
    return {ok: true};
  }
}
