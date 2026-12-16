import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ path: '/planner', routeId: '/planner', matchId: '/planner' }));
vi.mock('@/lib/router-compat', () => ({ useLocation: () => ({ pathname: state.path }) }));
vi.mock('@tanstack/react-router', () => ({
  rootRouteId: '__root__',
  useMatches: ({ select }: { select: (matches: unknown[]) => unknown }) =>
    select([{ id: state.matchId, routeId: state.routeId }]),
  useRouter: () => ({
    routesById: {
      '/planner': { options: { component: () => <h1>Plan test page</h1> } },
      '/history': { options: { component: () => <h1>History test page</h1> } },
    },
  }),
}));
vi.mock('@/hooks/useReducedMotion', () => ({ useReducedMotion: () => true }));
import { AnimatedOutlet } from './AnimatedOutlet';

describe('page-match handoff', () => {
  beforeEach(() => {
    state.path = '/planner';
    state.routeId = '/planner';
    state.matchId = '/planner';
  });

  it('does not freeze the old page when the URL updates before the match', async () => {
    const view = render(<AnimatedOutlet />);
    expect(screen.getByRole('heading', { name: 'Plan test page' })).toBeInTheDocument();
    state.path = '/history';
    view.rerender(<AnimatedOutlet />);
    expect(screen.getByRole('heading', { name: 'Plan test page' })).toBeInTheDocument();
    state.routeId = '/history';
    state.matchId = '/history';
    view.rerender(<AnimatedOutlet />);
    expect(await screen.findByRole('heading', { name: 'History test page' })).toBeInTheDocument();
  });
});
