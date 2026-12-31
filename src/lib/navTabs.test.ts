import { describe, expect, it } from 'vitest';
import { getNavSlideDirection, MAIN_TAB_PATHS } from './navTabs';

describe('getNavSlideDirection', () => {
  it('matches bottom-nav order', () => {
    expect([...MAIN_TAB_PATHS]).toEqual(['/', '/planner', '/regions']);
  });

  it('slides right when moving toward later tabs', () => {
    expect(getNavSlideDirection('/', '/planner')).toBe('right');
    expect(getNavSlideDirection('/planner', '/regions')).toBe('right');
  });

  it('slides left when moving toward earlier tabs', () => {
    expect(getNavSlideDirection('/regions', '/planner')).toBe('left');
    expect(getNavSlideDirection('/regions', '/')).toBe('left');
  });

  it('fades for secondary routes and same-path', () => {
    expect(getNavSlideDirection('/planner', '/history')).toBe('fade');
    expect(getNavSlideDirection('/regions', '/settings')).toBe('fade');
    expect(getNavSlideDirection('/settings', '/help')).toBe('fade');
    expect(getNavSlideDirection('/help', '/glossary')).toBe('fade');
    expect(getNavSlideDirection('/planner', '/planner')).toBe('fade');
  });
});
