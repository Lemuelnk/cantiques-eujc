import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GitPullRequest,
  Lock,
  LogOut,
  Music,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Wrench,
  XCircle,
} from 'lucide-react';
import React, {useCallback, useEffect, useId, useMemo, useRef, useState} from 'react';
import type {CanonicalCorpus} from '../core/types';
import {useApp} from '../services/AppContext';
import {
  AdminApiError,
  applyAdminReport,
  clearAdminToken,
  deleteAdminReport,
  fetchAdminReports,
  isSafeHttpsUrl,
  loadAdminEndpointTarget,
  loadAdminToken,
  normalizeAdminToken,
  patchAdminReport,
  resolveAdminApiEndpoint,
  saveAdminEndpointTarget,
  saveAdminToken,
  type AdminApplyResponse,
  type AdminEndpointTarget,
  type AdminReport,
  type AdminReportCounts,
  type AdminReportStatus,
} from '../services/adminReportService';
import {
  formatAudioStorageSize,
  formatDurationSec,
  isAllowedAudioUrl,
} from '../services/audioService';
import {loadCorpusByCategory} from '../services/catalogService';
import {
  detectApiEnvironment,
  isDevHostname,
  resolveReportApiEndpoint,
  type AudioSubmissionMeta,
  type MissingBlockProposal,
  type SplitBlockPart,
  type TargetBlockRef,
} from '../services/reportService';
import {useRouter} from '../ui/router';
import {AdminAudioPanel, type AdminAudioInitialTarget} from './AdminAudioPanel';
import {AdminDirectPatchPanel} from './AdminDirectPatchPanel';
import {useAdminPwa} from './admin/useAdminPwa';

const STATUS_META: Record<
  AdminReportStatus,
  {label: string; badgeClass: string}
> = {
  new: {
    label: 'Nouveau',
    badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  },
  read: {
    label: 'Lu',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  },
  in_progress: {
    label: 'PR ouverte',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  resolved: {
    label: 'Résolu',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  rejected: {
    label: 'Rejeté',
    badgeClass: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  },
};

const EMPTY_COUNTS: AdminReportCounts = {
  all: 0,
  new: 0,
  read: 0,
  in_progress: 0,
  resolved: 0,
  rejected: 0,
};

function stringifyJsonField(val: unknown): string {
  if (val == null) return '';
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val);
  } catch {
    return '';
  }
}

const BLOCK_TYPE_CHOICES = [
  {value: 'verse', label: 'Couplet'},
  {value: 'refrain', label: 'Refrain'},
  {value: 'comment', label: 'Note'},
];

function blockLabel(block: {type: string; number?: string | number | null}, index: number) {
  if (block.type === 'refrain') return 'Refrain';
  if (block.type === 'comment') return `Note${block.number ? ` ${block.number}` : ''}`;
  return `Couplet ${block.number || index + 1}`;
}

function parseAudioMeta(val: unknown): AudioSubmissionMeta | null {
  if (!val) return null;
  let obj: unknown = val;
  if (typeof obj === 'string') {
    const trimmed = obj.trim();
    if (!trimmed) return null;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== 'object') return null;
  return obj as AudioSubmissionMeta;
}

function resolveReportAudioUrl(report: AdminReport): string | null {
  const candidates = [report.audioUrl, report.proposedText];
  for (const cand of candidates) {
    if (typeof cand === 'string' && isAllowedAudioUrl(cand)) {
      return cand.trim();
    }
  }
  return null;
}

function parseTargetBlocks(val: unknown): TargetBlockRef[] {
  let raw = val;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      raw = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      index: typeof item.index === 'number' ? item.index : Number(item.index ?? 0),
      blockId: typeof item.blockId === 'string' ? item.blockId : undefined,
      blockType: typeof item.blockType === 'string' ? item.blockType : undefined,
      currentText: typeof item.currentText === 'string' ? item.currentText : undefined,
    }))
    .filter((item) => Number.isFinite(item.index) && item.index >= 0)
    .sort((a, b) => a.index - b.index);
}

function parseMissingBlocks(val: unknown): MissingBlockProposal[] {
  let raw = val;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      raw = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      expectedBlockType:
        typeof item.expectedBlockType === 'string' && item.expectedBlockType
          ? item.expectedBlockType
          : 'verse',
      insertPosition:
        typeof item.insertPosition === 'string' && item.insertPosition
          ? item.insertPosition
          : 'end',
      proposedText: typeof item.proposedText === 'string' ? item.proposedText : '',
    }));
}

function formatMissingBlocksSummary(blocks: MissingBlockProposal[]): string {
  if (blocks.length === 0) return '';
  if (blocks.length === 1) return (blocks[0].proposedText || '').trim();
  return blocks
    .map((b, i) => {
      const roleLabel =
        BLOCK_TYPE_CHOICES.find((c) => c.value === b.expectedBlockType)?.label ||
        b.expectedBlockType;
      return `[Bloc manquant #${i + 1} · ${roleLabel}]\n${(b.proposedText || '').trim()}`;
    })
    .join('\n\n---\n\n');
}

function parseSplitParts(
  splitConfigVal: unknown,
  proposedTextVal?: string | null,
): SplitBlockPart[] {
  let raw = splitConfigVal;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed) {
      try {
        raw = JSON.parse(trimmed);
      } catch {
        raw = null;
      }
    } else {
      raw = null;
    }
  }
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  const textSegs = String(proposedTextVal || '')
    .split(/\r?\n?---\r?\n?/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (obj && Array.isArray(obj.parts) && obj.parts.length >= 2) {
    return obj.parts.map((entry, idx) => {
      const rec = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      const blockType =
        typeof rec.blockType === 'string' && rec.blockType ? rec.blockType : 'verse';
      const ownText = typeof rec.text === 'string' ? rec.text : '';
      return {
        blockType,
        text: ownText || textSegs[idx] || '',
      };
    });
  }

  const firstType =
    obj && typeof obj.firstType === 'string' && obj.firstType ? obj.firstType : 'verse';
  const secondType =
    obj && typeof obj.secondType === 'string' && obj.secondType ? obj.secondType : 'refrain';
  const count = Math.max(2, textSegs.length);
  return Array.from({length: count}, (_, idx) => ({
    blockType: idx === 0 ? firstType : idx === 1 ? secondType : 'verse',
    text: textSegs[idx] || '',
  }));
}

