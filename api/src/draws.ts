// Pure checks for a named Secret Santa draw. The API rejects a save that fails
// these, before it replaces any stored pairs.

export type AssignmentInput = { giver_id?: unknown; recipient_id?: unknown };
export type ExclusionInput = { person_a?: unknown; person_b?: unknown };

export type StoredAssignment = { giver_id: string; recipient_id: string };
export type StoredExclusion = { person_a: string; person_b: string };

const asId = (v: unknown) => (typeof v === "string" ? v.trim() : "");

// SQLite's default text order. person_a / person_b are stored in this order.
export function orderedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export function normalizeExclusions(exclusions: StoredExclusion[]): StoredExclusion[] {
  const seen = new Set<string>();
  const out: StoredExclusion[] = [];
  for (const e of exclusions) {
    const [person_a, person_b] = orderedPair(e.person_a, e.person_b);
    const key = `${person_a}\0${person_b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ person_a, person_b });
  }
  return out;
}

// Returns an error message, or null when the draw is a full one-to-one loop
// and no excluded pair is assigned in either direction.
export function validateDraw(
  assignments: AssignmentInput[],
  exclusions: ExclusionInput[],
  names: ReadonlyMap<string, string>,
): string | null {
  const who = (id: string) => names.get(id) || "Someone";
  if (assignments.length < 2) return "A draw needs at least two people.";

  const giverToRecipient = new Map<string, string>();
  const recipients = new Set<string>();

  for (const raw of assignments) {
    const giver = asId(raw.giver_id);
    const recipient = asId(raw.recipient_id);
    if (!giver || !recipient) return "Every row needs a giver and a recipient.";
    if (!names.has(giver) || !names.has(recipient)) return "Every person has to be on the roster.";
    if (giver === recipient) return `${who(giver)} can't draw themself.`;
    if (giverToRecipient.has(giver)) return `${who(giver)} is giving more than once.`;
    if (recipients.has(recipient)) return `${who(recipient)} is receiving more than once.`;
    giverToRecipient.set(giver, recipient);
    recipients.add(recipient);
  }

  for (const id of giverToRecipient.keys()) {
    if (!recipients.has(id)) return `${who(id)} gives a gift but doesn't receive one.`;
  }
  for (const id of recipients) {
    if (!giverToRecipient.has(id)) return `${who(id)} receives a gift but doesn't give one.`;
  }

  const excluded = new Set<string>();
  for (const raw of exclusions) {
    const a = asId(raw.person_a);
    const b = asId(raw.person_b);
    if (!a || !b) return "An excluded pair needs two people.";
    if (!names.has(a) || !names.has(b)) return "Excluded people have to be on the roster.";
    if (a === b) return `${who(a)} can't be excluded from themself.`;
    const [x, y] = orderedPair(a, b);
    excluded.add(`${x}\0${y}`);
  }

  for (const [giver, recipient] of giverToRecipient) {
    const [x, y] = orderedPair(giver, recipient);
    if (excluded.has(`${x}\0${y}`)) return `${who(giver)} and ${who(recipient)} can't draw each other.`;
  }
  return null;
}
