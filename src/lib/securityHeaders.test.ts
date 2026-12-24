import { describe, expect, it } from 'vitest';
import {
  applySecurityHeaders,
  isPreviewHost,
  PERMISSIONS_POLICY,
  shouldSetFrameHeaders,
} from './securityHeaders';

const html = (url: string, headers?: HeadersInit) =>
  applySecurityHeaders(
    new Request(url),
    new Response('<html></html>', headers ? { headers } : undefined),
  );

describe('securityHeaders (BH-151)', () => {
  it('sets frame and permission headers on the production host', async () => {
    const response = html('https://getgridsense.com/privacy');
    expect(response.headers.get('X-Frame-Options')).toBe('DENY');
    expect(response.headers.get('Content-Security-Policy')).toBe("frame-ancestors 'none'");
    expect(response.headers.get('Permissions-Policy')).toBe(PERMISSIONS_POLICY);
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await response.text()).toBe('<html></html>');
  });

  it('sets the same frame headers on www', () => {
    const response = html('https://www.getgridsense.com/');
    expect(response.headers.get('X-Frame-Options')).toBe('DENY');
    expect(shouldSetFrameHeaders('WWW.getgridsense.com')).toBe(true);
  });

  it('leaves Lovable preview hosts frameable', () => {
    const preview = html('https://id-preview--1558020f-8a4c-43dc-9ea0-79533f5d485c.lovable.app/');
    expect(isPreviewHost('id-preview--1558020f-8a4c-43dc-9ea0-79533f5d485c.lovable.app')).toBe(
      true,
    );
    expect(preview.headers.get('X-Frame-Options')).toBeNull();
    expect(preview.headers.get('Content-Security-Policy')).toBeNull();
    expect(preview.headers.get('Permissions-Policy')).toBeNull();
  });

  it('does not frame-block localhost, but still sets Permissions-Policy', () => {
    const response = html('http://localhost:8080/');
    expect(response.headers.get('X-Frame-Options')).toBeNull();
    expect(response.headers.get('Permissions-Policy')).toBe(PERMISSIONS_POLICY);
  });

  it('keeps an existing Content-Security-Policy and adds frame-ancestors', () => {
    const response = html('https://getgridsense.com/', {
      'Content-Security-Policy': "default-src 'self'",
    });
    expect(response.headers.get('Content-Security-Policy')).toBe(
      "default-src 'self'; frame-ancestors 'none'",
    );
  });
});
