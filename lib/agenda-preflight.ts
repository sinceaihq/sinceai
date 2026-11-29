/**
 * Agenda conflict preflight (platform #514, "scheduling quality improvement from
 * 2026 feedback"). Run it on a schedule before it is published:
 *
 *   const report = preflightAgenda(SCHEDULE, { approved: APPROVED_OVERLAPS });
 *
 * It warns, it never forbids: parallel optional sessions are normal, and an
 * organiser can approve a reasoned exception. What it looks for:
 *
 *   - conflict    two REQUIRED sessions for the same audience overlap, so someone
 *                 in that audience cannot attend both (the 2026 feedback: partner
 *                 introductions that overlapped);
 *   - room        two sessions overlap in the same room;
 *   - transition  one audience has two sessions back to back in different venues
 *                 with less than `minTransitionMinutes` between them;
 *   - optional    a required session overlaps an optional one for the same audience
 *                 (a notice: people should know they are choosing).
 *
 * "Session" means kind "session", or a milestone with an end (an opening
 * ceremony, a keynote, the finals). Deadlines, meals, moves, notes and untimed
 * milestones are points or windows people drop into and never clash. A session
 * with no end cannot be checked: it is listed in `unchecked`, never silently
 * dropped. A session is optional
 * when it is a workshop (tag "Workshop") or listed in `optionalIds`. A session is
 * drop-in when it happens in the app (done at your own pace, from anywhere), is a
 * "Company Q&A" (people come and go), or is listed in `dropInIds`: drop-ins can
 * still clash over a room, but never over someone's time.
 *
 * Pure: no clock, no I/O, so the same input always gives the same report.
 */
import type { Audience, ScheduleItem } from "./hackathon-2026/types";

export type PreflightKind = "conflict" | "room" | "transition" | "optional";

export interface PreflightFinding {
  kind: PreflightKind;
  /** The two schedule item ids, in start order. */
  ids: readonly [string, string];
  /** The audiences affected (empty for a room clash between different audiences). */
  audiences: readonly Audience[];
  /** One readable sentence for the organiser. */
  message: string;
  /** Set when an organiser approved this overlap. */
  approval?: ApprovedOverlap;
}

export interface ApprovedOverlap {
  /** The finding this approves: approving a time overlap never approves a room clash. */
  kind: PreflightKind;
  ids: readonly [string, string];
  /** Why the overlap is intended, in a sentence. */
  reason: string;
  /** Who approved it, by role (never a private address). */
  approvedBy: string;
}

export interface PreflightOptions {
  /** Organiser-approved exceptions; they stay in the report, marked approved. */
  approved?: readonly ApprovedOverlap[];
  /** Sessions that are optional although they are not tagged "Workshop". */
  optionalIds?: readonly string[];
  /** Sessions people drop in and out of, besides app windows and Company Q&A. */
  dropInIds?: readonly string[];
  /** Minimum minutes between sessions in different venues for the same audience. Default 10. */
  minTransitionMinutes?: number;
}

export interface PreflightReport {
  findings: readonly PreflightFinding[];
  /** Unapproved conflicts and room clashes: these should block publishing. */
  blocking: readonly PreflightFinding[];
  /** Sessions with no end time, which could not be checked: give them an end. */
  unchecked: readonly string[];
}

const MINUTE = 60_000;

interface Span {
  item: ScheduleItem;
  start: number;
  end: number;
  optional: boolean;
  dropIn: boolean;
}

const isTimedEvent = (item: ScheduleItem) =>
  !item.allDay && (item.kind === "session" || (item.kind === "milestone" && !!item.end));

