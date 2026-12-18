import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Link as LinkIcon,
  Music,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, {useEffect, useId, useMemo, useRef, useState} from 'react';
import {filterSearchItems, resolveSearchMatchVersion} from '../core/search';
import {canonicalLanguageCode, canonicalLanguageLabel} from '../core/text';
import type {
  AudioVariant,
  CanonicalCorpus,
  DomainId,
  Hymn,
  ReportMode,
  ReportScope,
  ReportType,
  SearchIndexItem,
} from '../core/types';
import {useApp} from '../services/AppContext';
import {formatAudioStorageSize, formatDurationSec} from '../services/audioService';
import {loadCorpusByCategory} from '../services/catalogService';
import {
  APP_VERSION,
  isSafeHttpsUrl,
  submitReport,
  validatePublicAudioFile,
  type AudioSubmissionMeta,
  type MissingBlockProposal,
  type SplitBlockPart,
  type TargetBlockRef,
} from '../services/reportService';
import {useRouter} from '../ui/router';
import {TurnstileWidget, type TurnstileStatus} from '../ui/TurnstileWidget';

const SCOPE_LABELS: Record<ReportScope, string> = {
  cantique: 'Cantique',
  'liste-lessons': 'Leçons du Chemin',
  'liste-cantiques': 'Liste de cantiques',
  'liste-dimanche': 'Cantiques du Dimanche',
  'liste-priere': 'Cantiques de prière',
  'liste-autres': 'Autres recueils',
  global: 'Application Cantiques EUJC',
};

const SCOPE_TO_DOMAIN: Partial<Record<ReportScope, DomainId>> = {
  'liste-lessons': 'lessons',
  'liste-dimanche': 'sunday',
  'liste-priere': 'prayer',
  'liste-autres': 'a-classer',
};

const LANGUAGE_CHOICES = [
  {code: 'lua', label: 'Tshiluba'},
  {code: 'sw', label: 'Swahili'},
  {code: 'ln', label: 'Lingala'},
  {code: 'fr', label: 'Français'},
  {code: 'autres', label: 'Autres langues'},
];

const BLOCK_TYPE_CHOICES = [
  {value: 'verse', label: 'Couplet'},
  {value: 'refrain', label: 'Refrain'},
  {value: 'comment', label: 'Note'},
];

const AUDIO_VARIANT_CHOICES: Array<{value: AudioVariant; label: string}> = [
  {value: 'vocal', label: 'Chanté (vocal)'},
  {value: 'choir', label: 'Chorale'},
  {value: 'instrumental', label: 'Instrumental'},
  {value: 'accompaniment', label: 'Accompagnement'},
  {value: 'other', label: 'Autre'},
];

type OptionGroupId =
  | 'lyrics'
  | 'language'
  | 'identity'
  | 'category_list'
  | 'hymn_list'
  | 'contribute'
  | 'general';

interface TypeOption {
  id: ReportType;
  label: string;
  group: OptionGroupId;
  scopes: ReportScope[];
  hint: string;
  supportsModeToggle?: boolean;
  defaultMode: ReportMode;
}

const GROUP_TITLES: Record<OptionGroupId, string> = {
  lyrics: 'Paroles & Blocs',
  language: 'Langue & Versions',
  identity: 'Titre, N° & Classement',
  category_list: 'Catégories & Rubriques',
  hymn_list: 'Cantiques de cette rubrique',
  contribute: 'Proposer un ajout',
  general: 'Signaler un problème',
};

const TYPE_OPTIONS: TypeOption[] = [
  // Cantique : Paroles & Blocs
  {
    id: 'bloc_texte',
    label: 'Texte ou orthographe',
    group: 'lyrics',
    scopes: ['cantique'],
    hint: 'Sélectionnez le couplet, refrain ou note concerné pour signaler ou corriger le texte.',
    supportsModeToggle: true,
    defaultMode: 'correction',
  },
  {
    id: 'bloc_manquant',
    label: 'Blocs manquants',
    group: 'lyrics',
    scopes: ['cantique'],
    hint: 'Un ou plusieurs couplets, refrains ou notes manquent dans cette version.',
    supportsModeToggle: true,
    defaultMode: 'ajout',
  },
  {
    id: 'bloc_a_supprimer',
    label: 'Blocs en trop',
    group: 'lyrics',
    scopes: ['cantique'],
    hint: 'Sélectionnez un ou plusieurs blocs doublons ou parasites à retirer.',
    defaultMode: 'signaler',
  },
  {
    id: 'blocs_melanges',
    label: 'Blocs mélangés',
    group: 'lyrics',
    scopes: ['cantique'],
    hint: 'Deux ou plusieurs blocs ont été collés ensemble dans un même bloc (ex. couplet + refrain, couplet + couplet + refrain…).',
    defaultMode: 'correction',
  },
  {
    id: 'bloc_type_incorrect',
    label: 'Mauvais type de bloc',
    group: 'lyrics',
    scopes: ['cantique'],
    hint: 'Un refrain est affiché en couplet, ou une note est affichée comme refrain/couplet.',
    defaultMode: 'correction',
  },
  {
    id: 'ordre',
    label: 'Ordre des blocs',
    group: 'lyrics',
    scopes: ['cantique'],
    hint: 'Réordonnez les couplets, refrains et notes dans le bon ordre.',
    defaultMode: 'correction',
  },

  // Cantique : Langue & Versions
  {
    id: 'mauvaise_langue',
    label: 'Mauvaise langue identifiée',
    group: 'language',
    scopes: ['cantique'],
    hint: 'Le texte affiché ne correspond pas à l’étiquette de langue indiquée.',
    defaultMode: 'correction',
  },
  {
    id: 'version_mal_rattachee',
    label: 'Version liée au mauvais cantique',
    group: 'language',
    scopes: ['cantique'],
    hint: 'Cette version linguistique appartient en réalité à un autre cantique et doit être déplacée.',
    defaultMode: 'correction',
  },
  {
    id: 'fusion_cantique',
    label: 'Fusionner avec un autre cantique',
    group: 'language',
    scopes: ['cantique'],
    hint: 'Ce cantique est la version dans une autre langue d’un cantique déjà présent dans le recueil.',
    defaultMode: 'correction',
  },
  {
    id: 'nouvelle_version',
    label: 'Ajouter une traduction',
    group: 'language',
    scopes: ['cantique'],
    hint: 'Proposez la traduction complète de ce cantique dans une autre langue.',
    defaultMode: 'ajout',
  },

  // Cantique : Fiche, Titre & Classement
  {
    id: 'titre',
    label: 'Titre incorrect',
    group: 'identity',
    scopes: ['cantique'],
    hint: 'Le titre affiché est mal orthographié, incomplet ou reprend le premier vers par erreur.',
    supportsModeToggle: true,
    defaultMode: 'correction',
  },
  {
    id: 'numero',
    label: 'Numéro incorrect',
    group: 'identity',
    scopes: ['cantique'],
    hint: 'Le numéro ou la référence du cantique est erronée ou manquante.',
    supportsModeToggle: true,
    defaultMode: 'correction',
  },
  {
    id: 'categorie',
    label: 'Mauvaise catégorie',
    group: 'identity',
    scopes: ['cantique'],
    hint: 'Indiquez dans quelle catégorie ce cantique devrait figurer.',
    defaultMode: 'correction',
  },
  {
    id: 'cantiques_melanges',
    label: 'Deux cantiques mélangés',
    group: 'identity',
    scopes: ['cantique'],
    hint: 'Deux cantiques différents ont été regroupés dans cette même entrée.',
    defaultMode: 'signaler',
  },
  {
    id: 'cantique_doublon',
    label: 'Doublon / Inexistant',
    group: 'identity',
    scopes: ['cantique'],
    hint: 'Ce cantique est un doublon d’un autre ou ne devrait pas figurer dans le recueil.',
    defaultMode: 'signaler',
  },

  // Listes de catégories (Bibliothèque)
  {
    id: 'nom_incorrect',
    label: 'Nom de catégorie incorrect',
    group: 'category_list',
    scopes: ['liste-lessons', 'liste-dimanche', 'liste-priere', 'liste-autres', 'liste-cantiques'],
    hint: 'Proposez l’intitulé exact pour cette rubrique.',
    supportsModeToggle: true,
    defaultMode: 'correction',
  },
  {
    id: 'categorie_manquante',
    label: 'Catégorie manquante',
    group: 'category_list',
    scopes: ['liste-lessons', 'liste-dimanche', 'liste-priere', 'liste-autres', 'global'],
    hint: 'Signalez ou proposez une leçon ou rubrique absente du recueil.',
    defaultMode: 'ajout',
  },
  {
    id: 'categorie_en_trop',
    label: 'Catégorie en trop / doublon',
    group: 'category_list',
    scopes: ['liste-lessons', 'liste-dimanche', 'liste-priere', 'liste-autres'],
    hint: 'Désignez la rubrique en doublon ou qui n’existe pas.',
    defaultMode: 'signaler',
  },
  {
    id: 'categorie_ordre',
    label: 'Mauvais ordre ou domaine',
    group: 'category_list',
    scopes: ['liste-lessons', 'liste-dimanche', 'liste-priere', 'liste-autres'],
    hint: 'Réordonnez les rubriques ou signalez un classement dans le mauvais domaine.',
    defaultMode: 'correction',
  },

  // Liste des cantiques d'une catégorie
  {
    id: 'nouveau_cantique',
    label: 'Cantique manquant (Proposer)',
    group: 'hymn_list',
    scopes: ['liste-cantiques'],
    hint: 'Soumettez un cantique manquant dans cette catégorie.',
    defaultMode: 'ajout',
  },
  {
    id: 'cantique_en_trop',
    label: 'Cantique en trop / doublon',
    group: 'hymn_list',
    scopes: ['liste-cantiques'],
    hint: 'Un cantique apparaît en double, n’existe pas ou appartient à une autre catégorie.',
    defaultMode: 'signaler',
  },
  {
    id: 'cantique_ordre',
    label: 'Mauvais ordre / Numérotation',
    group: 'hymn_list',
    scopes: ['liste-cantiques'],
    hint: 'Signalez un numéro erroné ou un décalage dans l’ordre de la liste.',
    defaultMode: 'correction',
  },

  // Soumissions globales (Plus / Contribuer)
  {
    id: 'nouveau_cantique',
    label: 'Proposer un nouveau cantique',
    group: 'contribute',
    scopes: ['global'],
    hint: 'Soumettez un nouveau cantique complet avec sa catégorie, sa langue et ses paroles.',
    defaultMode: 'ajout',
  },
  {
    id: 'audio_melodie',
    label: 'Audio ou mélodie',
    group: 'contribute',
    scopes: ['global', 'cantique'],
    hint: 'Envoyez directement un fichier audio (MP3, M4A, AAC, OGG, WAV), proposez un lien HTTPS ou signalez une erreur de mélodie.',
    defaultMode: 'ajout',
  },
  {
    id: 'bug_technique',
    label: 'Bug technique / Hors ligne',
    group: 'general',
    scopes: ['global'],
    hint: 'Problème d’affichage, de recherche, de partage PNG ou de mode hors ligne.',
    defaultMode: 'signaler',
  },
  {
    id: 'autre',
    label: 'Autre problème / suggestion',
    group: 'general',
    scopes: [
      'cantique',
      'liste-lessons',
      'liste-cantiques',
      'liste-dimanche',
      'liste-priere',
      'liste-autres',
      'global',
    ],
    hint: 'Décrivez librement votre remarque ou suggestion.',
    defaultMode: 'signaler',
  },
];

