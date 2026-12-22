import { expect, mock, test } from "bun:test";

mock.module("@react-native-async-storage/async-storage", () => ({
  default: { getItem: async () => null, setItem: async () => {} },
}));

const { GB_AREA, cancelReminder, chooseArea, getSaved, migrate, removePlace, setReminder } = await import("./store");

const leeds = { regionId: 5, regionName: "Yorkshire", postcode: "LS1" };
const london = { regionId: 13, regionName: "London", postcode: "EC1A" };

test("an earlier version's saved area and single reminder carry over", () => {
  const next = migrate(
    { area: leeds, appliance: "dishwasher", reminder: { at: "2026-12-23T02:00:00.000Z", applianceName: "Dishwasher" } },
    getSaved(),
  );
  expect(next.places).toEqual([leeds]);
  expect(next.welcomed).toBe(true);
  expect(next.reminders).toEqual([{ id: "legacy", at: "2026-12-23T02:00:00.000Z", applianceName: "Dishwasher" }]);
});

test("a reminder for one appliance leaves the others in place", () => {
  const dish = { id: "dishwasher", at: "2026-12-23T02:00:00.000Z", applianceName: "Dishwasher" };
  const car = { id: "charge", at: "2026-12-23T01:00:00.000Z", applianceName: "Full car charge" };
  setReminder(dish);
  setReminder(car);
  expect(getSaved().reminders).toEqual([dish, car]);
  const later = { ...dish, at: "2026-12-23T03:00:00.000Z" };
  const undo = setReminder(later);
  expect(getSaved().reminders).toEqual([car, later]);
  undo();
  expect(getSaved().reminders).toEqual([dish, car]);
  cancelReminder("charge");
  expect(getSaved().reminders).toEqual([dish]);
});

test("choosing an area saves it once, and removing the one on show falls back to Great Britain", () => {
  chooseArea(leeds);
  chooseArea(london);
  chooseArea(leeds);
  expect(getSaved().places).toEqual([leeds, london]);
  expect(getSaved().area).toEqual(leeds);
  const undo = removePlace(leeds);
  expect(getSaved().places).toEqual([london]);
  expect(getSaved().area).toEqual(GB_AREA);
  undo();
  expect(getSaved().area).toEqual(leeds);
  chooseArea(GB_AREA);
  expect(getSaved().places).toEqual([leeds, london]);
});
