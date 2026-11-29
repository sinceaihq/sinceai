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
 * "Session" means kind "session"; milestones, deadlines, meals, moves and notes
 * are points or windows people drop into and never clash. A session is optional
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
}

const MINUTE = 60_000;

interface Span {
  item: ScheduleItem;
  start: number;
  end: number;
  optional: boolean;
  dropIn: boolean;
}

function toSpan(item: ScheduleItem, optionalIds: ReadonlySet<string>, dropInIds: ReadonlySet<string>): Span | null {
  if (item.kind !== "session" || item.allDay || !item.end) return null;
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

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const roomOf = (i: ScheduleItem) => (i.place === "app" ? null : `${i.place}::${i.placeDetail ?? ""}`);
const hhmm = (ms: number) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Helsinki" }).format(ms);

export function preflightAgenda(items: readonly ScheduleItem[], options: PreflightOptions = {}): PreflightReport {
  const optionalIds = new Set(options.optionalIds ?? []);
  const dropInIds = new Set(options.dropInIds ?? []);
  const minGap = (options.minTransitionMinutes ?? 10) * MINUTE;
  const approvals = new Map((options.approved ?? []).map((a) => [pairKey(a.ids[0], a.ids[1]), a]));
  const spans = items
    .map((i) => toSpan(i, optionalIds, dropInIds))
    .filter((s): s is Span => s !== null)
    .sort((a, b) => a.start - b.start || a.item.id.localeCompare(b.item.id));

  const findings: PreflightFinding[] = [];
  const add = (kind: PreflightKind, a: Span, b: Span, audiences: readonly Audience[], message: string) => {
    findings.push({ kind, ids: [a.item.id, b.item.id], audiences, message, approval: approvals.get(pairKey(a.item.id, b.item.id)) });
  };

  for (let i = 0; i < spans.length; i++) {
    for (let j = i + 1; j < spans.length; j++) {
      const a = spans[i];
      const b = spans[j];
      const shared = a.item.audiences.filter((x) => b.item.audiences.includes(x));
      const timed = !a.dropIn && !b.dropIn;
      const when = `${a.item.title} (${hhmm(a.start)}–${hhmm(a.end)}) and ${b.item.title} (${hhmm(b.start)}–${hhmm(b.end)})`;

      if (b.start < a.end) {
        const room = roomOf(a.item);
        if (room && room === roomOf(b.item)) add("room", a, b, shared, `${when} are in the same room at the same time.`);
        if (shared.length && timed) {
          if (!a.optional && !b.optional) {
            add("conflict", a, b, shared, `${when} overlap for ${shared.join(", ")}: nobody in that audience can attend both.`);
          } else if (a.optional !== b.optional) {
            add("optional", a, b, shared, `${when} overlap for ${shared.join(", ")}; the optional one competes with a required one.`);
          }
        }
        continue;
      }

      // b starts at or after a ends: check the transition for every shared audience.
      const gap = b.start - a.end;
      if (shared.length && timed && gap < minGap && a.item.place !== b.item.place) {
        add("transition", a, b, shared, `${when} leave ${Math.round(gap / MINUTE)} min to move between ${a.item.place} and ${b.item.place}.`);
      }
    }
  }

  const blocking = findings.filter((f) => (f.kind === "conflict" || f.kind === "room") && !f.approval);
  return { findings, blocking };
}