function toSpan(item: ScheduleItem, optionalIds: ReadonlySet<string>, dropInIds: ReadonlySet<string>): Span | null {
  if (!isTimedEvent(item) || !item.end) return null;
  const start = Date.parse(item.start);
  const end = Date.parse(item.end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return {
    item,
    start,
    end,
    optional: item.tag === "Workshop" || optionalIds.has(item.id),
    dropIn: item.place === "app" || item.tag === "Company Q&A" || dropInIds.has(item.id),
  };
}

const pairKey = (kind: PreflightKind, a: string, b: string) => `${kind}:${a < b ? `${a}|${b}` : `${b}|${a}`}`;
const UNDECIDED_ROOM = /\b(tbc|tba|to be (confirmed|announced)|pending)\b/i;
/**
 * A room is only known when the item names one. "EduCity" with no detail, or a
 * room still to be confirmed, is not a room: two such items never clash.
 */
const roomOf = (i: ScheduleItem) =>
  i.place === "app" || !i.placeDetail || UNDECIDED_ROOM.test(i.placeDetail) ? null : `${i.place}::${i.placeDetail.trim().toLowerCase()}`;
const when = (ms: number) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Helsinki" }).format(ms);
const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function preflightAgenda(items: readonly ScheduleItem[], options: PreflightOptions = {}): PreflightReport {
  const optionalIds = new Set(options.optionalIds ?? []);
  const dropInIds = new Set(options.dropInIds ?? []);
  const minGap = (options.minTransitionMinutes ?? 10) * MINUTE;
  const approvals = new Map((options.approved ?? []).map((a) => [pairKey(a.kind, a.ids[0], a.ids[1]), a]));
  const unchecked = items.filter((i) => isTimedEvent(i) && !i.end).map((i) => i.id).sort(byId);
  const spans = items
    .map((i) => toSpan(i, optionalIds, dropInIds))
    .filter((s): s is Span => s !== null)
    .sort((a, b) => a.start - b.start || byId(a.item.id, b.item.id));

  const findings: PreflightFinding[] = [];
  const add = (kind: PreflightKind, a: Span, b: Span, audiences: readonly Audience[], message: string) => {
    findings.push({ kind, ids: [a.item.id, b.item.id], audiences, message, approval: approvals.get(pairKey(kind, a.item.id, b.item.id)) });
  };

  for (let i = 0; i < spans.length; i++) {
    for (let j = i + 1; j < spans.length; j++) {
      const a = spans[i];
      const b = spans[j];
      const shared = a.item.audiences.filter((x) => b.item.audiences.includes(x));
      const timed = !a.dropIn && !b.dropIn;
      const pair = `${a.item.title} (${when(a.start)}–${when(a.end).slice(-5)}) and ${b.item.title} (${when(b.start)}–${when(b.end).slice(-5)})`;

      // Spans are sorted by start: once b starts after a ends, so do all later ones.
      if (b.start >= a.end) break;
      const room = roomOf(a.item);
      if (room && room === roomOf(b.item)) add("room", a, b, shared, `${pair} are in the same room at the same time.`);
      if (!shared.length || !timed) continue;
      if (!a.optional && !b.optional) {
        add("conflict", a, b, shared, `${pair} overlap for ${shared.join(", ")}: nobody in that audience can attend both.`);
      } else if (a.optional !== b.optional) {
        add("optional", a, b, shared, `${pair} overlap for ${shared.join(", ")}; the optional one competes with a required one.`);
      }
    }
  }

  // Transitions: for each audience, only between one timed session and the next.
  const audiences = [...new Set(spans.flatMap((x) => x.item.audiences))].sort(byId);
  const seen = new Set<string>();
  for (const audience of audiences) {
    const mine = spans.filter((x) => !x.dropIn && x.item.audiences.includes(audience));
    for (let k = 1; k < mine.length; k++) {
      const a = mine[k - 1];
      const b = mine[k];
      const gap = b.start - a.end;
      if (gap < 0 || gap >= minGap || a.item.place === b.item.place) continue;
      const key = `${a.item.id}|${b.item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const shared = a.item.audiences.filter((x) => b.item.audiences.includes(x));
      add(
        "transition",
        a,
        b,
        shared,
        `${a.item.title} (ends ${when(a.end)}) and ${b.item.title} (starts ${when(b.start)}) leave ${Math.round(gap / MINUTE)} min to move between ${a.item.place} and ${b.item.place}.`,
      );
    }
  }

  const blocking = findings.filter((f) => (f.kind === "conflict" || f.kind === "room") && !f.approval);
  return { findings, blocking, unchecked };
}
