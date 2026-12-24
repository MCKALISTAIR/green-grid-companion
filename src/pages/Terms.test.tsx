import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TestRouter as MemoryRouter } from '@/test/TestRouter';
import Terms from './Terms';
import termsSource from '@/content/terms.md?raw';
import { parseMarkdown } from '@/lib/simpleMarkdown';

describe('/terms', () => {
  it('renders the signed-off terms without draft markers', async () => {
    const { container } = render(
      <MemoryRouter>
        <Terms />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Terms of Use' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /1\. About these terms/ })).toBeInTheDocument();
    expect(termsSource).not.toMatch(/\[CONFIRM/);
    expect(termsSource).not.toMatch(/\bDRAFT\b/);
    expect(container.querySelector('[data-testid="confirm-marker"]')).toBeNull();
    expect(container.textContent).toContain('24 December 2026');
    expect(container.textContent).toContain('law of Scotland');
    expect(container.textContent).toContain('not liable');
    expect(container.textContent).not.toContain('Tesla');
    expect(container.textContent).toContain('the GridSense iPhone app and the GridSense website');
    expect(container.textContent).not.toContain('macOS');
    expect(container.textContent).not.toContain('iPad');
    expect(container.textContent).toContain('The iPhone app has no accounts');
    expect(container.textContent).toContain(
      'no sign-in, no Octopus Energy linking, and no account deletion',
    );
    expect(container.textContent).toContain(
      'website still offers optional Google or Apple sign-in',
    );
    expect(container.textContent).toContain('Delete Account');
    expect(container.textContent).toContain(
      'Clean power alerts are scheduled on the phone from the forecast',
    );
    expect(container.textContent).not.toMatch(/planned on the phone/);
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
      'href',
      '/privacy',
    );
  });

  it('never turns file text into markup', async () => {
    const { container } = render(
      <MemoryRouter>
        <Terms />
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { name: 'Terms of Use' });
    expect(container.querySelector('script, iframe')).toBeNull();
    expect(parseMarkdown('<b>x</b>')).toEqual([{ type: 'paragraph', text: '<b>x</b>' }]);
  });
});