function blockDisplayLabel(block: {type: string; number?: string | number | null}, index: number) {
  if (block.type === 'refrain') return 'Refrain';
  if (block.type === 'comment') return `Note${block.number ? ` ${block.number}` : ''}`;
  return `Couplet ${block.number || index + 1}`;
}

export function ReportPage() {
  const {params, goBack} = useRouter();
  const {catalog, effectiveTheme, searchItems, ensureSearchIndexLoaded, showToast} = useApp();
  const baseId = useId();

  const rawScope = params.get('scope') as ReportScope | null;
  const hymnId = params.get('hymn') || '';
  const categoryId = params.get('category') || '';
  const versionIdParam = params.get('version') || '';
  const preselectedTypeParam = params.get('type') as ReportType | null;

  const scope: ReportScope =
    rawScope && rawScope in SCOPE_LABELS
      ? rawScope
      : hymnId
        ? 'cantique'
        : 'global';

  const [corpus, setCorpus] = useState<CanonicalCorpus | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string>(versionIdParam);
  const [selectedType, setSelectedType] = useState<ReportType | null>(null);
  const [mode, setMode] = useState<ReportMode>('signaler');

  // Structured state
  const [selectedBlockIdx, setSelectedBlockIdx] = useState<string>('');
  const [selectedBlockIndices, setSelectedBlockIndices] = useState<number[]>([]);
  const [expectedBlockType, setExpectedBlockType] = useState<string>('');
  const [missingBlocks, setMissingBlocks] = useState<MissingBlockProposal[]>([
    {expectedBlockType: 'verse', insertPosition: 'end', proposedText: ''},
  ]);
  const [splitParts, setSplitParts] = useState<SplitBlockPart[]>([
    {blockType: 'verse', text: ''},
    {blockType: 'refrain', text: ''},
  ]);

  const [targetCategory, setTargetCategory] = useState<string>('');
  const [customCategoryName, setCustomCategoryName] = useState<string>('');
  const [targetDomain, setTargetDomain] = useState<string>(SCOPE_TO_DOMAIN[scope] || '');
  const [expectedLanguage, setExpectedLanguage] = useState<string>('');
  const [proposedTitle, setProposedTitle] = useState<string>('');
  const [proposedNumber, setProposedNumber] = useState<string>('');
  const [proposedText, setProposedText] = useState<string>('');
  const [duplicateReason, setDuplicateReason] = useState<string>('');

  // Target hymn picker (for merges, detach, duplicates, category hymn removal/order)
  const [targetHymnQuery, setTargetHymnQuery] = useState<string>('');
  const [targetHymnId, setTargetHymnId] = useState<string>('');
  const [targetHymnTitle, setTargetHymnTitle] = useState<string>('');

  // Reordering list (block IDs or category IDs)
  const [orderIds, setOrderIds] = useState<string[]>([]);

  // Direct audio submission state (audio_melodie)
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const [audioInputMode, setAudioInputMode] = useState<'file' | 'url' | 'issue'>('file');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioFileError, setAudioFileError] = useState<string | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [audioTrackTitle, setAudioTrackTitle] = useState('');
  const [audioVariant, setAudioVariant] = useState<AudioVariant>('vocal');
  const [audioDurationSec, setAudioDurationSec] = useState<number | undefined>(undefined);
  const [audioAttribution, setAudioAttribution] = useState('');
  const [audioRightsConfirmed, setAudioRightsConfirmed] = useState(false);
  const [audioSelectedHymn, setAudioSelectedHymn] = useState<SearchIndexItem | null>(null);

  // Common metadata
  const [message, setMessage] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileStatus, setTurnstileStatus] = useState<TurnstileStatus>('loading');
  const [turnstileResetCount, setTurnstileResetCount] = useState(0);

  useEffect(() => {
    return () => {
      if (audioPreviewUrl) {
        URL.revokeObjectURL(audioPreviewUrl);
      }
    };
  }, [audioPreviewUrl]);

  // Load corpus when categoryId is present
  useEffect(() => {
    if (!categoryId || (scope !== 'cantique' && scope !== 'liste-cantiques')) {
      setCorpus(null);
      return;
    }
    loadCorpusByCategory(categoryId)
      .then((data) => setCorpus(data))
      .catch(() => setCorpus(null));
  }, [scope, categoryId]);

  const hymn: Hymn | null = useMemo(() => {
    if (scope !== 'cantique' || !corpus || !hymnId) return null;
    return corpus.hymns.find((h) => h.id === hymnId) || null;
  }, [scope, corpus, hymnId]);

  useEffect(() => {
    if (!hymn) return;
    if (versionIdParam && hymn.versions.some((v) => v.id === versionIdParam)) {
      setSelectedVersionId(versionIdParam);
    } else if (hymn.versions[0]) {
      setSelectedVersionId(hymn.versions[0].id);
    }
  }, [hymn, versionIdParam]);

  const activeVersion = useMemo(() => {
    if (!hymn) return null;
    return hymn.versions.find((v) => v.id === selectedVersionId) || hymn.versions[0] || null;
  }, [hymn, selectedVersionId]);

  const blocks = useMemo(() => activeVersion?.content || [], [activeVersion]);
  const activeCategoryMeta = useMemo(
    () => catalog?.categories.find((c) => c.id === categoryId) || null,
    [catalog, categoryId],
  );

  const visibleOptions = useMemo(
    () => TYPE_OPTIONS.filter((t) => t.scopes.includes(scope)),
    [scope],
  );

  const groupedOptions = useMemo(() => {
    const groups: Array<{id: OptionGroupId; title: string; options: TypeOption[]}> = [];
    for (const opt of visibleOptions) {
      let existing = groups.find((g) => g.id === opt.group);
      if (!existing) {
        existing = {id: opt.group, title: GROUP_TITLES[opt.group], options: []};
        groups.push(existing);
      }
      existing.options.push(opt);
    }
    return groups;
  }, [visibleOptions]);

  // Apply URL pre-selected type when landing from ContributePage
  useEffect(() => {
    if (!preselectedTypeParam) return;
    const match = visibleOptions.find((o) => o.id === preselectedTypeParam);
    if (match) {
      setSelectedType(match.id);
      setMode(match.defaultMode);
    }
  }, [preselectedTypeParam, visibleOptions]);

  const selectedTypeObj = visibleOptions.find((t) => t.id === selectedType) || null;

  const currentLangCode = canonicalLanguageCode(activeVersion?.language?.code);
  const currentLangLabel = canonicalLanguageLabel(
    activeVersion?.language?.code,
    activeVersion?.language?.label,
  );

  const domainCategories = useMemo(() => {
    const dom = SCOPE_TO_DOMAIN[scope];
    if (!dom || !catalog) return [];
    return catalog.categories
      .filter((c) => c.domain === dom && c.status === 'active')
      .sort((a, b) => a.order - b.order);
  }, [catalog, scope]);

  // Preload search index if needed for global hymn search picker
  const needsAudioHymnSearch = selectedType === 'audio_melodie' && scope === 'global';
  const needsGlobalHymnSearch =
    selectedType === 'fusion_cantique' ||
    selectedType === 'version_mal_rattachee' ||
    (selectedType === 'cantique_doublon' && duplicateReason === 'duplicate') ||
    needsAudioHymnSearch;

  useEffect(() => {
    if (needsGlobalHymnSearch && searchItems.length === 0) {
      ensureSearchIndexLoaded().catch(() => undefined);
    }
  }, [needsGlobalHymnSearch, searchItems.length, ensureSearchIndexLoaded]);

  const searchedHymns: SearchIndexItem[] = useMemo(() => {
    if (!needsGlobalHymnSearch || !targetHymnQuery.trim()) return [];
    return filterSearchItems(searchItems, {query: targetHymnQuery, mode: 'all'})
      .filter((item) => item.id !== hymn?.id)
      .slice(0, 8);
  }, [needsGlobalHymnSearch, searchItems, targetHymnQuery, hymn?.id]);

  const clearSelectedAudioFile = () => {
    if (audioPreviewUrl) {
      URL.revokeObjectURL(audioPreviewUrl);
    }
    setAudioPreviewUrl(null);
    setAudioFile(null);
    setAudioFileError(null);
    setAudioDurationSec(undefined);
    if (audioFileInputRef.current) {
      audioFileInputRef.current.value = '';
    }
  };

  const handleAudioFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (audioPreviewUrl) {
      URL.revokeObjectURL(audioPreviewUrl);
      setAudioPreviewUrl(null);
    }
    setAudioDurationSec(undefined);

    if (!file) {
      setAudioFile(null);
      setAudioFileError(null);
      return;
    }

    const validation = validatePublicAudioFile(file);
    if (!validation.ok) {
      setAudioFile(null);
      setAudioFileError(validation.error);
      if (audioFileInputRef.current) {
        audioFileInputRef.current.value = '';
      }
      return;
    }

    setAudioFileError(null);
    setAudioFile(file);
    const previewUrl = URL.createObjectURL(file);
    setAudioPreviewUrl(previewUrl);

    if (!audioTrackTitle.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      if (cleanName) setAudioTrackTitle(cleanName);
    }

    const probe = document.createElement('audio');
    probe.preload = 'metadata';
    probe.src = previewUrl;
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        setAudioDurationSec(Math.round(probe.duration));
      }
    };
  };

  // Initialize dynamic lists/prefills when type changes
  const resetSubFields = (nextType: ReportType) => {
    const opt = visibleOptions.find((o) => o.id === nextType);
    setSelectedType(nextType);
    setMode(opt?.defaultMode || 'signaler');
    setSelectedBlockIdx('');
    setSelectedBlockIndices([]);
    setExpectedBlockType('');
    setMissingBlocks([{expectedBlockType: 'verse', insertPosition: 'end', proposedText: ''}]);
    setSplitParts([
      {blockType: 'verse', text: ''},
      {blockType: 'refrain', text: ''},
    ]);
    setTargetCategory(nextType === 'nouveau_cantique' && categoryId ? categoryId : '');
    setCustomCategoryName('');
    setTargetDomain(nextType === 'categorie_manquante' ? SCOPE_TO_DOMAIN[scope] || '' : '');
    setExpectedLanguage(
      nextType === 'fusion_cantique' && currentLangCode !== 'unknown' ? currentLangCode : '',
    );
    setProposedTitle('');
    setProposedNumber('');
    setProposedText('');
    setDuplicateReason(
      nextType === 'cantique_doublon' ||
        nextType === 'cantique_en_trop' ||
        nextType === 'categorie_en_trop'
        ? 'duplicate'
        : '',
    );
    setTargetHymnQuery('');
    setTargetHymnId('');
    setTargetHymnTitle('');
    setAudioInputMode('file');
    clearSelectedAudioFile();
    setAudioTrackTitle('');
    setAudioVariant('vocal');
    setAudioAttribution('');
    setAudioRightsConfirmed(false);
    setAudioSelectedHymn(null);
    setMessage('');

    if (nextType === 'titre' && opt?.defaultMode === 'correction') {
      setProposedText((activeVersion?.title || hymn?.title || '').trim());
    }
    if (nextType === 'numero' && opt?.defaultMode === 'correction') {
      setProposedNumber(
        activeVersion?.source?.number != null ? String(activeVersion.source.number).trim() : '',
      );
    }
    if (nextType === 'nom_incorrect' && scope === 'liste-cantiques' && activeCategoryMeta) {
      setTargetCategory(activeCategoryMeta.id);
      setProposedText(activeCategoryMeta.title);
    }
  };

  // Update orderIds when selecting block ordering or category ordering
  useEffect(() => {
    if (selectedType === 'ordre') {
      setOrderIds(blocks.map((b, i) => b.id || String(i)));
    } else if (selectedType === 'categorie_ordre') {
      setOrderIds(domainCategories.map((c) => c.id));
    }
  }, [selectedType, blocks, domainCategories]);

  // Pre-fill proposedText for bloc_texte when choosing a block in correction mode
  useEffect(() => {
    if (selectedType !== 'bloc_texte' || mode !== 'correction') return;
    if (selectedBlockIdx === '') return;
    const blk = blocks[Number(selectedBlockIdx)];
    if (blk) {
      setProposedText(blk.lines.join('\n'));
    }
  }, [selectedType, mode, selectedBlockIdx, blocks]);

  // Pre-fill proposedText for nom_incorrect when choosing a category in correction mode
  useEffect(() => {
    if (selectedType !== 'nom_incorrect' || mode !== 'correction' || !targetCategory) return;
    const cat = catalog?.categories.find((c) => c.id === targetCategory);
    if (cat) {
      setProposedText(cat.title);
    }
  }, [selectedType, mode, targetCategory, catalog]);

  const currentSelectedBlock =
    selectedBlockIdx !== '' ? blocks[Number(selectedBlockIdx)] || null : null;

  const moveOrder = (pos: number, dir: -1 | 1) => {
    const target = pos + dir;
    if (target < 0 || target >= orderIds.length) return;
    const copy = [...orderIds];
    [copy[pos], copy[target]] = [copy[target], copy[pos]];
    setOrderIds(copy);
  };

  const requiresBlockSelect =
    selectedType === 'bloc_texte' ||
    selectedType === 'blocs_melanges' ||
    selectedType === 'bloc_type_incorrect';

  const canSubmit = useMemo(() => {
    if (!selectedType || submitting) return false;
    if (requiresBlockSelect && selectedBlockIdx === '') return false;

    switch (selectedType) {
      case 'bloc_texte':
        return mode === 'correction'
          ? proposedText.trim().length >= 3
          : message.trim().length >= 5;
      case 'bloc_manquant':
        return (
          missingBlocks.length > 0 &&
          missingBlocks.every((b) => Boolean(b.expectedBlockType && b.insertPosition)) &&
          (mode === 'signaler'
            ? message.trim().length >= 5
            : missingBlocks.every((b) => (b.proposedText || '').trim().length >= 3))
        );
      case 'bloc_a_supprimer':
        return selectedBlockIndices.length > 0;
      case 'blocs_melanges': {
        if (selectedBlockIdx === '' || splitParts.length < 2) return false;
        if (!splitParts.every((p) => Boolean(p.blockType))) return false;
        const anyTextFilled = splitParts.some((p) => (p.text || '').trim().length > 0);
        return !anyTextFilled || splitParts.every((p) => (p.text || '').trim().length >= 2);
      }
      case 'bloc_type_incorrect':
        return Boolean(
          selectedBlockIdx !== '' &&
            expectedBlockType &&
            expectedBlockType !== currentSelectedBlock?.type,
        );
      case 'ordre':
        return orderIds.length >= 2;
      case 'mauvaise_langue':
        return Boolean(expectedLanguage && expectedLanguage !== currentLangCode);
      case 'version_mal_rattachee':
        return (
          duplicateReason === 'standalone' ||
          targetHymnId !== '' ||
          message.trim().length >= 5
        );
      case 'fusion_cantique':
        return Boolean(expectedLanguage && (targetHymnId !== '' || message.trim().length >= 5));
      case 'nouvelle_version':
        return Boolean(expectedLanguage && proposedText.trim().length >= 10);
      case 'titre':
        return mode === 'correction'
          ? proposedText.trim().length >= 2
          : message.trim().length >= 5;
      case 'numero':
        return mode === 'correction'
          ? proposedNumber.trim().length >= 1
          : message.trim().length >= 5;
      case 'categorie':
        return Boolean(
          targetCategory &&
            (targetCategory !== '__other__' || customCategoryName.trim().length >= 3),
        );
      case 'cantiques_melanges':
        return selectedBlockIdx !== '' || message.trim().length >= 5;
      case 'cantique_doublon':
        return duplicateReason === 'duplicate'
          ? targetHymnId !== '' || message.trim().length >= 5
          : message.trim().length >= 5;
      case 'nom_incorrect':
        return (
          (scope === 'liste-cantiques' || targetCategory !== '') &&
          (mode === 'correction' ? proposedText.trim().length >= 2 : message.trim().length >= 5)
        );
      case 'categorie_manquante':
        return Boolean(targetDomain && proposedText.trim().length >= 2);
      case 'categorie_en_trop':
        return Boolean(targetCategory && (duplicateReason !== '' || message.trim().length >= 3));
      case 'categorie_ordre':
        return orderIds.length >= 2 || Boolean(targetCategory && targetDomain);
      case 'cantique_en_trop':
        return (
          (targetHymnId !== '' || message.trim().length >= 5) &&
          (duplicateReason !== 'wrong_category' || targetCategory !== '')
        );
      case 'cantique_ordre':
        return (
          (targetHymnId !== '' && (proposedNumber.trim().length >= 1 || message.trim().length >= 5)) ||
          message.trim().length >= 5
        );
      case 'nouveau_cantique':
        return Boolean(
          targetCategory &&
            (targetCategory !== '__other__' || customCategoryName.trim().length >= 2) &&
            expectedLanguage &&
            proposedTitle.trim().length >= 2 &&
            proposedText.trim().length >= 10,
        );
      case 'audio_melodie':
        if (audioInputMode === 'file') {
          return Boolean(audioFile && !audioFileError && audioRightsConfirmed);
        }
        if (audioInputMode === 'url') {
          return isSafeHttpsUrl(proposedText);
        }
        return message.trim().length >= 5;
      case 'bug_technique':
      case 'autre':
      default:
        return message.trim().length >= 5;
    }
  }, [
    selectedType,
    submitting,
    requiresBlockSelect,
    selectedBlockIdx,
    selectedBlockIndices.length,
    missingBlocks,
    mode,
    proposedText,
    message,
    splitParts,
    expectedBlockType,
    currentSelectedBlock?.type,
    orderIds.length,
    expectedLanguage,
    currentLangCode,
    duplicateReason,
    targetHymnId,
    proposedNumber,
    targetCategory,
    customCategoryName,
    scope,
    targetDomain,
    proposedTitle,
    audioInputMode,
    audioFile,
    audioFileError,
    audioRightsConfirmed,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedType || !canSubmit) return;

    const effectiveMode: ReportMode =
      selectedType === 'audio_melodie'
        ? audioInputMode === 'issue'
          ? 'signaler'
          : 'ajout'
        : selectedTypeObj?.supportsModeToggle
          ? mode
          : selectedTypeObj?.defaultMode || mode;

    const resolvedTargetCategory =
      targetCategory === '__other__' ? customCategoryName.trim() : targetCategory || undefined;

    const sortedRemovalIndices = [...selectedBlockIndices].sort((a, b) => a - b);
    const removalTargets: TargetBlockRef[] | undefined =
      selectedType === 'bloc_a_supprimer' && sortedRemovalIndices.length > 0
        ? sortedRemovalIndices
            .map((idx): TargetBlockRef | null => {
              const blk = blocks[idx];
              if (!blk) return null;
              return {
                index: idx,
                blockId: blk.id,
                blockType: blk.type,
                currentText: blk.lines.join('\n'),
              };
            })
            .filter((item): item is TargetBlockRef => item !== null)
        : undefined;

    const firstRemovalTarget = removalTargets?.[0];
    const combinedRemovalText =
      removalTargets && removalTargets.length > 1
        ? removalTargets
            .map((t) => {
              const blk = blocks[t.index];
              const label = blk ? blockDisplayLabel(blk, t.index) : `Bloc ${t.index + 1}`;
              return `[${label}]\n${t.currentText || ''}`;
            })
            .join('\n\n---\n\n')
        : firstRemovalTarget?.currentText;

    const cleanedMissingBlocks: MissingBlockProposal[] | undefined =
      selectedType === 'bloc_manquant'
        ? missingBlocks.map((item) => ({
            expectedBlockType: item.expectedBlockType,
            insertPosition: item.insertPosition,
            ...(effectiveMode !== 'signaler' && item.proposedText?.trim()
              ? {proposedText: item.proposedText.trim()}
              : {}),
          }))
        : undefined;

    const firstMissingBlock = cleanedMissingBlocks?.[0];
    const combinedMissingText =
      cleanedMissingBlocks && effectiveMode !== 'signaler'
        ? cleanedMissingBlocks.length === 1
          ? firstMissingBlock?.proposedText
          : cleanedMissingBlocks
              .map((item, i) => {
                const roleLabel =
                  BLOCK_TYPE_CHOICES.find((c) => c.value === item.expectedBlockType)?.label ||
                  item.expectedBlockType;
                return `[Bloc manquant #${i + 1} · ${roleLabel}]\n${item.proposedText || ''}`;
              })
              .join('\n\n---\n\n')
        : undefined;

    const cleanedSplitParts: SplitBlockPart[] | undefined =
      selectedType === 'blocs_melanges'
        ? splitParts.map((part) => ({
            blockType: part.blockType,
            ...(part.text?.trim() ? {text: part.text.trim()} : {}),
          }))
        : undefined;

    const combinedSplitText =
      cleanedSplitParts && cleanedSplitParts.every((p) => Boolean(p.text))
        ? cleanedSplitParts.map((p) => p.text || '').join('\n---\n')
        : undefined;

    const isDirectAudioFile = selectedType === 'audio_melodie' && audioInputMode === 'file' && audioFile;
    const isAudioUrl = selectedType === 'audio_melodie' && audioInputMode === 'url';

    const audioMeta: AudioSubmissionMeta | undefined =
      selectedType === 'audio_melodie' && audioInputMode !== 'issue'
        ? {
            variant: audioVariant,
            ...(audioTrackTitle.trim() ? {title: audioTrackTitle.trim()} : {}),
            ...(audioAttribution.trim() ? {attribution: audioAttribution.trim()} : {}),
            ...(audioDurationSec ? {durationSec: audioDurationSec} : {}),
            ...(isDirectAudioFile ? {rightsConfirmed: audioRightsConfirmed} : {}),
          }
        : undefined;

    const resolvedCantiqueId = hymn?.id || audioSelectedHymn?.id || hymnId || undefined;
    const resolvedCantiqueTitle =
      activeVersion?.title || hymn?.title || audioSelectedHymn?.title || undefined;
    const resolvedCantiqueNumber =
      activeVersion?.source?.number != null
        ? String(activeVersion.source.number).trim()
        : audioSelectedHymn?.number || undefined;
    const resolvedCategoryId = categoryId || audioSelectedHymn?.primaryCategory || undefined;
    const resolvedDomainId =
      SCOPE_TO_DOMAIN[scope] || activeCategoryMeta?.domain || audioSelectedHymn?.domain || undefined;

    setSubmitting(true);
    try {
      const res = await submitReport(
        {
          scope,
          mode: effectiveMode,
          type: selectedType,
          cantiqueId: resolvedCantiqueId,
          cantiqueTitle: resolvedCantiqueTitle,
          cantiqueNumber: resolvedCantiqueNumber,
          categoryId: resolvedCategoryId,
          categoryLabel: activeCategoryMeta?.title,
          domainId: resolvedDomainId,
          scopeContext: scope === 'liste-cantiques' && categoryId ? categoryId : undefined,
          languageCode: activeVersion?.language?.code,
          versionId: activeVersion?.id,
          targetIndex:
            selectedType === 'bloc_a_supprimer'
              ? firstRemovalTarget?.index
              : selectedBlockIdx !== ''
                ? Number(selectedBlockIdx)
                : undefined,
          blockId:
            selectedType === 'bloc_a_supprimer'
              ? firstRemovalTarget?.blockId
              : currentSelectedBlock?.id,
          blockType:
            selectedType === 'bloc_a_supprimer'
              ? firstRemovalTarget?.blockType
              : currentSelectedBlock?.type,
          currentText:
            selectedType === 'bloc_a_supprimer'
              ? combinedRemovalText
              : currentSelectedBlock
                ? currentSelectedBlock.lines.join('\n')
                : undefined,
          targetBlocks: removalTargets,
          proposedText:
            selectedType === 'bloc_manquant'
              ? combinedMissingText
              : selectedType === 'blocs_melanges'
                ? combinedSplitText
                : selectedType === 'audio_melodie'
                  ? isAudioUrl
                    ? proposedText.trim() || undefined
                    : undefined
                  : proposedText.trim() || undefined,
          proposedTitle: proposedTitle.trim() || undefined,
          proposedNumber: proposedNumber.trim() || undefined,
          expectedLanguage: expectedLanguage || undefined,
          expectedBlockType:
            selectedType === 'bloc_manquant'
              ? firstMissingBlock?.expectedBlockType
              : expectedBlockType || undefined,
          insertPosition:
            selectedType === 'bloc_manquant' ? firstMissingBlock?.insertPosition : undefined,
          missingBlocks: cleanedMissingBlocks,
          splitConfig:
            selectedType === 'blocs_melanges' && cleanedSplitParts
              ? {
                  firstType: cleanedSplitParts[0]?.blockType || 'verse',
                  secondType: cleanedSplitParts[1]?.blockType || 'refrain',
                  parts: cleanedSplitParts,
                }
              : undefined,
          audioMeta,
          targetCategory: resolvedTargetCategory,
          targetDomain: targetDomain || undefined,
          targetHymnId: targetHymnId || audioSelectedHymn?.id || undefined,
          targetHymnTitle: targetHymnTitle || audioSelectedHymn?.title || undefined,
          duplicateReason: duplicateReason || undefined,
          newOrder:
            selectedType === 'ordre' || selectedType === 'categorie_ordre'
              ? JSON.stringify(orderIds)
              : undefined,
          message: message.trim() || undefined,
          reporterName: reporterName.trim() || undefined,
          reporterContact: reporterContact.trim() || undefined,
          appVersion: APP_VERSION,
          platform: 'pwa',
          'cf-turnstile-response': turnstileToken,
        },
        isDirectAudioFile ? audioFile : null,
      );

      if (res.ok) {
        clearSelectedAudioFile();
        setSubmitted(true);
        showToast('Contribution transmise. Merci !', 'success');
      } else {
        showToast(res.error || 'Envoi impossible pour le moment.', 'error');
      }
    } catch {
      showToast('Erreur réseau lors de l’envoi.', 'error');
    } finally {
      setSubmitting(false);
      setTurnstileToken(null);
      setTurnstileResetCount((c) => c + 1);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center space-y-5">
        <CheckCircle2 className="mx-auto h-12 w-12 text-[#1F6F50] dark:text-[#59C99B]" />
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          Merci pour votre contribution
        </h1>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          Votre signalement ou proposition a bien été transmis à l’équipe de modération.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setSelectedType(null);
            }}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 text-sm font-semibold text-[var(--text-primary)]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Autre signalement</span>
          </button>
          <button
            type="button"
            onClick={() => goBack('/')}
            className="inline-flex min-h-[46px] items-center rounded-xl bg-[var(--accent-primary)] px-6 text-sm font-semibold text-[var(--text-inverse)]"
          >
            Retourner au recueil
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => goBack('/')}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
          aria-label="Retour"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Signaler ou proposer
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {hymn
              ? `${activeVersion?.title || hymn.title}${
                  activeVersion?.source?.number != null ? ` (N° ${activeVersion.source.number})` : ''
                } · ${currentLangLabel}`
              : activeCategoryMeta
                ? `${activeCategoryMeta.title} · ${SCOPE_LABELS[scope]}`
                : SCOPE_LABELS[scope]}
          </p>
        </div>
      </div>

      {/* Optional version switcher when a multilingual hymn has multiple versions */}
      {hymn && hymn.versions.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-3">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            Version concernée :
          </span>
          <div className="flex flex-wrap gap-1.5">
            {hymn.versions.map((ver) => {
              const active = ver.id === activeVersion?.id;
              return (
                <button
                  key={ver.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedVersionId(ver.id);
                    setSelectedBlockIdx('');
                    setSelectedBlockIndices([]);
                    setMissingBlocks((prev) =>
                      prev.map((item, idx) => ({
                        ...item,
                        insertPosition:
                          item.insertPosition === 'start' ||
                          item.insertPosition === 'end' ||
                          item.insertPosition.startsWith('after:new:')
                            ? item.insertPosition
                            : idx === 0
                              ? 'end'
                              : `after:new:${idx - 1}`,
                      })),
                    );
                  }}
                  className={`min-h-[36px] rounded-lg border px-3 text-xs font-semibold transition ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-inverse)]'
                      : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)]'
                  }`}
                >
                  {canonicalLanguageLabel(ver.language?.code, ver.language?.label)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Grouped Type Selection */}
        <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 space-y-5 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
            1. Que souhaitez-vous signaler ou proposer ?
          </p>

          <div className="space-y-4">
            {groupedOptions.map((grp) => (
              <div key={grp.id} className="space-y-2">
                {groupedOptions.length > 1 && (
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">{grp.title}</p>
                )}
                <div className="grid grid-cols-1 gap-2 min-[320px]:grid-cols-2 sm:grid-cols-3">
                  {grp.options.map((opt) => {
                    const active = selectedType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => resetSubFields(opt.id)}
                        className={`min-h-[46px] rounded-xl border px-3 py-2 text-left text-xs font-semibold leading-snug transition ${
                          active
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                            : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Step 2: Structured Details */}
        {selectedType && selectedTypeObj && (
          <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 space-y-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                2. Précisions : {selectedTypeObj.label}
              </p>

              {selectedTypeObj.supportsModeToggle && (
                <div className="flex flex-wrap rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    aria-pressed={mode === 'signaler'}
                    onClick={() => setMode('signaler')}
                    className={`min-h-[40px] rounded-lg px-3 py-1 transition ${
                      mode === 'signaler'
                        ? 'bg-[var(--bg-elevated)] text-[var(--accent-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Signaler
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode !== 'signaler'}
                    onClick={() =>
                      setMode(selectedType === 'bloc_manquant' ? 'ajout' : 'correction')
                    }
                    className={`min-h-[40px] rounded-lg px-3 py-1 transition ${
                      mode !== 'signaler'
                        ? 'bg-[var(--bg-elevated)] text-[var(--accent-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {selectedType === 'bloc_manquant'
                      ? missingBlocks.length > 1
                        ? 'Proposer les textes'
                        : 'Proposer le texte'
                      : 'Proposer la correction'}
                  </button>
                </div>
              )}
            </div>

            <p className="rounded-xl bg-[var(--bg-page-alt)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {selectedTypeObj.hint}
            </p>

            {/* Block Selector (bloc_texte, bloc_a_supprimer, blocs_melanges, bloc_type_incorrect, cantiques_melanges) */}
            {(requiresBlockSelect || selectedType === 'cantiques_melanges') && (
              <div>
                <label
                  htmlFor={`${baseId}-block-select`}
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {selectedType === 'cantiques_melanges'
                    ? 'Bloc où commence le second cantique (optionnel)'
                    : 'Bloc concerné *'}
                </label>
                <select
                  id={`${baseId}-block-select`}
                  value={selectedBlockIdx}
                  onChange={(e) => setSelectedBlockIdx(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="">Choisir un bloc</option>
                  {blocks.map((block, idx) => (
                    <option key={block.id || idx} value={idx}>
                      {blockDisplayLabel(block, idx)} : {block.lines[0]?.slice(0, 46) || ''}
                    </option>
                  ))}
                </select>
                {currentSelectedBlock && (
                  <p className="mt-2 whitespace-pre-line rounded-xl bg-[var(--bg-page-alt)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {currentSelectedBlock.lines.join('\n')}
                  </p>
                )}
              </div>
            )}

            {/* Split Configuration (blocs_melanges : 2 or more parts) */}
            {selectedType === 'blocs_melanges' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    Blocs à séparer ({splitParts.length} parties) *
                  </p>
                  {currentSelectedBlock && (
                    <button
                      type="button"
                      onClick={() =>
                        setSplitParts((prev) =>
                          prev.map((part, idx) =>
                            idx === 0
                              ? {...part, text: currentSelectedBlock.lines.join('\n')}
                              : part,
                          ),
                        )
                      }
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                    >
                      Copier le bloc dans la 1re partie pour découper
                    </button>
                  )}
                </div>

                {splitParts.map((part, partIdx) => (
                  <div
                    key={partIdx}
                    className="space-y-2.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--accent-primary)]">
                        Partie #{partIdx + 1}
                      </span>
                      {splitParts.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSplitParts((prev) => prev.filter((_, idx) => idx !== partIdx))
                          }
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Retirer</span>
                        </button>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`${baseId}-split-type-${partIdx}`}
                        className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        Type de cette partie *
                      </label>
                      <select
                        id={`${baseId}-split-type-${partIdx}`}
                        value={part.blockType}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSplitParts((prev) =>
                            prev.map((entry, idx) =>
                              idx === partIdx ? {...entry, blockType: val} : entry,
                            ),
                          );
                        }}
                        className="min-h-[42px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                      >
                        {BLOCK_TYPE_CHOICES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`${baseId}-split-text-${partIdx}`}
                        className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        Texte de la partie #{partIdx + 1} (optionnel : si rempli, remplir toutes les
                        parties)
                      </label>
                      <textarea
                        id={`${baseId}-split-text-${partIdx}`}
                        rows={3}
                        value={part.text || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSplitParts((prev) =>
                            prev.map((entry, idx) =>
                              idx === partIdx ? {...entry, text: val} : entry,
                            ),
                          );
                        }}
                        placeholder={`Texte exact de la partie #${partIdx + 1}…`}
                        className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] p-3 text-sm leading-relaxed text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setSplitParts((prev) => [...prev, {blockType: 'verse', text: ''}])
                  }
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 text-xs font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Ajouter une autre partie</span>
                </button>
              </div>
            )}

            {/* Expected Block Type (bloc_type_incorrect) */}
            {selectedType === 'bloc_type_incorrect' && (
              <div>
                <label
                  htmlFor={`${baseId}-expected-block-type`}
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Type attendu pour ce bloc *
                </label>
                <select
                  id={`${baseId}-expected-block-type`}
                  value={expectedBlockType}
                  onChange={(e) => setExpectedBlockType(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="">Choisir le bon type</option>
                  {BLOCK_TYPE_CHOICES.filter((c) => c.value !== currentSelectedBlock?.type).map(
                    (c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ),
                  )}
                </select>
              </div>
            )}

            {/* Multi-block Selector (bloc_a_supprimer : Blocs en trop) */}
            {selectedType === 'bloc_a_supprimer' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    Blocs à supprimer * ({selectedBlockIndices.length}{' '}
                    {selectedBlockIndices.length > 1 ? 'sélectionnés' : 'sélectionné'})
                  </p>
                  {selectedBlockIndices.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedBlockIndices([])}
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                    >
                      Tout désélectionner
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {blocks.map((block, idx) => {
                    const checked = selectedBlockIndices.includes(idx);
                    return (
                      <label
                        key={block.id || idx}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                          checked
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]/50'
                            : 'border-[var(--border-soft)] bg-[var(--bg-page)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedBlockIndices((prev) =>
                              prev.includes(idx)
                                ? prev.filter((item) => item !== idx)
                                : [...prev, idx].sort((a, b) => a - b),
                            )
                          }
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-xs font-bold text-[var(--accent-primary)]">
                            {blockDisplayLabel(block, idx)}
                          </p>
                          <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                            {block.lines.join('\n')}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Missing Blocks (bloc_manquant : Blocs manquants) */}
            {selectedType === 'bloc_manquant' && (
              <div className="space-y-3">
                {missingBlocks.map((item, itemIdx) => (
                  <div
                    key={itemIdx}
                    className="space-y-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] p-3.5"
                  >
                    {missingBlocks.length > 1 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--accent-primary)]">
                          Bloc manquant #{itemIdx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMissingBlocks((prev) => {
                              const next = prev.filter((_, idx) => idx !== itemIdx);
                              return next.map((entry, idx) => {
                                if (entry.insertPosition.startsWith('after:new:')) {
                                  const refIdx = Number(
                                    entry.insertPosition.slice('after:new:'.length),
                                  );
                                  if (!Number.isFinite(refIdx) || refIdx >= idx) {
                                    return {
                                      ...entry,
                                      insertPosition: idx === 0 ? 'end' : `after:new:${idx - 1}`,
                                    };
                                  }
                                }
                                return entry;
                              });
                            })
                          }
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                          aria-label={`Supprimer le bloc manquant #${itemIdx + 1}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Retirer</span>
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`${baseId}-missing-type-${itemIdx}`}
                          className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          Type de bloc manquant *
                        </label>
                        <select
                          id={`${baseId}-missing-type-${itemIdx}`}
                          value={item.expectedBlockType}
                          onChange={(e) => {
                            const val = e.target.value;
                            setMissingBlocks((prev) =>
                              prev.map((entry, idx) =>
                                idx === itemIdx ? {...entry, expectedBlockType: val} : entry,
                              ),
                            );
                          }}
                          className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                        >
                          {BLOCK_TYPE_CHOICES.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`${baseId}-missing-pos-${itemIdx}`}
                          className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          Emplacement dans le cantique *
                        </label>
                        <select
                          id={`${baseId}-missing-pos-${itemIdx}`}
                          value={item.insertPosition}
                          onChange={(e) => {
                            const val = e.target.value;
                            setMissingBlocks((prev) =>
                              prev.map((entry, idx) =>
                                idx === itemIdx ? {...entry, insertPosition: val} : entry,
                              ),
                            );
                          }}
                          className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                        >
                          <option value="start">Au tout début</option>
                          {blocks.map((b, idx) => (
                            <option key={b.id || idx} value={`after:${b.id || idx}`}>
                              Après {blockDisplayLabel(b, idx)}
                            </option>
                          ))}
                          {itemIdx > 0 &&
                            Array.from({length: itemIdx}, (_, prevIdx) => (
                              <option key={`new-${prevIdx}`} value={`after:new:${prevIdx}`}>
                                Juste après le bloc manquant #{prevIdx + 1}
                              </option>
                            ))}
                          <option value="end">À la fin</option>
                        </select>
                      </div>
                    </div>

                    {mode !== 'signaler' && (
                      <div>
                        <label
                          htmlFor={`${baseId}-missing-text-${itemIdx}`}
                          className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          {missingBlocks.length > 1
                            ? `Texte du bloc manquant #${itemIdx + 1} *`
                            : 'Texte proposé *'}
                        </label>
                        <textarea
                          id={`${baseId}-missing-text-${itemIdx}`}
                          rows={4}
                          value={item.proposedText || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setMissingBlocks((prev) =>
                              prev.map((entry, idx) =>
                                idx === itemIdx ? {...entry, proposedText: val} : entry,
                              ),
                            );
                          }}
                          placeholder="Saisissez les paroles de ce bloc…"
                          className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] p-3 text-sm leading-relaxed text-[var(--text-primary)]"
                        />
                      </div>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setMissingBlocks((prev) => [
                      ...prev,
                      {
                        expectedBlockType: prev[prev.length - 1]?.expectedBlockType || 'verse',
                        insertPosition: `after:new:${prev.length - 1}`,
                        proposedText: '',
                      },
                    ])
                  }
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 text-xs font-semibold text-[var(--accent-primary)] transition hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]/30"
                >
                  <Plus className="h-4 w-4" />
                  <span>Ajouter un autre bloc manquant</span>
                </button>
              </div>
            )}

            {/* Block Ordering (ordre) : includes verses, refrains, AND notes */}
            {selectedType === 'ordre' && orderIds.length > 0 && (
              <div className="space-y-2">
                {orderIds.map((id, pos) => {
                  const origIdx = blocks.findIndex((b, idx) => (b.id || String(idx)) === id);
                  const blk = origIdx >= 0 ? blocks[origIdx] : null;
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[var(--accent-primary)]">
                          {pos + 1}. {blk ? blockDisplayLabel(blk, origIdx) : 'Bloc'}
                        </p>
                        <p className="truncate text-xs text-[var(--text-secondary)]">
                          {blk?.lines?.[0] || ''}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={pos === 0}
                          onClick={() => moveOrder(pos, -1)}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border-soft)] disabled:opacity-35"
                          aria-label="Monter"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={pos === orderIds.length - 1}
                          onClick={() => moveOrder(pos, 1)}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border-soft)] disabled:opacity-35"
                          aria-label="Descendre"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Language Selector (mauvaise_langue, fusion_cantique, nouvelle_version, nouveau_cantique) */}
            {(selectedType === 'mauvaise_langue' ||
              selectedType === 'fusion_cantique' ||
              selectedType === 'nouvelle_version' ||
              selectedType === 'nouveau_cantique') && (
              <div>
                <label
                  htmlFor={`${baseId}-expected-language`}
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {selectedType === 'mauvaise_langue'
                    ? `Langue réelle du texte (actuellement : ${currentLangLabel}) *`
                    : selectedType === 'fusion_cantique'
                      ? 'Langue de ce cantique à fusionner *'
                      : 'Langue de la version proposée *'}
                </label>
                <select
                  id={`${baseId}-expected-language`}
                  value={expectedLanguage}
                  onChange={(e) => setExpectedLanguage(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="">Choisir une langue</option>
                  {LANGUAGE_CHOICES.filter(
                    (l) => selectedType !== 'mauvaise_langue' || l.code !== currentLangCode,
                  ).map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Duplicate Reason (cantique_doublon, cantique_en_trop, version_mal_rattachee, categorie_en_trop) */}
            {selectedType === 'cantique_doublon' && (
              <div>
                <label
                  htmlFor={`${baseId}-dup-reason`}
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Nature du problème *
                </label>
                <select
                  id={`${baseId}-dup-reason`}
                  value={duplicateReason}
                  onChange={(e) => setDuplicateReason(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="duplicate">Doublon d’un autre cantique existant</option>
                  <option value="nonexistent">Cantique inexistant / erroné à supprimer</option>
                </select>
              </div>
            )}

            {selectedType === 'version_mal_rattachee' && (
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={duplicateReason === 'standalone'}
                  onChange={(e) => {
                    setDuplicateReason(e.target.checked ? 'standalone' : '');
                    if (e.target.checked) {
                      setTargetHymnId('');
                      setTargetHymnTitle('');
                    }
                  }}
                  className="h-4 w-4 accent-[var(--accent-primary)]"
                />
                <span>Cette version est un cantique distinct (pas encore créé séparément)</span>
              </label>
            )}

            {/* Global Hymn Picker (fusion_cantique, version_mal_rattachee, cantique_doublon) */}
            {needsGlobalHymnSearch && !needsAudioHymnSearch && duplicateReason !== 'standalone' && (
              <div className="space-y-2">
                {targetHymnId ? (
                  <p className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {selectedType === 'fusion_cantique'
                      ? 'Cantique cible avec lequel fusionner'
                      : selectedType === 'version_mal_rattachee'
                        ? 'Cantique auquel rattacher cette version'
                        : 'Cantique original conservé'}
                  </p>
                ) : (
                  <label
                    htmlFor={`${baseId}-target-hymn-search`}
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {selectedType === 'fusion_cantique'
                      ? 'Cantique cible avec lequel fusionner'
                      : selectedType === 'version_mal_rattachee'
                        ? 'Cantique auquel rattacher cette version'
                        : 'Cantique original conservé'}
                  </label>
                )}

                {targetHymnId ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-primary)]">
                    <span className="truncate">{targetHymnTitle}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetHymnId('');
                        setTargetHymnTitle('');
                      }}
                      className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg hover:bg-black/5"
                      aria-label="Retirer la sélection"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3">
                      <Search className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
                      <input
                        id={`${baseId}-target-hymn-search`}
                        type="search"
                        value={targetHymnQuery}
                        onChange={(e) => setTargetHymnQuery(e.target.value)}
                        placeholder="Rechercher par numéro, titre ou paroles…"
                        className="min-h-[44px] w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                      />
                    </div>
                    {searchedHymns.length > 0 && (
                      <div className="max-h-56 divide-y divide-[var(--border-soft)] overflow-y-auto rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)]">
                        {searchedHymns.map((item) => {
                          const matchedVersion = resolveSearchMatchVersion(item, targetHymnQuery);
                          const displayTitle = matchedVersion?.title || item.title;
                          const displayNumber = matchedVersion?.number || item.number;
                          const altTitle =
                            matchedVersion && matchedVersion.title !== item.title
                              ? ` · Version de : ${item.title}`
                              : '';
                          return (
                            <button
                              key={`${item.primaryCategory}-${item.id}`}
                              type="button"
                              onClick={() => {
                                setTargetHymnId(item.id);
                                setTargetHymnTitle(
                                  `${displayNumber ? `N° ${displayNumber} · ` : ''}${displayTitle}`,
                                );
                              }}
                              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition hover:bg-[var(--bg-page-alt)]"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-[var(--text-primary)]">
                                  {displayNumber ? `N° ${displayNumber} · ` : ''}
                                  {displayTitle}
                                </p>
                                <p className="truncate text-[11px] text-[var(--text-tertiary)]">
                                  {item.languages.map((l) => l.label).join(', ')}
                                  {altTitle}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Category Hymn Picker (cantique_en_trop, cantique_ordre) */}
            {(selectedType === 'cantique_en_trop' || selectedType === 'cantique_ordre') &&
              corpus && (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor={`${baseId}-cat-hymn`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Cantique concerné {selectedType === 'cantique_en_trop' ? '*' : '(optionnel)'}
                    </label>
                    <select
                      id={`${baseId}-cat-hymn`}
                      value={targetHymnId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTargetHymnId(val);
                        const found = corpus.hymns.find((item) => item.id === val);
                        setTargetHymnTitle(
                          found ? found.versions?.[0]?.title || found.title : '',
                        );
                      }}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                    >
                      <option value="">Choisir un cantique</option>
                      {corpus.hymns.map((item) => {
                        const v = item.versions?.[0];
                        const num = v?.source?.number ? `N° ${v.source.number} · ` : '';
                        return (
                          <option key={item.id} value={item.id}>
                            {num}
                            {v?.title || item.title}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {selectedType === 'cantique_en_trop' && (
                    <div>
                      <label
                        htmlFor={`${baseId}-cat-hymn-reason`}
                        className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        Raison
                      </label>
                      <select
                        id={`${baseId}-cat-hymn-reason`}
                        value={duplicateReason}
                        onChange={(e) => setDuplicateReason(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                      >
                        <option value="duplicate">Doublon dans cette catégorie</option>
                        <option value="wrong_category">Appartient à une autre catégorie</option>
                        <option value="nonexistent">Cantique inexistant / erroné</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

            {/* Category Picker (categorie, nom_incorrect in liste-*, categorie_en_trop, nouveau_cantique, wrong_category) */}
            {(selectedType === 'categorie' ||
              selectedType === 'nouveau_cantique' ||
              (selectedType === 'cantique_en_trop' && duplicateReason === 'wrong_category') ||
              ((selectedType === 'nom_incorrect' || selectedType === 'categorie_en_trop') &&
                scope !== 'liste-cantiques')) && (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor={`${baseId}-target-cat`}
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {selectedType === 'categorie' || duplicateReason === 'wrong_category'
                      ? 'Catégorie de destination suggérée *'
                      : selectedType === 'nouveau_cantique'
                        ? 'Catégorie du cantique *'
                        : 'Catégorie concernée *'}
                  </label>
                  <select
                    id={`${baseId}-target-cat`}
                    value={targetCategory}
                    onChange={(e) => setTargetCategory(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value="">Choisir une catégorie</option>
                    {(scope !== 'cantique' &&
                    scope !== 'liste-cantiques' &&
                    scope !== 'global' &&
                    selectedType !== 'nouveau_cantique'
                      ? domainCategories
                      : (catalog?.categories || []).filter(
                          (c) =>
                            c.status === 'active' &&
                            (selectedType !== 'categorie' || c.id !== categoryId),
                        )
                    ).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                    {(selectedType === 'categorie' || selectedType === 'nouveau_cantique') && (
                      <option value="__other__">Autre / Catégorie absente de la liste</option>
                    )}
                  </select>
                </div>

                {targetCategory === '__other__' && (
                  <div>
                    <label
                      htmlFor={`${baseId}-custom-cat`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Nom de la catégorie souhaitée *
                    </label>
                    <input
                      id={`${baseId}-custom-cat`}
                      type="text"
                      value={customCategoryName}
                      onChange={(e) => setCustomCategoryName(e.target.value)}
                      placeholder="Ex. Leçon 14 : ..."
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                )}

                {selectedType === 'categorie_en_trop' && (
                  <div>
                    <label
                      htmlFor={`${baseId}-cat-dup-reason`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Raison
                    </label>
                    <select
                      id={`${baseId}-cat-dup-reason`}
                      value={duplicateReason}
                      onChange={(e) => setDuplicateReason(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                    >
                      <option value="duplicate">Doublon d’une autre catégorie</option>
                      <option value="nonexistent">Catégorie qui n’existe pas / vide</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Domain Picker (categorie_manquante) */}
            {selectedType === 'categorie_manquante' && (
              <div>
                <label
                  htmlFor={`${baseId}-target-domain`}
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Domaine concerné *
                </label>
                <select
                  id={`${baseId}-target-domain`}
                  value={targetDomain}
                  onChange={(e) => setTargetDomain(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="">Choisir un domaine</option>
                  {(catalog?.domains || []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Category Reordering (categorie_ordre) */}
            {selectedType === 'categorie_ordre' && (
              <div className="space-y-4">
                {orderIds.length > 0 && (
                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {orderIds.map((id, pos) => {
                      const cat = domainCategories.find((c) => c.id === id);
                      return (
                        <div
                          key={id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3.5 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                              {pos + 1}. {cat?.title || id}
                            </p>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              disabled={pos === 0}
                              onClick={() => moveOrder(pos, -1)}
                              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--border-soft)] disabled:opacity-35"
                              aria-label="Monter"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={pos === orderIds.length - 1}
                              onClick={() => moveOrder(pos, 1)}
                              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--border-soft)] disabled:opacity-35"
                              aria-label="Descendre"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] p-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`${baseId}-move-cat`}
                      className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Déplacer une rubrique ? (optionnel)
                    </label>
                    <select
                      id={`${baseId}-move-cat`}
                      value={targetCategory}
                      onChange={(e) => setTargetCategory(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <option value="">Aucune</option>
                      {domainCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={`${baseId}-move-domain`}
                      className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Vers quel domaine ?
                    </label>
                    <select
                      id={`${baseId}-move-domain`}
                      value={targetDomain}
                      onChange={(e) => setTargetDomain(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <option value="">Choisir</option>
                      {(catalog?.domains || [])
                        .filter((d) => d.id !== SCOPE_TO_DOMAIN[scope])
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.label}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Proposed Title & Number (nouveau_cantique, nouvelle_version, numero, cantique_ordre) */}
            {(selectedType === 'nouveau_cantique' || selectedType === 'nouvelle_version') && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor={`${baseId}-proposed-title`}
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Titre {selectedType === 'nouveau_cantique' ? '*' : '(si différent)'}
                  </label>
                  <input
                    id={`${baseId}-proposed-title`}
                    type="text"
                    value={proposedTitle}
                    onChange={(e) => setProposedTitle(e.target.value)}
                    placeholder="Titre exact du cantique"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${baseId}-proposed-number-opt`}
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Numéro (optionnel)
                  </label>
                  <input
                    id={`${baseId}-proposed-number-opt`}
                    type="text"
                    value={proposedNumber}
                    onChange={(e) => setProposedNumber(e.target.value)}
                    placeholder="Ex. 42"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            )}

            {((selectedType === 'numero' && mode === 'correction') ||
              selectedType === 'cantique_ordre') && (
              <div>
                <label
                  htmlFor={`${baseId}-proposed-number`}
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Numéro ou position exacte {selectedType === 'numero' ? '*' : '(optionnel)'}
                </label>
                <input
                  id={`${baseId}-proposed-number`}
                  type="text"
                  value={proposedNumber}
                  onChange={(e) => setProposedNumber(e.target.value)}
                  placeholder="Ex. N° 18 (ou après le N° 17)"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                />
              </div>
            )}

            {/* Audio / Mélodie (direct file upload, HTTPS link, or issue report) */}
            {selectedType === 'audio_melodie' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={audioInputMode === 'file'}
                    onClick={() => setAudioInputMode('file')}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition ${
                      audioInputMode === 'file'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Envoyer un fichier audio</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={audioInputMode === 'url'}
                    onClick={() => setAudioInputMode('url')}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition ${
                      audioInputMode === 'url'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <LinkIcon className="h-3.5 w-3.5" />
                    <span>Proposer un lien HTTPS</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={audioInputMode === 'issue'}
                    onClick={() => setAudioInputMode('issue')}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition ${
                      audioInputMode === 'issue'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <Music className="h-3.5 w-3.5" />
                    <span>Signaler un problème</span>
                  </button>
                </div>

                {/* Optional hymn picker when submitting audio from global scope */}
                {scope === 'global' && (
                  <div className="space-y-2">
                    <label
                      htmlFor={`${baseId}-audio-hymn-search`}
                      className="block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Cantique concerné (optionnel)
                    </label>
                    {audioSelectedHymn ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-primary)]">
                        <span className="truncate">
                          {audioSelectedHymn.number ? `N° ${audioSelectedHymn.number} · ` : ''}
                          {audioSelectedHymn.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAudioSelectedHymn(null);
                            setTargetHymnQuery('');
                          }}
                          className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg hover:bg-black/5"
                          aria-label="Retirer le cantique sélectionné"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3">
                          <Search className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
                          <input
                            id={`${baseId}-audio-hymn-search`}
                            type="search"
                            value={targetHymnQuery}
                            onChange={(e) => setTargetHymnQuery(e.target.value)}
                            placeholder="Rechercher le cantique par numéro, titre ou paroles…"
                            className="min-h-[44px] w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                          />
                        </div>
                        {searchedHymns.length > 0 && (
                          <div className="max-h-52 divide-y divide-[var(--border-soft)] overflow-y-auto rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)]">
                            {searchedHymns.map((item) => {
                              const matchedVersion = resolveSearchMatchVersion(item, targetHymnQuery);
                              const displayTitle = matchedVersion?.title || item.title;
                              const displayNumber = matchedVersion?.number || item.number;
                              return (
                                <button
                                  key={`${item.primaryCategory}-${item.id}`}
                                  type="button"
                                  onClick={() => setAudioSelectedHymn(item)}
                                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition hover:bg-[var(--bg-page-alt)]"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-[var(--text-primary)]">
                                      {displayNumber ? `N° ${displayNumber} · ` : ''}
                                      {displayTitle}
                                    </p>
                                    <p className="truncate text-[11px] text-[var(--text-tertiary)]">
                                      {item.languages.map((l) => l.label).join(', ')}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {audioInputMode === 'file' && (
                  <div className="space-y-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] p-3.5">
                    <div>
                      <label
                        htmlFor={`${baseId}-audio-file`}
                        className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        Fichier audio (MP3, M4A, AAC, OGG, OPUS, WAV, FLAC, max 25 Mo) *
                      </label>
                      <input
                        ref={audioFileInputRef}
                        id={`${baseId}-audio-file`}
                        type="file"
                        accept="audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac,.webm"
                        onChange={handleAudioFileSelected}
                        className="block w-full rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] p-3 text-xs text-[var(--text-primary)] file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--accent-primary-soft)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--accent-primary)]"
                      />
                    </div>

                    {audioFileError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{audioFileError}</span>
                      </div>
                    )}

                    {audioFile && (
                      <div className="space-y-2.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 text-xs">
                            <p className="truncate font-semibold text-[var(--text-primary)]">
                              {audioFile.name}
                            </p>
                            <p className="text-[11px] tabular-nums text-[var(--text-secondary)]">
                              {formatAudioStorageSize(audioFile.size)}
                              {audioDurationSec ? ` · ${formatDurationSec(audioDurationSec)}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={clearSelectedAudioFile}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Retirer</span>
                          </button>
                        </div>

                        {audioPreviewUrl && (
                          <audio controls preload="metadata" src={audioPreviewUrl} className="w-full h-9" />
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor={`${baseId}-audio-title`}
                          className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          Titre (optionnel)
                        </label>
                        <input
                          id={`${baseId}-audio-title`}
                          type="text"
                          value={audioTrackTitle}
                          onChange={(e) => setAudioTrackTitle(e.target.value)}
                          placeholder="Ex. Chanté en swahili"
                          maxLength={140}
                          className="min-h-[42px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`${baseId}-audio-variant`}
                          className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          Type d’audio
                        </label>
                        <select
                          id={`${baseId}-audio-variant`}
                          value={audioVariant}
                          onChange={(e) => setAudioVariant(e.target.value as AudioVariant)}
                          className="min-h-[42px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                        >
                          {AUDIO_VARIANT_CHOICES.map((v) => (
                            <option key={v.value} value={v.value}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`${baseId}-audio-attribution`}
                          className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          Interprète / Chorale
                        </label>
                        <input
                          id={`${baseId}-audio-attribution`}
                          type="text"
                          value={audioAttribution}
                          onChange={(e) => setAudioAttribution(e.target.value)}
                          placeholder="Ex. Chorale EUJC"
                          maxLength={120}
                          className="min-h-[42px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                        />
                      </div>
                    </div>

                    <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={audioRightsConfirmed}
                        onChange={(e) => setAudioRightsConfirmed(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
                      />
                      <span>
                        Je confirme disposer des droits ou de l’autorisation de partager cet
                        enregistrement avec la communauté Cantiques EUJC (publication soumise à
                        modération). *
                      </span>
                    </label>
                  </div>
                )}

                {audioInputMode === 'url' && (
                  <div className="space-y-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] p-3.5">
                    <div>
                      <label
                        htmlFor={`${baseId}-proposed-audio-url`}
                        className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        Lien audio HTTPS public *
                      </label>
                      <input
                        id={`${baseId}-proposed-audio-url`}
                        type="url"
                        value={proposedText}
                        onChange={(e) => setProposedText(e.target.value)}
                        placeholder="https://..."
                        className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                      />
                      {proposedText.trim().length > 0 && !isSafeHttpsUrl(proposedText) && (
                        <p className="mt-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                          Veuillez saisir une URL valide commençant par https://
                        </p>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`${baseId}-audio-url-variant`}
                          className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          Type d’audio
                        </label>
                        <select
                          id={`${baseId}-audio-url-variant`}
                          value={audioVariant}
                          onChange={(e) => setAudioVariant(e.target.value as AudioVariant)}
                          className="min-h-[42px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                        >
                          {AUDIO_VARIANT_CHOICES.map((v) => (
                            <option key={v.value} value={v.value}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`${baseId}-audio-url-attribution`}
                          className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          Interprète / Source (optionnel)
                        </label>
                        <input
                          id={`${baseId}-audio-url-attribution`}
                          type="text"
                          value={audioAttribution}
                          onChange={(e) => setAudioAttribution(e.target.value)}
                          placeholder="Ex. Chorale EUJC"
                          maxLength={120}
                          className="min-h-[42px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Main Textarea for Proposed / Corrected Text */}
            {((selectedType === 'bloc_texte' && mode === 'correction') ||
              (selectedType === 'titre' && mode === 'correction') ||
              (selectedType === 'nom_incorrect' && mode === 'correction') ||
              selectedType === 'categorie_manquante' ||
              selectedType === 'nouvelle_version' ||
              selectedType === 'nouveau_cantique') && (
              <div>
                <label
                  htmlFor={`${baseId}-proposed-text`}
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {selectedType === 'nom_incorrect' || selectedType === 'categorie_manquante'
                    ? 'Nom exact de la catégorie *'
                    : selectedType === 'titre'
                      ? 'Titre corrigé *'
                      : selectedType === 'nouveau_cantique' || selectedType === 'nouvelle_version'
                        ? 'Paroles complètes (séparez les couplets par une ligne vide, précisez "Refrain :" si besoin) *'
                        : 'Texte corrigé / proposé *'}
                </label>
                <textarea
                  id={`${baseId}-proposed-text`}
                  rows={
                    selectedType === 'nouveau_cantique' || selectedType === 'nouvelle_version'
                      ? 7
                      : selectedType === 'titre' ||
                          selectedType === 'nom_incorrect' ||
                          selectedType === 'categorie_manquante'
                        ? 2
                        : 5
                  }
                  value={proposedText}
                  onChange={(e) => setProposedText(e.target.value)}
                  placeholder="Saisissez le texte exact…"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] p-3 text-sm leading-relaxed text-[var(--text-primary)]"
                />
              </div>
            )}

            {/* Description / Comment */}
            <div>
              <label
                htmlFor={`${baseId}-message`}
                className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Description / Précisions{' '}
                {(selectedTypeObj.supportsModeToggle && mode === 'signaler') ||
                (selectedType === 'audio_melodie' && audioInputMode === 'issue') ||
                selectedType === 'cantiques_melanges' ||
                selectedType === 'cantique_doublon' ||
                selectedType === 'bug_technique' ||
                selectedType === 'autre'
                  ? '*'
                  : '(optionnel)'}
              </label>
              <textarea
                id={`${baseId}-message`}
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Expliquez brièvement le contexte ou tout détail utile pour la modération…"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] p-3 text-sm text-[var(--text-primary)]"
              />
            </div>

            {/* Reporter Contact */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${baseId}-reporter-name`}
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Votre nom (optionnel)
                </label>
                <input
                  id={`${baseId}-reporter-name`}
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor={`${baseId}-reporter-contact`}
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Email ou téléphone (optionnel)
                </label>
                <input
                  id={`${baseId}-reporter-contact`}
                  type="text"
                  value={reporterContact}
                  onChange={(e) => setReporterContact(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                />
              </div>
            </div>

            <TurnstileWidget
              theme={effectiveTheme}
              resetSignal={turnstileResetCount}
              onTokenChange={setTurnstileToken}
              onStatusChange={setTurnstileStatus}
            />

            <button
              type="submit"
              disabled={!canSubmit || !turnstileToken}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--text-inverse)] transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Envoi en cours…'
                  : selectedTypeObj.defaultMode === 'ajout' || mode === 'ajout'
                    ? 'Envoyer la proposition'
                    : 'Envoyer le signalement'}
              </span>
            </button>
            {canSubmit && !turnstileToken && turnstileStatus !== 'error' && turnstileStatus !== 'offline' && (
              <p className="text-center text-xs text-[var(--text-tertiary)]">
                Validez la vérification anti-robot ci-dessus pour activer l’envoi.
              </p>
            )}
          </section>
        )}
      </form>
    </div>
  );
}
