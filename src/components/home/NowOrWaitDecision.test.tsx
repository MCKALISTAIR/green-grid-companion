import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TestRouter } from '@/test/TestRouter';
import { NowOrWaitDecision } from './NowOrWaitDecision';
import type { ForecastData } from '@/lib/carbonApi';
import { cleanWindowReminderId } from '@/lib/notificationIds';

const mockSchedule = vi.fn().mockResolvedValue(undefined);
const mockCancel = vi.fn().mockResolvedValue(undefined);
const mockGetPending = vi.fn().mockResolvedValue({ notifications: [] });
const mockRequestPermissions = vi.fn().mockResolvedValue({ display: 'granted' });

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    schedule: (...args: unknown[]) => mockSchedule(...args),
    cancel: (...args: unknown[]) => mockCancel(...args),
    getPending: () => mockGetPending(),
    requestPermissions: () => mockRequestPermissions(),
  },
}));

vi.mock('@/hooks/useHaptics', () => ({
  useHaptics: () => ({
    impactLight: vi.fn().mockResolvedValue(undefined),
    notification: vi.fn().mockResolvedValue(undefined),
  }),
}));

describe('NowOrWaitDecision', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetPending.mockResolvedValue({ notifications: [] });
  });

  const HALF_HOUR_MS = 30 * 60_000;
  /** Start of the current half hour: the live reading's slot. */
  const slotStartMs = Math.floor(Date.now() / HALF_HOUR_MS) * HALF_HOUR_MS;

  /** Half-hour slots from the current half hour, one value per slot. */
  function forecastFrom(values: number[]): ForecastData[] {
    return values.map((value, i) => {
      const from = new Date(slotStartMs + i * HALF_HOUR_MS);
      return {
        from: from.toISOString(),
        to: new Date(from.getTime() + HALF_HOUR_MS).toISOString(),
        intensity: { forecast: value, index: 'moderate' },
      };
    });
  }

  const flat = (n: number, value: number) => Array.from({ length: n }, () => value);

  // 250 for the next 3 hours, then a much cleaner 4-hour stretch: the card says wait.
  const waitForecast = forecastFrom([...flat(6, 250), ...flat(8, 60), ...flat(34, 260)]);
  /** The best 3-hour window starts with the cleaner stretch, 6 slots in. */
  const windowStart = new Date(slotStartMs + 6 * HALF_HOUR_MS);

  function renderDecision() {
    render(
      <TestRouter>
        <NowOrWaitDecision
          intensity={250}
          forecast={waitForecast}
          lastUpdated={new Date(slotStartMs).toISOString()}
        />
      </TestRouter>,
    );
  }

  it('renders "Remind me" button when action is to wait', async () => {
    renderDecision();

    const remindBtn = await screen.findByRole('button', { name: /Remind me/i });
    expect(remindBtn).toBeInTheDocument();
  });

  it('schedules notification on click', async () => {
    const user = userEvent.setup();
    renderDecision();

    await user.click(await screen.findByRole('button', { name: /Remind me/i }));

    await waitFor(() => {
      expect(mockRequestPermissions).toHaveBeenCalled();
      expect(mockSchedule).toHaveBeenCalledWith({
        notifications: [expect.objectContaining({ id: cleanWindowReminderId(windowStart) })],
      });
    });
  });

  it('shows a reminder already set for this window (e.g. from Planner) as set', async () => {
    mockGetPending.mockResolvedValue({
      notifications: [{ id: cleanWindowReminderId(windowStart) }],
    });
    renderDecision();

    expect(await screen.findByRole('button', { name: /Cancel reminder/i })).toBeInTheDocument();
  });

  it('cancels scheduled reminder on second click', async () => {
    const user = userEvent.setup();
    renderDecision();

    await user.click(await screen.findByRole('button', { name: /Remind me/i }));
    await waitFor(() => {
      expect(mockSchedule).toHaveBeenCalled();
    });

    await user.click(await screen.findByRole('button', { name: /Cancel reminder/i }));
    await waitFor(() => {
      expect(mockCancel).toHaveBeenCalled();
    });
  });
});
