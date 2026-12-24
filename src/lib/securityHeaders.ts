/**
 * BH-151: clickjacking and browser permission headers for published HTML.
 *
 * Lovable hosts getgridsense.com on Cloudflare. `public/_headers` is copied
 * into the deploy as a downloadable static file and is not applied, and
 * Worker-generated SSR responses would ignore `_headers` even if it were.
 * These headers are attached in `src/server.ts` instead.
 *
 * Frame blocking stays off Lovable preview hosts, which render the app in an
 * iframe on purpose. Geolocation stays allowed for this origin because the
 * app uses it to find the local grid region.
 */
import { FRAME_PROTECTED_HOSTS } from './frameGuard';

export const PERMISSIONS_POLICY =
  'camera=(), microphone=(), geolocation=(self), payment=(), usb=()';

const PREVIEW_HOST_SUFFIXES = ['.lovableproject.com', '.lovable.app'];

export function isPreviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host.startsWith('id-preview-') || PREVIEW_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
  );
}

export function shouldSetFrameHeaders(hostname: string): boolean {
  return FRAME_PROTECTED_HOSTS.includes(hostname.toLowerCase());
}

function mergeFrameAncestors(existing: string | null): string {
  const directive = "frame-ancestors 'none'";
  if (!existing || !existing.trim()) return directive;
  if (/\bframe-ancestors\b/i.test(existing)) return existing;
  return `${existing.replace(/;+\s*$/, '')}; ${directive}`;
}

/** Clone the response and attach the published-site security headers. */
export function applySecurityHeaders(request: Request, response: Response): Response {
  const hostname = new URL(request.url).hostname;
  if (isPreviewHost(hostname)) return response;

  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', PERMISSIONS_POLICY);

  if (shouldSetFrameHeaders(hostname)) {
    headers.set('X-Frame-Options', 'DENY');
    headers.set(
      'Content-Security-Policy',
      mergeFrameAncestors(headers.get('Content-Security-Policy')),
    );
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
