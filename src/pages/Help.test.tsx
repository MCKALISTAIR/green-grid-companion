import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { TestRouter as MemoryRouter } from '@/test/TestRouter';
import Help from './Help';

describe('/help', () => {
  it('does not describe accounts, Octopus or place sync as iPhone app features', async () => {
    render(
      <MemoryRouter>
        <Help />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Help & Tips' })).toBeInTheDocument();
    expect(
      screen.getByText(/iPhone app has no accounts, no sign-in, and no Octopus Energy linking/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Getting Started' }));
    expect(await screen.findByText(/looks at roughly where you are, once/)).toBeInTheDocument();
    expect(screen.getByText(/Your position isn't kept/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Saved places' }));
    expect(await screen.findByText(/They do not sync to an account/)).toBeInTheDocument();
    expect(
      screen.getByText(/If you sign in on the website, saved places can sync to your account/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Linking Octopus' }));
    expect(
      await screen.findByText(/Linking Octopus Energy is a website feature/),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/The iPhone app does not link Octopus Energy/).length,
    ).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Privacy & Data' }));
    expect(
      await screen.findByText(
        /The iPhone app has no accounts. On the website, Octopus is optional/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/If you sign in on the website, your saved places sync/),
    ).toBeInTheDocument();
  });
});
