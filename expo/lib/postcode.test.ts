import { expect, test } from "bun:test";

import { checkPostcode, lookupProblem } from "./postcode";

test("keeps only the outward code, however the postcode is typed", () => {
  for (const [typed, outward] of [["ls1", "LS1"], ["LS1 4AP", "LS1"], ["sw1a1aa", "SW1A"], [" eh1-1yz ", "EH1"], ["M1 1AE", "M1"], ["EC1A", "EC1A"]] as const) {
    expect(checkPostcode(typed)).toEqual({ ok: true, outward });
  }
});

test("refuses places that are not on the GB grid", () => {
  for (const typed of ["BT1 5GS", "GY1", "JE2 3AB", "IM1", "BFPO 12"]) {
    const result = checkPostcode(typed);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problem).toContain("on the Great Britain grid");
  }
});

test("refuses text that is not a postcode", () => {
  for (const typed of ["", "Leeds", "LS", "12345"]) expect(checkPostcode(typed).ok).toBe(false);
});

test("an unknown postcode is not blamed on the connection", () => {
  expect(lookupProblem({ status: 404 }, "ZZ9")).toContain("No grid region was found for ZZ9");
  expect(lookupProblem({ status: 502 }, "LS1")).toContain("isn't responding");
  expect(lookupProblem(new TypeError("Network request failed"), "LS1")).toContain("Check your connection");
});
