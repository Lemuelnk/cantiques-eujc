import {RotateCcw, ShieldAlert, ShieldCheck} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {TURNSTILE_SITE_KEY} from '../services/reportService';

export type TurnstileStatus = 'loading' | 'ready' | 'verified' | 'error' | 'offline';

interface TurnstileInstance {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'light' | 'dark' | 'auto';
      size?: 'normal' | 'compact' | 'flexible';
      language?: string;
      callback: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    },
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileInstance;
    __cantiquesTurnstileOnLoad?: () => void;
  }
}

const SCRIPT_ID = 'cf-turnstile-api-script';
let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('SSR'));
  }
  if (window.turnstile) {
    return Promise.resolve();
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), {once: true});
      existing.addEventListener('error', () => {
        scriptPromise = null;
        reject(new Error('Turnstile load error'));
      }, {once: true});
      return;
    }

    window.__cantiquesTurnstileOnLoad = () => {
      resolve();
    };

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src =
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__cantiquesTurnstileOnLoad';
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Turnstile load error'));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export function TurnstileWidget({
  theme,
  resetSignal,
  onTokenChange,
  onStatusChange,
}: {
  theme: 'light' | 'dark';
  resetSignal: number;
  onTokenChange: (token: string | null) => void;
  onStatusChange: (status: TurnstileStatus) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onTokenChange);
  const onStatusRef = useRef(onStatusChange);
  const [status, setStatus] = useState<TurnstileStatus>('loading');
  const [retryCount, setRetryCount] = useState(0);
  const [widgetSize, setWidgetSize] = useState<'normal' | 'compact'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 360 ? 'compact' : 'normal',
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 359px)');
    const syncSize = () => setWidgetSize(mq.matches ? 'compact' : 'normal');
    syncSize();
    mq.addEventListener('change', syncSize);
    return () => mq.removeEventListener('change', syncSize);
  }, []);

  onTokenRef.current = onTokenChange;
  onStatusRef.current = onStatusChange;

  const updateStatus = (next: TurnstileStatus) => {
    setStatus(next);
    onStatusRef.current(next);
  };

  useEffect(() => {
    let active = true;

    if (!TURNSTILE_SITE_KEY) {
      onTokenRef.current(null);
      updateStatus('error');
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      onTokenRef.current(null);
      updateStatus('offline');
      return;
    }

    updateStatus('loading');
    onTokenRef.current(null);

    loadTurnstileScript()
      .then(() => {
        if (!active || !containerRef.current || !window.turnstile) return;

        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore cleanup failure
          }
          widgetIdRef.current = null;
        }

        const widgetId = window.turnstile.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme,
          size: widgetSize,
          language: 'fr',
          callback: (token: string) => {
            if (!active) return;
            onTokenRef.current(token);
            updateStatus('verified');
          },
          'expired-callback': () => {
            if (!active) return;
            onTokenRef.current(null);
            updateStatus('ready');
          },
          'error-callback': () => {
            if (!active) return;
            onTokenRef.current(null);
            updateStatus('error');
          },
        });

        widgetIdRef.current = widgetId;
        if (active) {
          updateStatus('ready');
        }
      })
      .catch(() => {
        if (!active) return;
        onTokenRef.current(null);
        updateStatus(navigator.onLine === false ? 'offline' : 'error');
      });

    return () => {
      active = false;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore cleanup failure
        }
        widgetIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, widgetSize, retryCount]);

  useEffect(() => {
    if (resetSignal === 0) return;
    onTokenRef.current(null);
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        updateStatus('ready');
      } catch {
        setRetryCount((c) => c + 1);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal]);

  return (
    <div className="space-y-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
          {status === 'verified' ? (
            <>
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-300">
                Vérification anti-robot validée
              </span>
            </>
          ) : status === 'error' || status === 'offline' ? (
            <>
              <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span className="text-amber-700 dark:text-amber-300">
                {status === 'offline'
                  ? 'Connexion Internet requise pour envoyer le signalement.'
                  : 'Vérification Cloudflare Turnstile indisponible.'}
              </span>
            </>
          ) : (
            <span>Vérification anti-robot (Cloudflare Turnstile)</span>
          )}
        </span>
        {(status === 'error' || status === 'offline') && (
          <button
            type="button"
            onClick={() => setRetryCount((c) => c + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page-alt)]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Réessayer</span>
          </button>
        )}
      </div>

      <div ref={containerRef} className="flex min-h-[65px] justify-center overflow-x-auto min-[360px]:justify-start" />
    </div>
  );
}
