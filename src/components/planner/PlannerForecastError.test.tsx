import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PlannerForecastError } from './PlannerForecastError';

class FakeIO {
  static instances: FakeIO[] = [];
  target: Element | null = null;
  disconnected = false;
  constructor(
    public callback: IntersectionObserverCallback,
    public options?: IntersectionObserverInit,
  ) {
    FakeIO.instances.push(this);
  }
  observe(target: Element) {
    this.target = target;
  }
  unobserve() {}
  disconnect() {
    this.disconnected = true;
  }
  emit(visible: boolean) {
    act(() => {
      this.callback(
        [
          {
            isIntersecting: visible,
            intersectionRatio: visible ? 1 : 0,
            target: this.target,
          } as unknown as IntersectionObserverEntry,
        ],
        this as unknown as IntersectionObserver,
      );
    });
  }
}

const current = () => FakeIO.instances[FakeIO.instances.length - 1]!;

describe('PlannerForecastError visibility', () => {
  beforeEach(() => {
    FakeIO.instances = [];
    vi.stubGlobal('IntersectionObserver', FakeIO);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.getElementById('bottom-nav')?.remove();
  });

  it('shows only the inline error while it is on screen and the banner otherwise', () => {
    const onRetry = vi.fn();
    const { container, unmount } = render(
      <PlannerForecastError body="Forecast unavailable" onRetry={onRetry} />,
    );
    const observer = current();
    expect(observer.target).toContainElement(screen.getByTestId('planner-error'));

    observer.emit(false);
    expect(screen.getByTestId('planner-error-sticky')).toBeInTheDocument();

    observer.emit(true);
    expect(screen.queryByTestId('planner-error-sticky')).not.toBeInTheDocument();
    expect(screen.getAllByText("Couldn't load the forecast")).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(1);
    expect(container.querySelector('.h-\\[54px\\]')).toHaveClass(
      '[@media(min-height:701px)]:hidden',
    );

    observer.emit(false);
    const banner = screen.getByTestId('planner-error-sticky');
    expect(banner).toHaveTextContent("Couldn't load the forecast");
    expect(banner).toHaveClass('[@media(min-height:701px)]:hidden');
    expect(container.querySelector('.h-\\[54px\\]')).toHaveClass(
      '[@media(min-height:701px)]:hidden',
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Retry' })[1]!);
    expect(onRetry).toHaveBeenCalledTimes(1);

    unmount();
    expect(observer.disconnected).toBe(true);
    expect(screen.queryByTestId('planner-error-sticky')).not.toBeInTheDocument();
  });

  it('excludes the area covered by the bottom tab bar and updates on resize', () => {
    const nav = document.createElement('div');
    nav.id = 'bottom-nav';
    nav.innerHTML = '<div class="nav-dock"></div>';
    document.body.appendChild(nav);
    const dock = nav.firstElementChild!;
    let dockTop = window.innerHeight - 76;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this === dock) return { top: dockTop, bottom: dockTop + 62, height: 62 } as DOMRect;
      return { top: 0, bottom: 0, height: 0 } as DOMRect;
    });

    render(<PlannerForecastError body="Forecast unavailable" onRetry={() => {}} />);
    expect(current().options?.rootMargin).toBe('0px 0px -76px 0px');

    const first = current();
    dockTop = window.innerHeight - 90;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(first.disconnected).toBe(true);
    expect(current().options?.rootMargin).toBe('0px 0px -90px 0px');
  });

  it('keeps the banner when IntersectionObserver is unavailable', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { container } = render(
      <PlannerForecastError body="Forecast unavailable" onRetry={() => {}} />,
    );
    expect(screen.getByTestId('planner-error-sticky')).toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"].h-\\[54px\\]')).not.toBeNull();
  });
});
