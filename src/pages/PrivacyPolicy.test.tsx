import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TestRouter as MemoryRouter } from '@/test/TestRouter';
import PrivacyPolicy from './PrivacyPolicy';

describe('/privacy', () => {
  it('states UK GDPR rights, the ICO complaint route, and the services the app uses', async () => {
    render(
      <MemoryRouter>
        <PrivacyPolicy />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Privacy Policy' })).toBeInTheDocument();
    expect(screen.getByText('Last updated: 24 December 2026')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Your Rights (UK GDPR)' })).toBeInTheDocument();
    expect(screen.getByText(/Data Protection Act 2018/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ico.org.uk' })).toHaveAttribute(
      'href',
      'https://ico.org.uk/make-a-complaint/',
    );
    expect(screen.getByText(/Supabase:/)).toBeInTheDocument();
    expect(screen.getByText(/Sentry:/)).toBeInTheDocument();
    expect(screen.getByText(/Open-Meteo:/)).toBeInTheDocument();
    expect(screen.getByText(/Elexon BMRS:/)).toBeInTheDocument();
    expect(screen.queryByText(/Your Rights \(GDPR\)/)).not.toBeInTheDocument();
  });
});
