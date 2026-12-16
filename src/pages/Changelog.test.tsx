import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TestRouter as MemoryRouter } from '@/test/TestRouter';
import Changelog from './Changelog';

vi.mock('@/hooks/useVersionCheck', () => ({
  useVersionCheck: () => ({ markVersionSeen: vi.fn() }),
}));

describe('/changelog', () => {
  it('no longer lists the retired Tesla integration (PR-C1b, T1)', async () => {
    const { container } = render(
      <MemoryRouter>
        <Changelog />
      </MemoryRouter>,
    );
    await screen.findByText('v1.0.0');
    expect(container.textContent).toContain('v1.0.0');
    expect(container.textContent).not.toContain('v1.1.0');
    expect(container.textContent).not.toContain('Tesla');
  });
});
