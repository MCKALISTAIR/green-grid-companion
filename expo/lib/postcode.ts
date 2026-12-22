// Checks a typed postcode before it is looked up, and words what went wrong. Pure, so bun can test it.
import { failureKind } from "./gridStatus";

const POSTCODE = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})?$/;

export type PostcodeCheck = { ok: true; outward: string } | { ok: false; problem: string };

/**
 * Taken as typed: any case, with or without the space or stray punctuation.
 * Only the outward code ("LS1" of "LS1 4AP") is kept: it is all a grid region needs.
 * Places with postcodes that are not on the GB grid are refused, never matched to a GB region.
 */
export function checkPostcode(input: string): PostcodeCheck {
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^BT\d/.test(clean)) return off("Northern Ireland isn't");
  if (/^(GY|JE)\d/.test(clean)) return off("The Channel Islands aren't");
  if (/^IM\d/.test(clean)) return off("The Isle of Man isn't");
  if (/^BFPO\d/.test(clean)) return off("BFPO addresses aren't");
  const outward = POSTCODE.exec(clean)?.[1];
  if (!outward) return { ok: false, problem: "Enter a GB postcode, such as EH1 or SW1A 1AA." };
  return { ok: true, outward };
}

function off(place: string): PostcodeCheck {
  return { ok: false, problem: `${place} on the Great Britain grid, so there's no reading for that postcode.` };
}

/** Why a lookup failed, in words that match the cause: unknown postcode, NESO outage or no connection. */
export function lookupProblem(error: unknown, outward: string): string {
  const status = typeof error === "object" && error !== null && "status" in error ? (error as { status: unknown }).status : undefined;
  if (status === 400 || status === 404) return `No grid region was found for ${outward}. Check it, or enter your full postcode.`;
  const kind = failureKind(error);
  if (kind === "outage") return "The grid data service isn't responding right now, so we couldn't look that postcode up. Try again in a few minutes.";
  if (kind === "connection") return "Couldn't look that postcode up. Check your connection and try again.";
  return "Couldn't look that postcode up. Try again in a moment.";
}

/** Why "Use my location" could not find an area, once the phone gave a position. */
export function positionProblem(error: unknown): string {
  const status = typeof error === "object" && error !== null && "status" in error ? (error as { status: unknown }).status : undefined;
  if (status === 400) return "Your location isn't on the Great Britain grid, so there's no reading for it.";
  if (status === 404) return "Your location looks to be outside Great Britain, so there's no reading for it. Enter a GB postcode instead.";
  const kind = failureKind(error);
  if (kind === "connection") return "Couldn't find your area. Check your connection and try again.";
  return "Couldn't find your area just now. Try again in a moment, or enter a postcode instead.";
}
