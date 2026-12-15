export const CANONICAL_SITE_ORIGIN = 'https://cantiques-eujc.lnk-studio.com';
export const SOURCE_REPO_URL = 'https://github.com/Lemuelnk/cantiques-eujc';

export const DEFAULT_SEO_TITLE = 'Cantiques EUJC - Le recueil dans votre poche';
export const DEFAULT_SEO_DESCRIPTION =
  'Recueil numérique multilingue des cantiques de l’Église Universelle de Jésus-Christ (Tshiluba, Swahili, Lingala, Français), disponible hors ligne.';

export interface RouteSeoMetadata {
  title: string;
  description?: string;
  canonicalPath: string;
  jsonLd?: Record<string, unknown> | null;
}

function setMetaContent(selector: string, content: string): void {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) {
    el.setAttribute('content', content);
  }
}

export function syncRouteSeoMetadata(meta: RouteSeoMetadata): void {
  if (typeof document === 'undefined') return;

  const title = meta.title || DEFAULT_SEO_TITLE;
  const description = (meta.description || DEFAULT_SEO_DESCRIPTION).slice(0, 260);
  const normalizedPath = meta.canonicalPath.startsWith('/')
    ? meta.canonicalPath
    : `/${meta.canonicalPath}`;
  const canonicalUrl = `${CANONICAL_SITE_ORIGIN}${normalizedPath}`;

  document.title = title;

  const canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonicalLink) {
    canonicalLink.setAttribute('href', canonicalUrl);
  }

  setMetaContent('meta[name="description"]', description);
  setMetaContent('meta[property="og:title"]', title);
  setMetaContent('meta[property="og:description"]', description);
  setMetaContent('meta[property="og:url"]', canonicalUrl);
  setMetaContent('meta[name="twitter:title"]', title);
  setMetaContent('meta[name="twitter:description"]', description);

  const scriptId = 'dynamic-route-jsonld';
  const existingScript = document.getElementById(scriptId);
  if (meta.jsonLd) {
    const script = existingScript || document.createElement('script');
    script.id = scriptId;
    script.setAttribute('type', 'application/ld+json');
    script.textContent = JSON.stringify(meta.jsonLd);
    if (!existingScript) {
      document.head.appendChild(script);
    }
  } else if (existingScript) {
    existingScript.remove();
  }
}
