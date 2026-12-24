import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TestRouter as MemoryRouter } from '@/test/TestRouter';
import Support from './Support';
import supportSource from '@/content/support.md?raw';

describe('/support', () => {
  it('says the iPhone app has no account to delete, and keeps website deletion on the website', async () => {
    render(
      <MemoryRouter>
        <Support />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Support' })).toBeInTheDocument();
    expect(supportSource).not.toMatch(/In the app, open Settings and choose Delete account/);
    expect(
      screen.getByText(/The iPhone app has no account and no Delete account/),
    ).toBeInTheDocument();
    expect(screen.getByText(/On the website, if you have an account/)).toBeInTheDocument();
    expect(screen.getByText(/Clean power alerts/)).toBeInTheDocument();
  });
});
