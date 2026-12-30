import { beforeEach, describe, expect, it } from 'vitest';
import {
  addScheduledRun,
  completeScheduledRun,
  computeShiftSavingsSummary,
  finishByHorizonHours,
  formatCo2Grams,
  loadScheduledRuns,
  nextDeadlineForTime,
  removeScheduledRun,
} from './cleanSchedule';

describe('cleanSchedule', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('resolves nextDeadlineForTime to today if future, or tomorrow if past', () => {
    // Deadlines are wall-clock times in the device's time zone, so build `now`
    // from local parts: a fixed UTC instant is a different local day far from UTC.
    const now = new Date(2026, 11, 27, 10, 0);
    expect(nextDeadlineForTime('18:00', now)).toEqual(new Date(2026, 11, 27, 18, 0));
    expect(nextDeadlineForTime('07:00', now)).toEqual(new Date(2026, 11, 28, 7, 0));
  });

  it('subtracts load duration when computing finish-by horizon hours', () => {
    const now = new Date('2026-12-27T10:00:00.000Z');
    const deadline = new Date('2026-12-27T18:00:00.000Z'); // 8h away
    expect(finishByHorizonHours(deadline, 2, now)).toBe(6);
    expect(finishByHorizonHours(deadline, 10, now)).toBe(0);
    expect(finishByHorizonHours(null, 2, now)).toBeNull();
  });

  it('adds, deduplicates, completes, and removes scheduled runs with persistence', () => {
    let runs = addScheduledRun([], {
      applianceId: 'dishwasher',
      applianceName: 'Dishwasher',
      startTime: '2026-12-27T14:00:00.000Z',
      endTime: '2026-12-27T16:00:00.000Z',
      durationHours: 2,
      powerKw: 1.5,
      estimatedGramsSaved: 320,
      avgIntensity: 85,
    });
    expect(runs).toHaveLength(1);

    // Duplicate same appliance + start slot is ignored while still scheduled.
    runs = addScheduledRun(runs, {
      applianceId: 'dishwasher',
      applianceName: 'Dishwasher',
      startTime: '2026-12-27T14:00:00.000Z',
      endTime: '2026-12-27T16:00:00.000Z',
      durationHours: 2,
      powerKw: 1.5,
      estimatedGramsSaved: 320,
      avgIntensity: 85,
    });
    expect(runs).toHaveLength(1);

    const id = runs[0]!.id;
    const doneAt = new Date('2026-12-27T16:05:00.000Z');
    runs = completeScheduledRun(runs, id, doneAt);
    expect(loadScheduledRuns()[0]?.status).toBe('completed');

    const summary = computeShiftSavingsSummary(runs, doneAt);
    expect(summary).toEqual({
      completedCount: 1,
      totalGramsSaved: 320,
      weekGramsSaved: 320,
    });

    runs = removeScheduledRun(runs, id);
    expect(runs).toHaveLength(0);
    expect(loadScheduledRuns()).toHaveLength(0);
  });

  it('does not add a second "start now" run while the first is still running', () => {
    const run = {
      applianceId: 'dishwasher',
      applianceName: 'Dishwasher',
      durationHours: 2,
      powerKw: 1.2,
      estimatedGramsSaved: 0,
      avgIntensity: 90,
    };
    let runs = addScheduledRun([], {
      ...run,
      startTime: '2026-12-30T10:00:00.000Z',
      endTime: '2026-12-30T12:00:00.000Z',
    });
    // A second tap a moment later carries a different timestamp.
    runs = addScheduledRun(runs, {
      ...run,
      startTime: '2026-12-30T10:00:01.250Z',
      endTime: '2026-12-30T12:00:01.250Z',
    });
    expect(runs).toHaveLength(1);

    // Another appliance, or the same one after the first run has ended, still adds.
    runs = addScheduledRun(runs, {
      ...run,
      applianceId: 'washer',
      applianceName: 'Washing machine',
      startTime: '2026-12-30T10:00:02.000Z',
      endTime: '2026-12-30T12:00:02.000Z',
    });
    runs = addScheduledRun(runs, {
      ...run,
      startTime: '2026-12-30T12:00:00.000Z',
      endTime: '2026-12-30T14:00:00.000Z',
    });
    expect(runs).toHaveLength(3);
  });

  it('formats CO2 grams and kilograms cleanly', () => {
    expect(formatCo2Grams(450)).toBe('450 g CO₂');
    expect(formatCo2Grams(1460)).toBe('1.5 kg CO₂');
  });
});
