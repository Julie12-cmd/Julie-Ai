export type BackendUrlValidationResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

/**
 * Normalizes a user-entered Cloud Run / Julie Ai backend URL.
 * Accepts bare hostnames (auto-prepending https://), strips trailing slashes,
 * and removes accidental /api/... suffixes.
 */
export function normalizeBackendUrl(raw: string): BackendUrlValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, url: '' };
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return {
      ok: false,
      error: 'Enter a valid server URL (for example: https://your-service.asia-east1.run.app).',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      error: 'Backend URL must start with https:// or http://.',
    };
  }

  if (!parsed.hostname || !parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
    return {
      ok: false,
      error: 'Enter a complete domain name (for example: https://your-service.run.app).',
    };
  }

  // Strip accidental /api/... path suffixes if pasted from an endpoint URL
  let pathname = parsed.pathname.replace(/\/+$/, '');
  const apiIdx = pathname.toLowerCase().indexOf('/api');
  if (apiIdx !== -1) {
    pathname = pathname.slice(0, apiIdx);
  }

  return {
    ok: true,
    url: `${parsed.origin}${pathname}`.replace(/\/+$/, ''),
  };
}

/**
 * Resolves relative /api/... media URLs against the configured remote backend URL
 * so standalone Android APK builds (running on https://localhost) load images,
 * audio, videos, and downloads from the deployed Cloud Run server.
 */
export function resolveMediaUrl(url: string | undefined, baseUrl: string): string {
  if (!url) return '';
  if (
    /^https?:\/\//i.test(url) ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  ) {
    return url;
  }
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  if (!cleanBase) return url;
  if (url.startsWith('/api/')) {
    return `${cleanBase}${url}`;
  }
  return url;
}

/**
 * Extracts a safe local path (/api/media/<file> or /src/assets/images/<file>)
 * from either a relative path or an absolute http(s) URL so server-side AI
 * and FFmpeg pipelines can read media assets sent back by the standalone APK.
 */
export function extractLocalAssetPath(assetUrl: string | undefined): string | null {
  if (!assetUrl || typeof assetUrl !== 'string') return null;
  const trimmed = assetUrl.trim();
  if (!trimmed) return null;

  let pathname = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      pathname = new URL(trimmed).pathname;
    } catch {
      return null;
    }
  } else {
    const queryIdx = pathname.indexOf('?');
    if (queryIdx !== -1) pathname = pathname.slice(0, queryIdx);
  }

  if (pathname.startsWith('/api/media/') || pathname.startsWith('/src/assets/images/')) {
    return pathname;
  }
  return null;
}

/**
 * Returns true when an error message indicates the Android APK needs a
 * Cloud Backend URL configured or could not reach the configured backend.
 */
export function isBackendConnectionError(message: string | null | undefined): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('cloud backend url') ||
    lower.includes('server url is not configured') ||
    lower.includes('unable to reach the julie ai backend') ||
    lower.includes('backend_url_required')
  );
}
