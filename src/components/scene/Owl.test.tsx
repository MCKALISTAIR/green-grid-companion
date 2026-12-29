import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Owl } from './Owl';

function renderOwl() {
  return render(
    <svg>
      <Owl treeX={0} treeY={0} />
    </svg>,
  );
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
}

describe('Owl hoot', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('hoots for a second when online', () => {
    renderOwl();
    advance(5000);
    expect(screen.getByText('Hoot!')).toBeInTheDocument();
    advance(1000);
    expect(screen.queryByText('Hoot!')).not.toBeInTheDocument();
  });

  it('never hoots offline', () => {
    setOnline(false);
    renderOwl();
    advance(20_000);
    expect(screen.queryByText('Hoot!')).not.toBeInTheDocument();
  });

  it('goes quiet when the connection drops mid-hoot, and hoots again once back', () => {
    renderOwl();
    advance(5000);
    setOnline(false);
    expect(screen.queryByText('Hoot!')).not.toBeInTheDocument();
    setOnline(true);
    expect(screen.queryByText('Hoot!')).not.toBeInTheDocument();
    advance(5000);
    expect(screen.getByText('Hoot!')).toBeInTheDocument();
  });

  it('leaves no hoot timers running after it unmounts', () => {
    const started = vi.spyOn(globalThis, 'setInterval');
    const cleared = vi.spyOn(globalThis, 'clearInterval');
    const { unmount } = renderOwl();
    const hootTimers = started.mock.results.filter((_, i) => started.mock.calls[i]?.[1] === 5000);
    expect(hootTimers).toHaveLength(1);
    unmount();
    expect(cleared).toHaveBeenCalledWith(hootTimers[0]?.value);
  });
});
