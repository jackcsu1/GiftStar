import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeExclusions, validateDraw, type AssignmentInput, type ExclusionInput } from "../src/draws.ts";

const names = new Map([
  ["chelsea", "Chelsea"],
  ["allison", "Allison"],
  ["britt", "Britt"],
  ["matt", "Matt"],
  ["roger", "Roger"],
]);

const secretSanta: AssignmentInput[] = [
  { giver_id: "chelsea", recipient_id: "allison" },
  { giver_id: "britt", recipient_id: "matt" },
  { giver_id: "roger", recipient_id: "chelsea" },
  { giver_id: "allison", recipient_id: "britt" },
  { giver_id: "matt", recipient_id: "roger" },
];

const exclusions: ExclusionInput[] = [
  { person_a: "chelsea", person_b: "britt" },
  { person_a: "matt", person_b: "allison" },
];

test("the 2026 name drawing passes, including exclusions stored in either direction", () => {
  assert.equal(validateDraw(secretSanta, exclusions, names), null);
  assert.equal(
    validateDraw(
      secretSanta,
      [
        { person_a: "britt", person_b: "chelsea" },
        { person_a: "allison", person_b: "matt" },
      ],
      names,
    ),
    null,
  );
});

test("rejects drawing yourself", () => {
  const bad = secretSanta.map((a) => (a.giver_id === "matt" ? { giver_id: "matt", recipient_id: "matt" } : a));
  assert.equal(validateDraw(bad, [], names), "Matt can't draw themself.");
});

test("rejects a person giving or receiving twice", () => {
  const doubleGive = [
    { giver_id: "chelsea", recipient_id: "allison" },
    { giver_id: "chelsea", recipient_id: "britt" },
    { giver_id: "allison", recipient_id: "chelsea" },
  ];
  assert.equal(validateDraw(doubleGive, [], names), "Chelsea is giving more than once.");

  const doubleReceive = [
    { giver_id: "chelsea", recipient_id: "allison" },
    { giver_id: "britt", recipient_id: "allison" },
    { giver_id: "allison", recipient_id: "britt" },
  ];
  assert.equal(validateDraw(doubleReceive, [], names), "Allison is receiving more than once.");
});

test("rejects a draw that is not a closed loop", () => {
  assert.match(
    validateDraw(
      [
        { giver_id: "chelsea", recipient_id: "allison" },
        { giver_id: "allison", recipient_id: "britt" },
      ],
      [],
      names,
    ) || "",
    /doesn't (give|receive)/,
  );
});

test("excluded pairs are blocked in either direction", () => {
  const swapped = [
    { giver_id: "chelsea", recipient_id: "britt" },
    { giver_id: "britt", recipient_id: "allison" },
    { giver_id: "allison", recipient_id: "roger" },
    { giver_id: "roger", recipient_id: "matt" },
    { giver_id: "matt", recipient_id: "chelsea" },
  ];
  assert.equal(validateDraw(swapped, exclusions, names), "Chelsea and Britt can't draw each other.");

  const reverse = [
    { giver_id: "matt", recipient_id: "allison" },
    { giver_id: "allison", recipient_id: "britt" },
    { giver_id: "britt", recipient_id: "roger" },
    { giver_id: "roger", recipient_id: "chelsea" },
    { giver_id: "chelsea", recipient_id: "matt" },
  ];
  assert.equal(validateDraw(reverse, [{ person_a: "allison", person_b: "matt" }], names), "Matt and Allison can't draw each other.");
});

test("exclusions normalize either direction into one stored pair", () => {
  assert.deepEqual(
    normalizeExclusions([
      { person_a: "britt", person_b: "chelsea" },
      { person_a: "chelsea", person_b: "britt" },
    ]),
    [{ person_a: "britt", person_b: "chelsea" }],
  );
});
