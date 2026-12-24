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

  it('says the iPhone app has no accounts, and still describes website accounts', async () => {
    render(
      <MemoryRouter>
        <PrivacyPolicy />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'The iPhone app and the website' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/The GridSense iPhone app has no accounts/)).toBeInTheDocument();
    expect(
      screen.getByText(/no sign-in, no Octopus Energy linking, and no account to delete/),
    ).toBeInTheDocument();
    expect(screen.getByText(/website still offers optional accounts/)).toBeInTheDocument();
    expect(screen.getAllByText(/Google or Apple/).length).toBeGreaterThan(0);
    expect(screen.getByText(/looks at roughly where you are, once/)).toBeInTheDocument();
    expect(screen.getByText(/Your position isn't kept/)).toBeInTheDocument();
    expect(screen.getByText(/Delete Account/)).toBeInTheDocument();
    expect(
      screen.getByText(/The iPhone app schedules Clean power alerts on the phone/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/planned on the phone/)).not.toBeInTheDocument();
  });
});
