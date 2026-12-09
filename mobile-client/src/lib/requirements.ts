// src/lib/requirements.ts
// What an idea takes (#13), and the gear you have (#14).
//
// Three kinds, on an idea's `requirements` (activities.requirements):
//   need   gear you have to have: the builder skips the idea when you've said
//          you don't (Settings › Planning › Things we have). Gear the place
//          rents out (activities.rentals) never skips it: "Kayak (rentals there)"
//   bring  a note: "Bring a blanket"
//   book   a note: "Book tickets ahead"
// Explore and search still show every idea (you might borrow one), tagged
// "Needs a kayak" when you don't have it.
//
// Your gear (user_preferences.gear) is one answer per item: have it, don't,
// or not asked yet. Nothing is skipped for gear you haven't been asked about
// (no guessing): the builder asks once, when a suggestion needs it. Planning
// uses yours and your partner's together (planning_gear()). Keep this list in step with the
// database's (supabase/migrations/20261209020000_requirements.sql) and the
// import's (scripts/import-ideas.mjs).

import type {ComponentProps} from "react";
import type Ionicons from "@expo/vector-icons/Ionicons";

type IconName = ComponentProps<typeof Ionicons>["name"];

export type RequirementKind = "need" | "bring" | "book";

export type Requirement =
  | "CAR" | "BIKE" | "BOAT" | "SKATES" | "SKIS" | "CAMPING_GEAR" | "HAMMOCK"
  | "BLANKET" | "WARM_LAYERS" | "SWIMSUIT" | "FLASHLIGHT" | "CASH"
  | "TICKETS" | "RESERVATION";

export type Gear = Extract<Requirement, "CAR" | "BIKE" | "BOAT" | "SKATES" | "SKIS" | "CAMPING_GEAR" | "HAMMOCK">;

export const REQUIREMENTS: {
  value: Requirement;
  kind: RequirementKind;
  /** The chip ("Car", "Warm layers") */
  label: string;
  /** In a sentence: "Needs a car", "Bring warm layers", "Book tickets ahead" */
  phrase: string;
  /** "a car" (for "Do you have a car?") */
  noun: string;
  icon: IconName;
}[] = [
  // Gear you need (own it, or the place rents it)
  {value: "CAR", kind: "need", label: "Car", phrase: "Needs a car", noun: "a car", icon: "car-outline"},
  {value: "BIKE", kind: "need", label: "Bike", phrase: "Needs bikes", noun: "bikes", icon: "bicycle-outline"},
  {value: "BOAT", kind: "need", label: "Kayak or paddleboard", phrase: "Needs a kayak or paddleboard", noun: "a kayak or paddleboard", icon: "boat-outline"},
  {value: "SKATES", kind: "need", label: "Skates", phrase: "Needs skates", noun: "skates", icon: "snow-outline"},
  {value: "SKIS", kind: "need", label: "Skis or snowboard", phrase: "Needs skis or a snowboard", noun: "skis or a snowboard", icon: "snow-outline"},
  {value: "CAMPING_GEAR", kind: "need", label: "Camping gear", phrase: "Needs camping gear", noun: "camping gear", icon: "bonfire-outline"},
  {value: "HAMMOCK", kind: "need", label: "Hammock", phrase: "Needs a hammock", noun: "a hammock", icon: "leaf-outline"},
  // Things to bring
  {value: "BLANKET", kind: "bring", label: "Blanket", phrase: "Bring a blanket", noun: "a blanket", icon: "bed-outline"},
  {value: "WARM_LAYERS", kind: "bring", label: "Warm layers", phrase: "Bring warm layers", noun: "warm layers", icon: "shirt-outline"},
  {value: "SWIMSUIT", kind: "bring", label: "Swimsuit", phrase: "Bring a swimsuit", noun: "a swimsuit", icon: "water-outline"},
  {value: "FLASHLIGHT", kind: "bring", label: "Flashlight", phrase: "Bring a flashlight", noun: "a flashlight", icon: "flashlight-outline"},
  {value: "CASH", kind: "bring", label: "Cash", phrase: "Bring cash", noun: "cash", icon: "cash-outline"},
  // Booking ahead
  {value: "TICKETS", kind: "book", label: "Tickets", phrase: "Get tickets ahead", noun: "tickets", icon: "ticket-outline"},
  {value: "RESERVATION", kind: "book", label: "Reservation", phrase: "Reserve ahead", noun: "a reservation", icon: "calendar-outline"},
];

const BY_VALUE = new Map(REQUIREMENTS.map((r) => [r.value, r]));
export const requirementInfo = (value: string) => BY_VALUE.get(value as Requirement) ?? null;

export const GEAR = REQUIREMENTS.filter((r) => r.kind === "need").map((r) => r.value as Gear);
export const isGear = (value: string): value is Gear => GEAR.includes(value as Gear);

/** An idea's requirements, sorted into the three kinds (unknown values left out) */
export function requirementsOf(idea: {requirements?: string[] | null; rentals?: string[] | null}) {
  const set = new Set(idea.requirements ?? []);
  const rentals = new Set(idea.rentals ?? []);
  const of = (kind: RequirementKind) => REQUIREMENTS.filter((r) => r.kind === kind && set.has(r.value));
  return {
    /** Gear, each with whether the place rents it */
    need: of("need").map((r) => ({...r, rentable: rentals.has(r.value)})),
    bring: of("bring"),
    book: of("book"),
  };
}

/**
 * What you've said about each piece of gear (user_preferences.gear): true you
 * have it, false you don't, missing: not asked yet. Answering about a car
 * says nothing about a kayak
 */
export type GearAnswers = Partial<Record<Gear, boolean>>;

/** Yours and your partner's, for planning together: either of you having it is enough */
export function combineGear(mine: GearAnswers | null, partner: GearAnswers | null): GearAnswers {
  const out: GearAnswers = {};
  for (const item of GEAR) {
    const a = mine?.[item];
    const b = partner?.[item];
    if (a === true || b === true) out[item] = true;
    else if (a === false || b === false) out[item] = false;
  }
  return out;
}

/** Gear an idea needs that isn't rented there */
const neededGear = (idea: {requirements?: string[] | null; rentals?: string[] | null}): Gear[] => {
  const rentals = new Set(idea.rentals ?? []);
  return (idea.requirements ?? []).filter((r): r is Gear => isGear(r) && !rentals.has(r));
};

/** Gear an idea needs that you've said you don't have (the builder skips it) */
export const missingGear = (idea: {requirements?: string[] | null; rentals?: string[] | null}, gear: GearAnswers) =>
  neededGear(idea).filter((item) => gear[item] === false);

/** Gear an idea needs that you haven't been asked about yet (the builder asks) */
export const unaskedGear = (idea: {requirements?: string[] | null; rentals?: string[] | null}, gear: GearAnswers) =>
  neededGear(idea).filter((item) => gear[item] === undefined);

/** Gear an idea needs that you don't have, or haven't said: its "Needs a kayak" tag */
export const gearToMention = (idea: {requirements?: string[] | null; rentals?: string[] | null}, gear: GearAnswers) =>
  neededGear(idea).filter((item) => gear[item] !== true);