function formatDate(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function AdminPage() {
  const {showToast} = useApp();
  const {params} = useRouter();
  const baseId = useId();
  const [endpointTarget, setEndpointTarget] = useState<AdminEndpointTarget>(() =>
    loadAdminEndpointTarget(),
  );
  const defaultApiEndpoint = useMemo(() => resolveReportApiEndpoint(), []);
  const apiEndpoint = useMemo(
    () => resolveAdminApiEndpoint(endpointTarget),
    [endpointTarget],
  );
  const apiEnvironment = useMemo(
    () => detectApiEnvironment(apiEndpoint),
    [apiEndpoint],
  );
  const currentHostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isHostDev = useMemo(
    () => Boolean(currentHostname && isDevHostname(currentHostname)),
    [currentHostname],
  );
  const hasDevProdMismatch = isHostDev && apiEnvironment === 'prod';

  const [token, setToken] = useState<string>(() => loadAdminToken());
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(false);

  const handleEndpointTargetChange = (next: AdminEndpointTarget) => {
    saveAdminEndpointTarget(next);
    setEndpointTarget(next);
    setAuthError(null);
  };

  const [activeTab, setActiveTab] = useState<'queue' | 'direct' | 'audio'>('queue');
  const [audioTarget, setAudioTarget] = useState<AdminAudioInitialTarget | null>(null);
  const [showPushPanel, setShowPushPanel] = useState(false);

  const adminPwa = useAdminPwa(token);
  const seenReportIdsRef = useRef<Set<string> | null>(null);
  const skipNextInitialFetchRef = useRef(false);

  // Queue filters & state
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [scopeFilter, setScopeFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [reports, setReports] = useState<AdminReport[]>([]);
  const [counts, setCounts] = useState<AdminReportCounts>(EMPTY_COUNTS);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(() => params.get('report'));

  // Selected report edit draft
  const [draftStatus, setDraftStatus] = useState<AdminReportStatus>('new');
  const [draftProposedText, setDraftProposedText] = useState('');
  const [draftProposedTitle, setDraftProposedTitle] = useState('');
  const [draftProposedNumber, setDraftProposedNumber] = useState('');
  const [draftExpectedLanguage, setDraftExpectedLanguage] = useState('');
  const [draftExpectedBlockType, setDraftExpectedBlockType] = useState('');
  const [draftInsertPosition, setDraftInsertPosition] = useState('');
  const [draftTargetCategory, setDraftTargetCategory] = useState('');
  const [draftTargetHymnId, setDraftTargetHymnId] = useState('');
  const [draftNewOrder, setDraftNewOrder] = useState('');
  const [draftSplitConfig, setDraftSplitConfig] = useState('');
  const [draftBlockId, setDraftBlockId] = useState('');
  const [draftVersionId, setDraftVersionId] = useState('');
  const [draftTargetBlocks, setDraftTargetBlocks] = useState<TargetBlockRef[]>([]);
  const [draftMissingBlocks, setDraftMissingBlocks] = useState<MissingBlockProposal[]>([]);
  const [draftSplitParts, setDraftSplitParts] = useState<SplitBlockPart[]>([]);
  const [draftReviewNote, setDraftReviewNote] = useState('');

  // Live canonical lookup for selected report
  const [liveCorpus, setLiveCorpus] = useState<CanonicalCorpus | null>(null);

  // Action states
  const [savingPatch, setSavingPatch] = useState(false);
  const [applyingReport, setApplyingReport] = useState(false);
  const [applyResult, setApplyResult] = useState<AdminApplyResponse | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleUnauthorized = useCallback(
    (msg: string) => {
      clearAdminToken();
      seenReportIdsRef.current = null;
      setToken('');
      setAuthError(msg);
      showToast(msg, 'error');
    },
    [showToast],
  );

  const formatAdminErrorMessage = useCallback(
    (err: unknown, fallbackMessage: string): string => {
      let apiHost = apiEndpoint;
      try {
        apiHost = new URL(apiEndpoint).hostname;
      } catch {
        // Fallback to raw endpoint
      }
      const envLabel =
        apiEnvironment === 'dev' ? 'DEV' : apiEnvironment === 'prod' ? 'PROD' : 'cible';

      if (err instanceof AdminApiError) {
        if (err.status === 401) {
          return `Clé Admin invalide (401) pour l’API ${envLabel} (${apiHost}). Vérifiez que le jeton correspond bien au secret REVIEW_ADMIN_TOKEN de cet environnement.`;
        }
        if (err.status === 429) {
          return `Trop de tentatives (429) vers l’API ${envLabel} (${apiHost}). Patientez quelques instants avant de réessayer (ce n’est pas nécessairement une mauvaise clé).`;
        }
        if (err.status === 503) {
          return `Service API ${envLabel} (${apiHost}) non configuré ou indisponible (503) : ${err.message} Vérifiez les secrets Cloudflare Pages (REVIEW_ADMIN_TOKEN / D1) puis redéployez.`;
        }
        if (err.status === 403) {
          return `Accès refusé (403) par ${apiHost} : ${err.message} Vérifiez Cloudflare Access (REQUIRE_CF_ACCESS) ou les origines autorisées (ALLOWED_ORIGINS).`;
        }
        if (err.status >= 500) {
          return `Erreur serveur (${err.status}) sur l’API ${envLabel} (${apiHost}) : ${err.message}`;
        }
      }

      if (err instanceof TypeError) {
        return `Impossible de contacter l’API (${apiHost}) : blocage CORS ou réseau. Vérifiez l’origine (${currentHostname || 'courante'}) dans ALLOWED_ORIGINS côté LNK Studio.`;
      }
      if (err instanceof Error && err.message.includes('Délai d’attente')) {
        return `Délai d’attente dépassé vers ${apiHost}. Le serveur répond trop lentement ou votre connexion est instable.`;
      }
      return err instanceof Error ? err.message : fallbackMessage;
    },
    [apiEndpoint, apiEnvironment, currentHostname],
  );

  const loadReports = useCallback(
    async (activeToken: string, options?: {silent?: boolean}) => {
      if (!activeToken) return;
      if (!options?.silent) {
        setLoadingList(true);
      }
      setListError(null);
      try {
        const res = await fetchAdminReports(activeToken, {
          status: statusFilter,
          type: typeFilter,
          scope: scopeFilter,
          source: sourceFilter,
          limit: 200,
          offset: 0,
        });
        const nextReports = res.reports || [];
        if (seenReportIdsRef.current === null) {
          seenReportIdsRef.current = new Set(nextReports.map((r) => r.id));
        } else {
          const newlyArrived = nextReports.filter(
            (r) => r.status === 'new' && !seenReportIdsRef.current!.has(r.id),
          );
          nextReports.forEach((r) => seenReportIdsRef.current!.add(r.id));
          if (newlyArrived.length > 0 && adminPwa.permission === 'granted') {
            void adminPwa.notifyNewReports(newlyArrived);
          }
        }
        setReports(nextReports);
        setCounts(res.counts || EMPTY_COUNTS);
      } catch (err) {
        if (err instanceof AdminApiError && err.status === 401) {
          handleUnauthorized('Jeton Admin invalide ou expiré.');
          return;
        }
        if (!options?.silent) {
          setListError(formatAdminErrorMessage(err, 'Impossible de charger les signalements.'));
        }
      } finally {
        if (!options?.silent) {
          setLoadingList(false);
        }
      }
    },
    [
      statusFilter,
      typeFilter,
      scopeFilter,
      sourceFilter,
      handleUnauthorized,
      formatAdminErrorMessage,
      adminPwa.permission,
      adminPwa.notifyNewReports,
    ],
  );

  useEffect(() => {
    if (!token) return;
    if (skipNextInitialFetchRef.current) {
      skipNextInitialFetchRef.current = false;
      return;
    }
    loadReports(token);
  }, [token, loadReports]);

  // Deep-link via ?report=<id> or Service Worker notification click message
  useEffect(() => {
    const queryReportId = params.get('report');
    if (queryReportId) {
      setActiveTab('queue');
      setSelectedId(queryReportId);
    }
  }, [params]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const payload = event.data as {type?: string; reportId?: string} | null;
      if (payload?.type === 'ADMIN_OPEN_REPORT') {
        setActiveTab('queue');
        if (payload.reportId) {
          setSelectedId(payload.reportId);
        }
        if (token) {
          void loadReports(token, {silent: true});
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', onSwMessage);
    };
  }, [token, loadReports]);

  // Foreground / minimized polling every 60s when notifications are enabled
  useEffect(() => {
    if (!token || !adminPwa.autoPollEnabled || adminPwa.permission !== 'granted') return;
    const timer = window.setInterval(() => {
      void loadReports(token, {silent: true});
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [token, adminPwa.autoPollEnabled, adminPwa.permission, loadReports]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = normalizeAdminToken(tokenInput.trim());
    if (!candidate) return;
    setCheckingAuth(true);
    setAuthError(null);
    try {
      const initialRes = await fetchAdminReports(candidate, {
        status: statusFilter,
        type: typeFilter,
        scope: scopeFilter,
        source: sourceFilter,
        limit: 200,
        offset: 0,
      });
      const initialReports = initialRes.reports || [];
      seenReportIdsRef.current = new Set(initialReports.map((r) => r.id));
      setReports(initialReports);
      setCounts(initialRes.counts || EMPTY_COUNTS);
      setListError(null);
      skipNextInitialFetchRef.current = true;
      saveAdminToken(candidate);
      setToken(candidate);
      setTokenInput('');
      setShowToken(false);
      showToast('Connexion Admin réussie.', 'success');
    } catch (err) {
      setAuthError(formatAdminErrorMessage(err, 'Connexion impossible.'));
    } finally {
      setCheckingAuth(false);
    }
  };

  const handleLogout = () => {
    clearAdminToken();
    seenReportIdsRef.current = null;
    setToken('');
    setReports([]);
    setSelectedId(null);
    setAuthError(null);
  };

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter((r) => {
      const haystack = [
        r.id,
        r.cantiqueTitle,
        r.cantiqueId,
        r.categoryId,
        r.type,
        r.proposedText,
        r.proposedTitle,
        r.message,
        r.reporterName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [reports, searchQuery]);

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedId) || null,
    [reports, selectedId],
  );

  useEffect(() => {
    if (!selectedReport) {
      setLiveCorpus(null);
      setDraftTargetBlocks([]);
      setDraftMissingBlocks([]);
      setDraftSplitParts([]);
      return;
    }
    setDraftStatus(selectedReport.status || 'new');
    setDraftProposedText(selectedReport.proposedText || '');
    setDraftProposedTitle(selectedReport.proposedTitle || '');
    setDraftProposedNumber(selectedReport.proposedNumber || '');
    setDraftExpectedLanguage(selectedReport.expectedLanguage || '');
    setDraftExpectedBlockType(selectedReport.expectedBlockType || '');
    setDraftInsertPosition(selectedReport.insertPosition || '');
    setDraftTargetCategory(selectedReport.targetCategory || '');
    setDraftTargetHymnId(selectedReport.targetHymnId || '');
    setDraftNewOrder(stringifyJsonField(selectedReport.newOrder));
    setDraftSplitConfig(stringifyJsonField(selectedReport.splitConfig));
    setDraftBlockId(selectedReport.blockId || '');
    setDraftVersionId(selectedReport.versionId || '');
    const parsedTargets = parseTargetBlocks(selectedReport.targetBlocks);
    if (
      parsedTargets.length === 0 &&
      selectedReport.type === 'bloc_a_supprimer' &&
      (selectedReport.targetIndex != null || selectedReport.blockId)
    ) {
      setDraftTargetBlocks([
        {
          index: selectedReport.targetIndex ?? 0,
          blockId: selectedReport.blockId || undefined,
          currentText: selectedReport.currentText || undefined,
        },
      ]);
    } else {
      setDraftTargetBlocks(parsedTargets);
    }
    setDraftMissingBlocks(parseMissingBlocks(selectedReport.missingBlocks));
    setDraftSplitParts(
      selectedReport.type === 'blocs_melanges'
        ? parseSplitParts(selectedReport.splitConfig, selectedReport.proposedText)
        : [],
    );
    setDraftReviewNote(selectedReport.reviewNote || '');
    setApplyResult(null);
    setConfirmDeleteId(null);

    if (selectedReport.categoryId) {
      loadCorpusByCategory(selectedReport.categoryId)
        .then((data) => setLiveCorpus(data))
        .catch(() => setLiveCorpus(null));
    } else {
      setLiveCorpus(null);
    }
  }, [selectedReport]);

  const liveContext = useMemo(() => {
    if (!liveCorpus || !selectedReport) return null;
    if (!selectedReport.cantiqueId) {
      return {
        categoryLabel: liveCorpus.taxonomy?.category_label,
        hymnTitle: null,
        number: null,
        blockLines: null,
        versionBlocks: [],
      };
    }
    const hymn = liveCorpus.hymns.find((h) => h.id === selectedReport.cantiqueId);
    if (!hymn) return null;
    const version =
      hymn.versions.find((v) => v.id === (draftVersionId || selectedReport.versionId)) ||
      hymn.versions[0];
    const versionBlocks = version?.content || [];
    const block =
      versionBlocks.find((b) => b.id === selectedReport.blockId) ||
      (selectedReport.targetIndex != null
        ? versionBlocks[selectedReport.targetIndex]
        : undefined);
    return {
      categoryLabel: liveCorpus.taxonomy?.category_label,
      hymnTitle: version?.title || hymn.title,
      number: version?.source?.number != null ? String(version.source.number) : null,
      language: version?.language?.label || version?.language?.code,
      blockLines: block ? block.lines.join('\n') : null,
      versionBlocks,
    };
  }, [liveCorpus, selectedReport, draftVersionId]);

  const availableTypes = useMemo(() => {
    const set = new Set<string>();
    reports.forEach((r) => {
      if (r.type) set.add(r.type);
    });
    return Array.from(set).sort();
  }, [reports]);

  const buildPatchBody = (overrideStatus?: AdminReportStatus) => {
    const body: Record<string, unknown> = {
      status: overrideStatus || draftStatus,
      proposedText: draftProposedText,
      proposedTitle: draftProposedTitle,
      proposedNumber: draftProposedNumber,
      expectedLanguage: draftExpectedLanguage,
      expectedBlockType: draftExpectedBlockType,
      insertPosition: draftInsertPosition,
      targetCategory: draftTargetCategory,
      targetHymnId: draftTargetHymnId,
      blockId: draftBlockId,
      versionId: draftVersionId,
      reviewNote: draftReviewNote,
    };
    if (selectedReport?.type === 'bloc_a_supprimer' && draftTargetBlocks.length > 0) {
      body.targetBlocks = draftTargetBlocks;
      body.targetIndex = draftTargetBlocks[0]?.index;
      body.blockId = draftTargetBlocks[0]?.blockId || draftBlockId;
    }
    if (selectedReport?.type === 'bloc_manquant' && draftMissingBlocks.length > 0) {
      const cleaned = draftMissingBlocks.map((b) => ({
        expectedBlockType: b.expectedBlockType || 'verse',
        insertPosition: b.insertPosition || 'end',
        proposedText: (b.proposedText || '').trim(),
      }));
      body.missingBlocks = cleaned;
      body.expectedBlockType = cleaned[0]?.expectedBlockType || draftExpectedBlockType;
      body.insertPosition = cleaned[0]?.insertPosition || draftInsertPosition;
      body.proposedText = formatMissingBlocksSummary(cleaned) || draftProposedText;
    }
    if (draftNewOrder.trim()) {
      body.newOrder = draftNewOrder.trim();
    }
    if (selectedReport?.type === 'blocs_melanges' && draftSplitParts.length >= 2) {
      const cleanedParts = draftSplitParts.map((p) => ({
        blockType: p.blockType || 'verse',
        ...(p.text?.trim() ? {text: p.text.trim()} : {}),
      }));
      body.splitConfig = {
        firstType: cleanedParts[0]?.blockType || 'verse',
        secondType: cleanedParts[1]?.blockType || 'refrain',
        parts: cleanedParts,
      };
      if (cleanedParts.some((p) => Boolean(p.text))) {
        body.proposedText = cleanedParts.map((p) => p.text || '').join('\n---\n');
      }
    } else if (draftSplitConfig.trim()) {
      body.splitConfig = draftSplitConfig.trim();
    }
    return body;
  };

  const handleSavePatch = async (overrideStatus?: AdminReportStatus) => {
    if (!selectedReport) return;
    setSavingPatch(true);
    try {
      const res = await patchAdminReport(
        token,
        selectedReport.id,
        buildPatchBody(overrideStatus),
      );
      setReports((prev) =>
        prev.map((item) => (item.id === selectedReport.id ? res.report : item)),
      );
      showToast('Signalement mis à jour.', 'success');
      loadReports(token);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        handleUnauthorized('Jeton Admin expiré ou invalide.');
        return;
      }
      showToast(err instanceof Error ? err.message : 'Échec de la mise à jour.', 'error');
    } finally {
      setSavingPatch(false);
    }
  };

  const handleApplyReport = async () => {
    if (!selectedReport) return;
    setApplyingReport(true);
    setApplyResult(null);
    try {
      const overrides: Record<string, unknown> = {};
      if (draftProposedText.trim()) overrides.proposedText = draftProposedText.trim();
      if (draftProposedTitle.trim()) overrides.proposedTitle = draftProposedTitle.trim();
      if (draftProposedNumber.trim()) overrides.proposedNumber = draftProposedNumber.trim();
      if (draftExpectedLanguage.trim()) overrides.expectedLanguage = draftExpectedLanguage.trim();
      if (draftExpectedBlockType.trim())
        overrides.expectedBlockType = draftExpectedBlockType.trim();
      if (draftInsertPosition.trim()) overrides.insertPosition = draftInsertPosition.trim();
      if (draftBlockId.trim()) overrides.blockId = draftBlockId.trim();
      if (draftVersionId.trim()) overrides.versionId = draftVersionId.trim();
      if (draftNewOrder.trim()) overrides.newOrder = draftNewOrder.trim();
      if (selectedReport.type === 'blocs_melanges' && draftSplitParts.length >= 2) {
        const cleanedParts = draftSplitParts.map((p) => ({
          blockType: p.blockType || 'verse',
          ...(p.text?.trim() ? {text: p.text.trim()} : {}),
        }));
        overrides.splitConfig = {
          firstType: cleanedParts[0]?.blockType || 'verse',
          secondType: cleanedParts[1]?.blockType || 'refrain',
          parts: cleanedParts,
        };
        if (cleanedParts.some((p) => Boolean(p.text))) {
          overrides.proposedText = cleanedParts.map((p) => p.text || '').join('\n---\n');
        }
      } else if (draftSplitConfig.trim()) {
        overrides.splitConfig = draftSplitConfig.trim();
      }
      if (selectedReport.type === 'bloc_a_supprimer' && draftTargetBlocks.length > 0) {
        overrides.targetBlocks = draftTargetBlocks;
        overrides.targetIndex = draftTargetBlocks[0]?.index;
        if (draftTargetBlocks[0]?.blockId) {
          overrides.blockId = draftTargetBlocks[0].blockId;
        }
      }
      if (selectedReport.type === 'bloc_manquant' && draftMissingBlocks.length > 0) {
        const cleaned = draftMissingBlocks.map((b) => ({
          expectedBlockType: b.expectedBlockType || 'verse',
          insertPosition: b.insertPosition || 'end',
          proposedText: (b.proposedText || '').trim(),
        }));
        overrides.missingBlocks = cleaned;
        if (cleaned[0]?.expectedBlockType) {
          overrides.expectedBlockType = cleaned[0].expectedBlockType;
        }
        if (cleaned[0]?.insertPosition) {
          overrides.insertPosition = cleaned[0].insertPosition;
        }
        const summary = formatMissingBlocksSummary(cleaned);
        if (summary) {
          overrides.proposedText = summary;
        }
      }

      const res = await applyAdminReport(token, selectedReport.id, overrides);
      setApplyResult(res);
      if (res.report) {
        setReports((prev) =>
          prev.map((item) => (item.id === selectedReport.id ? res.report! : item)),
        );
      }
      showToast(
        res.already
          ? 'Ce signalement possède déjà une Pull Request.'
          : 'Pull Request créée sur GitHub !',
        'success',
      );
      loadReports(token);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        handleUnauthorized('Jeton Admin expiré ou invalide.');
        return;
      }
      showToast(err instanceof Error ? err.message : 'Échec lors de l’application.', 'error');
    } finally {
      setApplyingReport(false);
    }
  };

  const handleDeleteReport = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteAdminReport(token, id);
      setReports((prev) => prev.filter((item) => item.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
      }
      setConfirmDeleteId(null);
      showToast('Signalement supprimé.', 'success');
      loadReports(token);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        handleUnauthorized('Jeton Admin expiré ou invalide.');
        return;
      }
      showToast(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 shadow-[var(--shadow-card)] space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">
                Modération Cantiques EUJC
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Accès réservé à l’administration
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3 py-2.5 text-xs text-[var(--text-secondary)] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-semibold">API :</span>{' '}
                <code className="break-all text-[11px]">{apiEndpoint}</code>
              </div>
              <span
                className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                  apiEnvironment === 'dev'
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : apiEnvironment === 'prod'
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-500/40 bg-slate-500/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {apiEnvironment === 'dev' ? 'DEV' : apiEnvironment === 'prod' ? 'PROD' : 'INCONNU'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border-soft)]">
              <span className="text-[11px] font-semibold text-[var(--text-tertiary)] mr-1">
                Cible :
              </span>
              {(
                [
                  ['auto', `Auto (${detectApiEnvironment(defaultApiEndpoint).toUpperCase()})`],
                  ['dev', 'DEV'],
                  ['prod', 'PROD'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleEndpointTargetChange(mode)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    endpointTarget === mode
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {hasDevProdMismatch && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-200 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="leading-relaxed">
                  Vous êtes sur un domaine DEV (<code>{currentHostname}</code>), mais ce build
                  cible l’API <strong>PROD</strong> (<code>lnk-studio.com</code>). Pour vous
                  connecter avec votre clé DEV, basculez la cible sur <strong>DEV</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleEndpointTargetChange('dev')}
                className="inline-flex min-h-[32px] items-center rounded-lg bg-amber-600 px-3 text-[11px] font-semibold text-white hover:bg-amber-700"
              >
                Basculer vers API DEV (dev.lnk-studio.com)
              </button>
            </div>
          )}

          {authError && (
            <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2.5 text-xs font-medium leading-relaxed text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-token-input"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Jeton d’accès administrateur ({apiEnvironment === 'dev' ? 'DEV' : apiEnvironment === 'prod' ? 'PROD' : 'Bearer'})
              </label>
              <div className="relative">
                <input
                  id="admin-token-input"
                  type={showToken ? 'text' : 'password'}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Collez le jeton Bearer…"
                  autoComplete="current-password"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] pl-3 pr-11 text-sm text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-page-alt)] hover:text-[var(--text-primary)]"
                  aria-label={showToken ? 'Masquer le jeton' : 'Afficher le jeton'}
                  title={showToken ? 'Masquer le jeton' : 'Afficher le jeton'}
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={!normalizeAdminToken(tokenInput) || checkingAuth}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--text-inverse)] transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-45"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{checkingAuth ? 'Vérification…' : 'Ouvrir l’espace Admin'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activePrUrl = selectedReport?.prUrl || selectedReport?.pr_url;
  const activePrNumber = selectedReport?.prNumber ?? selectedReport?.pr_number;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              Administration & Modération
            </h1>
            <span
              className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold uppercase ${
                apiEnvironment === 'dev'
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : apiEnvironment === 'prod'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-500/40 bg-slate-500/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              {apiEnvironment === 'dev' ? 'DEV' : apiEnvironment === 'prod' ? 'PROD' : 'ENV INCONNU'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Endpoint : <code>{apiEndpoint}</code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {adminPwa.notificationsSupported && (
            <button
              type="button"
              onClick={() => setShowPushPanel((v) => !v)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                adminPwa.permission === 'granted'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-page-alt)]'
              }`}
            >
              {adminPwa.permission === 'granted' ? (
                <BellRing className="h-3.5 w-3.5" />
              ) : adminPwa.permission === 'denied' ? (
                <BellOff className="h-3.5 w-3.5 text-red-500" />
              ) : (
                <Bell className="h-3.5 w-3.5" />
              )}
              <span>
                {adminPwa.permission === 'granted'
                  ? adminPwa.hasPushSubscription
                    ? 'Push actif'
                    : 'Alertes actives'
                  : 'Notifications'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => loadReports(token)}
            disabled={loadingList}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page-alt)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-red-600"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      {/* Push Notifications & PWA Control Panel */}
      {showPushPanel && adminPwa.notificationsSupported && (
        <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-soft)] space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Notifications Push Admin (`/admin/`)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {adminPwa.permission === 'denied'
                  ? 'Les notifications sont bloquées dans les réglages du navigateur pour ce site.'
                  : adminPwa.hasVapidKey && adminPwa.hasPushSubscription && adminPwa.pushStatus === 'synced'
                    ? 'Web Push actif : vous recevrez une alerte même lorsque l’application est fermée.'
                    : adminPwa.hasVapidKey && adminPwa.hasPushSubscription
                      ? 'Abonnement navigateur prêt. Activez `action: "push_subscribe"` sur LNK Studio pour l’envoi en arrière-plan.'
                      : 'Alertes locales prêtes lorsque la PWA est ouverte. Ajoutez `VITE_VAPID_PUBLIC_KEY` + envoi VAPID côté LNK Studio pour le push en arrière-plan.'}
              </p>
              {adminPwa.errorMessage && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {adminPwa.errorMessage}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {adminPwa.permission !== 'granted' ? (
                <button
                  type="button"
                  disabled={adminPwa.busy || adminPwa.permission === 'denied'}
                  onClick={async () => {
                    const res = await adminPwa.enableNotifications();
                    if (res.granted) {
                      showToast('Notifications Admin activées.', 'success');
                    } else {
                      showToast('Permission de notification refusée.', 'error');
                    }
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--text-inverse)] disabled:opacity-45"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  <span>{adminPwa.busy ? 'Activation…' : 'Activer les notifications'}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={adminPwa.busy}
                    onClick={async () => {
                      const ok = await adminPwa.sendTestNotification();
                      if (ok) {
                        showToast('Notification de test envoyée.', 'success');
                      }
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page-alt)]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Tester</span>
                  </button>

                  {adminPwa.hasVapidKey && !adminPwa.hasPushSubscription && (
                    <button
                      type="button"
                      disabled={adminPwa.busy}
                      onClick={() => adminPwa.enableNotifications()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--text-inverse)]"
                    >
                      <BellRing className="h-3.5 w-3.5" />
                      <span>Abonner au Push serveur</span>
                    </button>
                  )}

                  {adminPwa.hasPushSubscription && (
                    <button
                      type="button"
                      disabled={adminPwa.busy}
                      onClick={async () => {
                        await adminPwa.disablePushSubscription();
                        showToast('Abonnement Push désactivé.', 'success');
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/10 px-3 text-xs font-semibold text-red-700 dark:text-red-300"
                    >
                      <BellOff className="h-3.5 w-3.5" />
                      <span>Désactiver Push</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-soft)] pt-3 text-xs text-[var(--text-secondary)]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={adminPwa.autoPollEnabled}
                onChange={(e) => adminPwa.setAutoPollEnabled(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--accent-primary)]"
              />
              <span>Vérifier automatiquement les nouveaux signalements (60 s)</span>
            </label>

            {adminPwa.subscriptionJson && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    .writeText(adminPwa.subscriptionJson || '')
                    .then(() => showToast('Abonnement PushSubscription copié.', 'success'))
                    .catch(() => {});
                }}
                className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copier JSON PushSubscription</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Mode Switch Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('queue')}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition ${
            activeTab === 'queue'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-inverse)]'
              : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
          }`}
        >
          <span>Signalements ({counts.all})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('direct')}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition ${
            activeTab === 'direct'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-inverse)]'
              : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
          }`}
        >
          <Wrench className="h-4 w-4" />
          <span>Correction directe</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audio')}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition ${
            activeTab === 'audio'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-inverse)]'
              : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
          }`}
        >
          <Music className="h-4 w-4" />
          <span>Audio (R2)</span>
        </button>
      </div>

      {activeTab === 'direct' ? (
        <AdminDirectPatchPanel
          token={token}
          onUnauthorized={handleUnauthorized}
          onSuccess={() => loadReports(token)}
        />
      ) : activeTab === 'audio' ? (
        <AdminAudioPanel
          token={token}
          initialTarget={audioTarget}
          onUnauthorized={handleUnauthorized}
          onSuccess={() => loadReports(token)}
        />
      ) : (
        <div className="space-y-4">
          {/* Status Counters */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['all', `Tous (${counts.all})`],
                ['new', `Nouveaux (${counts.new})`],
                ['read', `Lus (${counts.read})`],
                ['in_progress', `PR en cours (${counts.in_progress})`],
                ['resolved', `Résolus (${counts.resolved})`],
                ['rejected', `Rejetés (${counts.rejected})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`min-h-[36px] rounded-xl border px-3 text-xs font-semibold transition ${
                  statusFilter === key
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Filters Bar */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-tertiary)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrer par titre, ID, texte, auteur…"
                aria-label="Filtrer les signalements par titre, ID, texte ou auteur"
                className="min-h-[42px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-9 pr-3 text-sm text-[var(--text-primary)]"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filtrer par type de signalement"
              className="min-h-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="all">Tous les types</option>
              {availableTypes.map((tp) => (
                <option key={tp} value={tp}>
                  {tp}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-1 gap-2 min-[340px]:grid-cols-2">
              <select
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value)}
                aria-label="Filtrer par portée"
                className="min-h-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="all">Scope : tous</option>
                <option value="cantique">cantique</option>
                <option value="categorie">categorie</option>
                <option value="catalogue">catalogue</option>
              </select>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                aria-label="Filtrer par source"
                className="min-h-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="all">Source : toutes</option>
                <option value="pwa">pwa</option>
                <option value="admin_direct">admin_direct</option>
                <option value="admin">admin</option>
              </select>
            </div>
          </div>

          {listError && (
            <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300">
              {listError}
            </div>
          )}

          {/* Master / Detail Layout */}
          <div className="fold-split-2col grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* List */}
            <div className="lg:col-span-5 space-y-2.5">
              {loadingList && reports.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 text-center text-sm text-[var(--text-secondary)]">
                  Chargement des signalements…
                </div>
              ) : filteredReports.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 text-center text-sm text-[var(--text-secondary)]">
                  Aucun signalement correspondant.
                </div>
              ) : (
                filteredReports.map((r) => {
                  const meta = STATUS_META[r.status] || STATUS_META.new;
                  const isSelected = r.id === selectedId;
                  const rPrNumber = r.prNumber ?? r.pr_number;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedId(r.id)}
                      className={`w-full rounded-2xl border p-3.5 text-left transition space-y-2 ${
                        isSelected
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]/50'
                          : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="rounded-md bg-[var(--bg-page)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                            {r.type}
                          </span>
                          {r.autoApplyable && (
                            <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              Auto PR
                            </span>
                          )}
                          {r.source === 'admin_direct' && (
                            <span className="rounded-md bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700 dark:text-purple-300">
                              Admin direct
                            </span>
                          )}
                        </div>
                        {rPrNumber != null && (
                          <span className="text-[11px] font-semibold text-[var(--accent-primary)]">
                            PR #{rPrNumber}
                          </span>
                        )}
                      </div>

                      <div>
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {r.cantiqueTitle || r.proposedTitle || r.categoryLabel || r.categoryId || 'Signalement global'}
                        </p>
                        <p className="truncate text-xs text-[var(--text-secondary)]">
                          {r.proposedText || r.message || r.reviewNote || 'Aucun texte'}
                        </p>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[var(--text-tertiary)]">
                        <span>{r.categoryId || r.scope || '-'}</span>
                        <span>{formatDate(r.createdAt)}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Detail Panel */}
            <div className="lg:col-span-7">
              {!selectedReport ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-10 text-center text-sm text-[var(--text-secondary)]">
                  Sélectionnez un signalement à gauche pour le consulter, le modifier, le supprimer ou ouvrir une Pull Request.
                </div>
              ) : (
                <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-soft)] pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[var(--bg-page)] px-2 py-0.5 text-xs font-bold text-[var(--accent-primary)]">
                          {selectedReport.type}
                        </span>
                        <span className="text-xs text-[var(--text-tertiary)]">
                          ID : <code>{selectedReport.id}</code>
                        </span>
                      </div>
                      <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                        {selectedReport.cantiqueTitle ||
                          selectedReport.proposedTitle ||
                          selectedReport.categoryId ||
                          'Signalement'}
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Catégorie : <code>{selectedReport.categoryId || '-'}</code> · Langue :{' '}
                        <code>{selectedReport.languageCode || '-'}</code> · Auteur :{' '}
                        {selectedReport.reporterName || 'Anonyme'}
                        {selectedReport.reporterContact
                          ? ` (${selectedReport.reporterContact})`
                          : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {selectedReport.type === 'audio_melodie' && (
                        <button
                          type="button"
                          onClick={() => {
                            const submittedMeta = parseAudioMeta(selectedReport.audioMeta);
                            const submittedUrl = resolveReportAudioUrl(selectedReport);
                            setAudioTarget({
                              categoryId: selectedReport.categoryId,
                              hymnId: selectedReport.cantiqueId,
                              versionId: draftVersionId || selectedReport.versionId,
                              reportId: selectedReport.id,
                              externalUrl: submittedUrl,
                              pendingAudioR2Key: selectedReport.audioR2Key || null,
                              title: submittedMeta?.title || null,
                              variant: submittedMeta?.variant || null,
                              durationSec: submittedMeta?.durationSec || null,
                              attribution: submittedMeta?.attribution || null,
                              mimeType: submittedMeta?.mimeType || null,
                              sizeBytes: submittedMeta?.sizeBytes || null,
                            });
                            setActiveTab('audio');
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--text-inverse)]"
                        >
                          <Music className="h-3.5 w-3.5" />
                          <span>Associer un audio (R2)</span>
                        </button>
                      )}
                      {selectedReport.categoryId && selectedReport.cantiqueId && (
                        <a
                          href={`/cantique/${encodeURIComponent(selectedReport.categoryId)}/${encodeURIComponent(selectedReport.cantiqueId)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                        >
                          <span>Ouvrir cantique</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {activePrUrl && isSafeHttpsUrl(activePrUrl) && (
                        <a
                          href={activePrUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white"
                        >
                          <GitPullRequest className="h-3.5 w-3.5" />
                          <span>PR #{activePrNumber ?? ''}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Live & Submitted Context */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] p-3 space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-tertiary)]">
                        Actuel (recueil / rapport)
                      </p>
                      {liveContext?.hymnTitle && (
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {liveContext.number ? `N° ${liveContext.number} · ` : ''}
                          {liveContext.hymnTitle}
                        </p>
                      )}
                      <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[var(--text-secondary)]">
                        {selectedReport.type === 'bloc_a_supprimer' && draftTargetBlocks.length > 1
                          ? draftTargetBlocks
                              .map((t) => {
                                const matched =
                                  liveContext?.versionBlocks?.find((b) => b.id === t.blockId) ||
                                  liveContext?.versionBlocks?.[t.index];
                                const label = matched
                                  ? blockLabel(matched, t.index)
                                  : `Bloc #${t.index + 1}`;
                                const body = matched
                                  ? matched.lines.join('\n')
                                  : t.currentText || '';
                                return `[${label}]\n${body}`;
                              })
                              .join('\n\n---\n\n')
                          : liveContext?.blockLines ||
                            selectedReport.currentText ||
                            'Aucun texte source enregistré.'}
                      </pre>
                    </div>

                    <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] p-3 space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-tertiary)]">
                        Message & Détails utilisateur
                      </p>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-primary)]">
                        {selectedReport.message || 'Aucun commentaire libre.'}
                      </p>
                      <p className="text-[11px] text-[var(--text-tertiary)]">
                        Créé : {formatDate(selectedReport.createdAt)} · Plateforme :{' '}
                        {selectedReport.platform || 'pwa'} ({selectedReport.appVersion || '-'})
                      </p>
                    </div>
                  </div>

                  {selectedReport.type === 'audio_melodie' &&
                    (() => {
                      const submittedAudioUrl = resolveReportAudioUrl(selectedReport);
                      const submittedAudioMeta = parseAudioMeta(selectedReport.audioMeta);
                      if (!submittedAudioUrl && !submittedAudioMeta) return null;
                      return (
                        <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] p-3.5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-tertiary)]">
                              Audio soumis pour modération
                            </p>
                            {submittedAudioMeta?.rightsConfirmed && (
                              <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                Droits confirmés par l’auteur
                              </span>
                            )}
                          </div>
                          {submittedAudioMeta && (
                            <p className="text-xs text-[var(--text-secondary)]">
                              {submittedAudioMeta.title ? (
                                <strong className="text-[var(--text-primary)]">
                                  {submittedAudioMeta.title}
                                </strong>
                              ) : (
                                submittedAudioMeta.originalFileName || 'Enregistrement audio'
                              )}
                              {submittedAudioMeta.variant ? ` · ${submittedAudioMeta.variant}` : ''}
                              {submittedAudioMeta.attribution
                                ? ` · ${submittedAudioMeta.attribution}`
                                : ''}
                              {submittedAudioMeta.durationSec
                                ? ` · ${formatDurationSec(submittedAudioMeta.durationSec)}`
                                : ''}
                              {submittedAudioMeta.sizeBytes
                                ? ` · ${formatAudioStorageSize(submittedAudioMeta.sizeBytes)}`
                                : ''}
                            </p>
                          )}
                          {submittedAudioUrl && (
                            <audio
                              controls
                              preload="metadata"
                              src={submittedAudioUrl}
                              className="w-full h-9"
                            />
                          )}
                          {selectedReport.audioR2Key && (
                            <p className="break-all text-[11px] text-[var(--text-tertiary)]">
                              Quarantaine R2 : <code>{selectedReport.audioR2Key}</code>
                            </p>
                          )}
                        </div>
                      );
                    })()}

                  {applyResult && (
                    <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {applyResult.already
                            ? 'PR déjà existante'
                            : 'Pull Request créée sur GitHub'}
                        </span>
                      </div>
                      {applyResult.change_description && (
                        <p className="text-xs text-[var(--text-secondary)]">
                          {applyResult.change_description}
                        </p>
                      )}
                      {applyResult.pr_url && isSafeHttpsUrl(applyResult.pr_url) && (
                        <a
                          href={applyResult.pr_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] underline"
                        >
                          <span>Ouvrir la PR #{applyResult.pr_number}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Editable Fields (PATCH) */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor={`${baseId}-draft-status`}
                          className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          Statut
                        </label>
                        <select
                          id={`${baseId}-draft-status`}
                          value={draftStatus}
                          onChange={(e) => setDraftStatus(e.target.value as AdminReportStatus)}
                          className="min-h-[40px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                        >
                          <option value="new">Nouveau (new)</option>
                          <option value="read">Lu (read)</option>
                          <option value="in_progress">PR en cours (in_progress)</option>
                          <option value="resolved">Résolu (resolved)</option>
                          <option value="rejected">Rejeté (rejected)</option>
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`${baseId}-draft-title`}
                          className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          Titre proposé
                        </label>
                        <input
                          id={`${baseId}-draft-title`}
                          type="text"
                          value={draftProposedTitle}
                          onChange={(e) => setDraftProposedTitle(e.target.value)}
                          className="min-h-[40px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`${baseId}-draft-number`}
                          className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          Numéro proposé
                        </label>
                        <input
                          id={`${baseId}-draft-number`}
                          type="text"
                          value={draftProposedNumber}
                          onChange={(e) => setDraftProposedNumber(e.target.value)}
                          className="min-h-[40px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                        />
                      </div>
                    </div>

                    {selectedReport.type === 'bloc_a_supprimer' && (
                      <div className="space-y-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[var(--text-primary)]">
                            Blocs en trop à supprimer ({draftTargetBlocks.length}{' '}
                            {draftTargetBlocks.length > 1 ? 'sélectionnés' : 'sélectionné'})
                          </p>
                          {draftTargetBlocks.length > 0 && (
                            <span className="text-[11px] text-[var(--text-tertiary)]">
                              PR supprimera tous les blocs cochés
                            </span>
                          )}
                        </div>

                        {liveContext?.versionBlocks && liveContext.versionBlocks.length > 0 ? (
                          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                            {liveContext.versionBlocks.map((blk, i) => {
                              const checked = draftTargetBlocks.some(
                                (t) => (t.blockId && t.blockId === blk.id) || t.index === i,
                              );
                              return (
                                <label
                                  key={blk.id}
                                  className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 transition ${
                                    checked
                                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]/50'
                                      : 'border-[var(--border-soft)] bg-[var(--bg-elevated)]'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {
                                      setDraftTargetBlocks((prev) => {
                                        const exists = prev.some(
                                          (t) =>
                                            (t.blockId && t.blockId === blk.id) || t.index === i,
                                        );
                                        if (exists && prev.length <= 1) {
                                          return prev;
                                        }
                                        const next = exists
                                          ? prev.filter(
                                              (t) =>
                                                !(
                                                  (t.blockId && t.blockId === blk.id) ||
                                                  t.index === i
                                                ),
                                            )
                                          : [
                                              ...prev,
                                              {
                                                index: i,
                                                blockId: blk.id,
                                                blockType: blk.type,
                                                currentText: blk.lines.join('\n'),
                                              },
                                            ].sort((a, b) => a.index - b.index);
                                        setDraftBlockId(next[0]?.blockId || '');
                                        return next;
                                      });
                                    }}
                                    className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-[11px] font-bold text-[var(--accent-primary)]">
                                      {blockLabel(blk, i)}{' '}
                                      <span className="font-mono font-normal text-[var(--text-tertiary)]">
                                        ({blk.id})
                                      </span>
                                    </p>
                                    <p className="line-clamp-2 whitespace-pre-line text-xs text-[var(--text-secondary)]">
                                      {blk.lines.join('\n')}
                                    </p>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        ) : draftTargetBlocks.length > 0 ? (
                          <div className="space-y-1.5">
                            {draftTargetBlocks.map((t, idx) => (
                              <div
                                key={`${t.blockId || 'idx'}-${t.index}-${idx}`}
                                className="flex items-start justify-between gap-2 rounded-lg border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-2.5"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-[11px] font-bold text-[var(--accent-primary)]">
                                    Bloc #{t.index + 1}
                                    {t.blockType ? ` (${t.blockType})` : ''}
                                    {t.blockId ? ` · ${t.blockId}` : ''}
                                  </p>
                                  {t.currentText && (
                                    <p className="mt-0.5 whitespace-pre-line text-xs text-[var(--text-secondary)]">
                                      {t.currentText}
                                    </p>
                                  )}
                                </div>
                                {draftTargetBlocks.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDraftTargetBlocks((prev) => {
                                        const next = prev.filter((_, i) => i !== idx);
                                        setDraftBlockId(next[0]?.blockId || '');
                                        return next;
                                      })
                                    }
                                    className="inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    <span>Retirer</span>
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[var(--text-tertiary)]">
                            Aucun bloc cible structuré enregistré.
                          </p>
                        )}
                      </div>
                    )}

                    {selectedReport.type === 'bloc_manquant' && draftMissingBlocks.length > 0 ? (
                      <div className="space-y-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[var(--text-primary)]">
                            Blocs manquants à insérer ({draftMissingBlocks.length})
                          </p>
                          <div>
                            <label
                              htmlFor={`${baseId}-draft-missing-lang`}
                              className="mr-2 text-[11px] font-semibold text-[var(--text-secondary)]"
                            >
                              Langue attendue :
                            </label>
                            <input
                              id={`${baseId}-draft-missing-lang`}
                              type="text"
                              value={draftExpectedLanguage}
                              onChange={(e) => setDraftExpectedLanguage(e.target.value)}
                              placeholder="lua | sw | ln | fr | autres"
                              className="min-h-[32px] w-36 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--text-primary)]"
                            />
                          </div>
                        </div>

                        {draftMissingBlocks.map((item, itemIdx) => (
                          <div
                            key={itemIdx}
                            className="space-y-2.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[var(--accent-primary)]">
                                Bloc manquant #{itemIdx + 1}
                              </span>
                              {draftMissingBlocks.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftMissingBlocks((prev) => {
                                      const next = prev.filter((_, idx) => idx !== itemIdx);
                                      return next.map((entry, idx) => {
                                        if (entry.insertPosition.startsWith('after:new:')) {
                                          const refIdx = Number(
                                            entry.insertPosition.slice('after:new:'.length),
                                          );
                                          if (!Number.isFinite(refIdx) || refIdx >= idx) {
                                            return {
                                              ...entry,
                                              insertPosition:
                                                idx === 0 ? 'end' : `after:new:${idx - 1}`,
                                            };
                                          }
                                        }
                                        return entry;
                                      });
                                    })
                                  }
                                  className="inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>Retirer</span>
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              <div>
                                <label
                                  htmlFor={`${baseId}-missing-type-${itemIdx}`}
                                  className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
                                >
                                  Type de bloc
                                </label>
                                <select
                                  id={`${baseId}-missing-type-${itemIdx}`}
                                  value={item.expectedBlockType}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setDraftMissingBlocks((prev) =>
                                      prev.map((entry, idx) =>
                                        idx === itemIdx
                                          ? {...entry, expectedBlockType: val}
                                          : entry,
                                      ),
                                    );
                                  }}
                                  className="min-h-[38px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                                >
                                  {BLOCK_TYPE_CHOICES.map((c) => (
                                    <option key={c.value} value={c.value}>
                                      {c.label} ({c.value})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label
                                  htmlFor={`${baseId}-missing-pos-${itemIdx}`}
                                  className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
                                >
                                  Position d’insertion
                                </label>
                                {liveContext?.versionBlocks &&
                                liveContext.versionBlocks.length > 0 ? (
                                  <select
                                    id={`${baseId}-missing-pos-${itemIdx}`}
                                    value={item.insertPosition}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setDraftMissingBlocks((prev) =>
                                        prev.map((entry, idx) =>
                                          idx === itemIdx
                                            ? {...entry, insertPosition: val}
                                            : entry,
                                        ),
                                      );
                                    }}
                                    className="min-h-[38px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                                  >
                                    <option value="start">Au tout début (start)</option>
                                    {liveContext.versionBlocks.map((blk, i) => (
                                      <option key={blk.id} value={`after:${blk.id}`}>
                                        Après : {blockLabel(blk, i)} ({blk.id})
                                      </option>
                                    ))}
                                    {itemIdx > 0 &&
                                      Array.from({length: itemIdx}, (_, prevIdx) => (
                                        <option
                                          key={`new-${prevIdx}`}
                                          value={`after:new:${prevIdx}`}
                                        >
                                          Juste après le bloc manquant #{prevIdx + 1}
                                        </option>
                                      ))}
                                    <option value="end">À la fin (end)</option>
                                    {item.insertPosition !== 'start' &&
                                      item.insertPosition !== 'end' &&
                                      !item.insertPosition.startsWith('after:new:') &&
                                      !liveContext.versionBlocks.some(
                                        (b) => `after:${b.id}` === item.insertPosition,
                                      ) && (
                                        <option value={item.insertPosition}>
                                          {item.insertPosition}
                                        </option>
                                      )}
                                  </select>
                                ) : (
                                  <input
                                    id={`${baseId}-missing-pos-${itemIdx}`}
                                    type="text"
                                    value={item.insertPosition}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setDraftMissingBlocks((prev) =>
                                        prev.map((entry, idx) =>
                                          idx === itemIdx
                                            ? {...entry, insertPosition: val}
                                            : entry,
                                        ),
                                      );
                                    }}
                                    placeholder="start | end | after:blk-... | after:new:0"
                                    className="min-h-[38px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                                  />
                                )}
                              </div>
                            </div>

                            <div>
                              <label
                                htmlFor={`${baseId}-missing-text-${itemIdx}`}
                                className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
                              >
                                Texte du bloc manquant #{itemIdx + 1}
                              </label>
                              <textarea
                                id={`${baseId}-missing-text-${itemIdx}`}
                                rows={3}
                                value={item.proposedText || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftMissingBlocks((prev) =>
                                    prev.map((entry, idx) =>
                                      idx === itemIdx ? {...entry, proposedText: val} : entry,
                                    ),
                                  );
                                }}
                                placeholder="Saisissez le texte exact (1 ligne par vers)…"
                                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] p-2.5 text-xs leading-relaxed text-[var(--text-primary)]"
                              />
                            </div>
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={() =>
                            setDraftMissingBlocks((prev) => [
                              ...prev,
                              {
                                expectedBlockType:
                                  prev[prev.length - 1]?.expectedBlockType || 'verse',
                                insertPosition: `after:new:${prev.length - 1}`,
                                proposedText: '',
                              },
                            ])
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Ajouter un autre bloc manquant</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label
                              htmlFor={`${baseId}-draft-lang`}
                              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                            >
                              Langue attendue
                            </label>
                            <input
                              id={`${baseId}-draft-lang`}
                              type="text"
                              value={draftExpectedLanguage}
                              onChange={(e) => setDraftExpectedLanguage(e.target.value)}
                              placeholder="lua | sw | ln | fr | autres"
                              className="min-h-[40px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`${baseId}-draft-btype`}
                              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                            >
                              Type de bloc attendu
                            </label>
                            <input
                              id={`${baseId}-draft-btype`}
                              type="text"
                              value={draftExpectedBlockType}
                              onChange={(e) => setDraftExpectedBlockType(e.target.value)}
                              placeholder="verse | refrain | comment"
                              className="min-h-[40px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`${baseId}-draft-inspos`}
                              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                            >
                              Position d’insertion
                            </label>
                            <input
                              id={`${baseId}-draft-inspos`}
                              type="text"
                              value={draftInsertPosition}
                              onChange={(e) => setDraftInsertPosition(e.target.value)}
                              placeholder="start | end | after:blk-..."
                              className="min-h-[40px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                            <label
                              htmlFor={`${baseId}-draft-proposed-text`}
                              className="block text-xs font-semibold text-[var(--text-secondary)]"
                            >
                              Texte proposé (`proposedText`)
                            </label>
                            {selectedReport.type === 'bloc_manquant' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftMissingBlocks([
                                    {
                                      expectedBlockType: draftExpectedBlockType || 'verse',
                                      insertPosition: draftInsertPosition || 'end',
                                      proposedText: draftProposedText,
                                    },
                                  ])
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
                              >
                                <Plus className="h-3 w-3" />
                                <span>Passer en mode multi-blocs</span>
                              </button>
                            )}
                          </div>
                          <textarea
                            id={`${baseId}-draft-proposed-text`}
                            rows={4}
                            value={draftProposedText}
                            onChange={(e) => setDraftProposedText(e.target.value)}
                            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] p-3 text-xs leading-relaxed text-[var(--text-primary)]"
                          />
                        </div>
                      </>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <p className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Version ID / Block ID
                        </p>
                        <div
                          className="grid grid-cols-2 gap-2"
                          role="group"
                          aria-label="Identifiants version et bloc"
                        >
                          <input
                            type="text"
                            value={draftVersionId}
                            onChange={(e) => setDraftVersionId(e.target.value)}
                            placeholder="versionId"
                            aria-label="Version ID"
                            className="min-h-[38px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                          />
                          <input
                            type="text"
                            value={draftBlockId}
                            onChange={(e) => setDraftBlockId(e.target.value)}
                            placeholder="blockId"
                            aria-label="Block ID"
                            className="min-h-[38px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                          />
                        </div>
                      </div>
                      <div>
                        <p className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Catégorie / Cantique cible (fusion/déplacement)
                        </p>
                        <div
                          className="grid grid-cols-2 gap-2"
                          role="group"
                          aria-label="Catégorie et cantique cible"
                        >
                          <input
                            type="text"
                            value={draftTargetCategory}
                            onChange={(e) => setDraftTargetCategory(e.target.value)}
                            placeholder="targetCategory"
                            aria-label="Catégorie cible"
                            className="min-h-[38px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                          />
                          <input
                            type="text"
                            value={draftTargetHymnId}
                            onChange={(e) => setDraftTargetHymnId(e.target.value)}
                            placeholder="targetHymnId"
                            aria-label="Identifiant du cantique cible"
                            className="min-h-[38px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                          />
                        </div>
                      </div>
                    </div>

                    {selectedReport.type === 'blocs_melanges' && draftSplitParts.length >= 2 && (
                      <div className="space-y-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[var(--text-primary)]">
                            Blocs mélangés à scinder ({draftSplitParts.length} parties)
                          </p>
                          {(liveContext?.blockLines || selectedReport.currentText) && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraftSplitParts((prev) =>
                                  prev.map((part, idx) =>
                                    idx === 0 && !part.text?.trim()
                                      ? {
                                          ...part,
                                          text:
                                            liveContext?.blockLines ||
                                            selectedReport.currentText ||
                                            '',
                                        }
                                      : part,
                                  ),
                                )
                              }
                              className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
                            >
                              Pré-remplir partie #1 depuis le bloc
                            </button>
                          )}
                        </div>

                        {draftSplitParts.map((part, partIdx) => (
                          <div
                            key={partIdx}
                            className="space-y-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[var(--accent-primary)]">
                                Partie #{partIdx + 1}
                              </span>
                              {draftSplitParts.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftSplitParts((prev) =>
                                      prev.filter((_, idx) => idx !== partIdx),
                                    )
                                  }
                                  className="inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>Retirer</span>
                                </button>
                              )}
                            </div>

                            <div>
                              <label
                                htmlFor={`${baseId}-split-type-${partIdx}`}
                                className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
                              >
                                Type de la partie #{partIdx + 1}
                              </label>
                              <select
                                id={`${baseId}-split-type-${partIdx}`}
                                value={part.blockType}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftSplitParts((prev) =>
                                    prev.map((entry, idx) =>
                                      idx === partIdx ? {...entry, blockType: val} : entry,
                                    ),
                                  );
                                }}
                                className="min-h-[38px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                              >
                                {BLOCK_TYPE_CHOICES.map((c) => (
                                  <option key={c.value} value={c.value}>
                                    {c.label} ({c.value})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label
                                htmlFor={`${baseId}-split-text-${partIdx}`}
                                className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
                              >
                                Texte de la partie #{partIdx + 1}
                              </label>
                              <textarea
                                id={`${baseId}-split-text-${partIdx}`}
                                rows={3}
                                value={part.text || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftSplitParts((prev) =>
                                    prev.map((entry, idx) =>
                                      idx === partIdx ? {...entry, text: val} : entry,
                                    ),
                                  );
                                }}
                                placeholder="Saisissez le texte de cette partie…"
                                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] p-2.5 text-xs leading-relaxed text-[var(--text-primary)]"
                              />
                            </div>
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={() =>
                            setDraftSplitParts((prev) => [
                              ...prev,
                              {blockType: 'verse', text: ''},
                            ])
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Ajouter une autre partie</span>
                        </button>
                      </div>
                    )}

                    {(draftNewOrder || (draftSplitConfig && selectedReport.type !== 'blocs_melanges')) && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`${baseId}-draft-new-order`}
                            className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                          >
                            Ordre (`newOrder` JSON)
                          </label>
                          <input
                            id={`${baseId}-draft-new-order`}
                            type="text"
                            value={draftNewOrder}
                            onChange={(e) => setDraftNewOrder(e.target.value)}
                            className="min-h-[38px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 font-mono text-[11px] text-[var(--text-primary)]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`${baseId}-draft-split-config`}
                            className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                          >
                            Split config (`splitConfig` JSON)
                          </label>
                          <input
                            id={`${baseId}-draft-split-config`}
                            type="text"
                            value={draftSplitConfig}
                            onChange={(e) => setDraftSplitConfig(e.target.value)}
                            className="min-h-[38px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 font-mono text-[11px] text-[var(--text-primary)]"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor={`${baseId}-draft-review-note`}
                        className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        Note Admin (`reviewNote`)
                      </label>
                      <input
                        id={`${baseId}-draft-review-note`}
                        type="text"
                        value={draftReviewNote}
                        onChange={(e) => setDraftReviewNote(e.target.value)}
                        placeholder="Note interne ou motif de rejet…"
                        className="min-h-[40px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleSavePatch()}
                        disabled={savingPatch || applyingReport}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page-alt)] disabled:opacity-45"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{savingPatch ? 'Enregistrement…' : 'Enregistrer (PATCH)'}</span>
                      </button>

                      {selectedReport.status === 'new' && (
                        <button
                          type="button"
                          onClick={() => handleSavePatch('read')}
                          disabled={savingPatch}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <span>Marquer lu</span>
                        </button>
                      )}

                      {selectedReport.autoApplyable && (
                        <button
                          type="button"
                          onClick={handleApplyReport}
                          disabled={applyingReport || savingPatch}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45"
                        >
                          <GitPullRequest className="h-3.5 w-3.5" />
                          <span>
                            {applyingReport ? 'Création PR…' : 'Appliquer & Ouvrir PR'}
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {selectedReport.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleSavePatch('rejected')}
                          disabled={savingPatch}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-semibold text-amber-700 dark:text-amber-300"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Rejeter</span>
                        </button>
                      )}

                      {confirmDeleteId === selectedReport.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteReport(selectedReport.id)}
                            disabled={deletingId === selectedReport.id}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>
                              {deletingId === selectedReport.id ? 'Suppression…' : 'Confirmer'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] rounded-xl border border-[var(--border-strong)] px-2.5 text-xs font-semibold text-[var(--text-secondary)]"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedReport.id)}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-red-500/35 bg-red-500/10 px-3 text-xs font-semibold text-red-700 dark:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Supprimer</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
