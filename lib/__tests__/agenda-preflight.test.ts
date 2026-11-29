/**
 * @jest-environment node
 */
import { preflightAgenda, type ApprovedOverlap } from "../agenda-preflight";
import { SCHEDULE } from "../hackathon-2026/schedule";
import type { ScheduleItem } from "../hackathon-2026/types";

const D = "2027-10-15";
const t = (hm: string) => `${D}T${hm}:00+03:00`;
const session = (id: string, from: string, to: string, extra: Partial<ScheduleItem> = {}): ScheduleItem => ({
  id,
  start: t(from),
  end: t(to),
  title: id,
  place: "educity",
  audiences: ["challenge-partners"],
  kind: "session",
  status: "confirmed",
  ...extra,
});

describe("agenda preflight (#514)", () => {
  it("flags two required sessions for the same audience that overlap — the 2026 partner-intro problem", () => {
    const r = preflightAgenda([
      session("intro-a", "16:00", "16:30", { placeDetail: "Room A" }),
      session("intro-b", "16:15", "16:45", { placeDetail: "Room B" }),
    ]);
    expect(r.findings.map((f) => f.kind)).toEqual(["conflict"]);
    expect(r.findings[0].ids).toEqual(["intro-a", "intro-b"]);
    expect(r.findings[0].audiences).toEqual(["challenge-partners"]);
    expect(r.findings[0].message).toMatch(/16:00–16:30.*16:15–16:45/);
    expect(r.blocking).toHaveLength(1);
  });

  it("does not flag back-to-back sessions, or overlaps for different audiences", () => {
    const r = preflightAgenda([
      session("a", "16:00", "16:30", { placeDetail: "Room A" }),
      session("b", "16:30", "17:00", { placeDetail: "Room A" }),
      session("c", "16:00", "16:30", { placeDetail: "Room B", audiences: ["builders"] }),
    ]);
    expect(r.findings).toEqual([]);
  });

  it("flags a room double-booked even for different audiences", () => {
    const r = preflightAgenda([
      session("a", "10:00", "11:00", { placeDetail: "Room 1091" }),
      session("b", "10:30", "11:30", { placeDetail: "Room 1091", audiences: ["builders"] }),
    ]);
    expect(r.findings.map((f) => f.kind)).toEqual(["room"]);
    expect(r.blocking).toHaveLength(1);
  });

  it("only notes an optional workshop competing with a required session, and ignores two parallel workshops", () => {
    const r = preflightAgenda([
      session("talk", "20:00", "21:00", { placeDetail: "Stage", audiences: ["builders"], tag: "Talk" }),
      session("ws1", "20:30", "21:00", { place: "biocity", audiences: ["builders"], tag: "Workshop" }),
      session("ws2", "20:30", "21:00", { place: "biocity", placeDetail: "Other room", audiences: ["builders"], tag: "Workshop" }),
    ]);
    expect(r.findings.map((f) => `${f.kind}:${f.ids.join("+")}`)).toEqual(["optional:talk+ws1", "optional:talk+ws2"]);
    expect(r.blocking).toEqual([]);
  });

  it("warns when one audience must cross venues with too little time", () => {
    const r = preflightAgenda([
      session("a", "12:00", "12:30", { place: "educity" }),
      session("b", "12:35", "13:00", { place: "biocity" }),
    ]);
    expect(r.findings.map((f) => f.kind)).toEqual(["transition"]);
    expect(r.findings[0].message).toMatch(/5 min/);
    const items = [session("a", "12:00", "12:30"), session("b", "12:35", "13:00", { place: "biocity" })];
    expect(preflightAgenda(items, { minTransitionMinutes: 5 }).findings).toEqual([]);
    expect(r.blocking).toEqual([]);
  });

  it("treats app windows and Company Q&A as drop-in: never a time clash, still a room clash", () => {
    const r = preflightAgenda([
      session("voting", "10:00", "12:00", { place: "app", audiences: ["builders", "judges"] }),
      session("evaluation", "10:00", "13:00", { audiences: ["judges"] }),
      session("qa", "09:00", "12:00", { place: "joki", placeDetail: "Main hall", tag: "Company Q&A", audiences: ["builders"] }),
      session("ws", "12:00", "12:30", { place: "biocity", tag: "Workshop", audiences: ["builders"] }),
      session("talk-in-qa-room", "11:00", "11:30", { place: "joki", placeDetail: "Main hall", audiences: ["speakers"] }),
    ]);
    expect(r.findings.map((f) => `${f.kind}:${f.ids.join("+")}`)).toEqual(["room:qa+talk-in-qa-room"]);
  });

  it("keeps an approved exception in the report but not among the blockers", () => {
    const approved: ApprovedOverlap[] = [
      { kind: "conflict", ids: ["intro-b", "intro-a"], reason: "Each company briefs only its own teams.", approvedBy: "organiser" },
    ];
    const r = preflightAgenda(
      [session("intro-a", "16:00", "16:30", { placeDetail: "A" }), session("intro-b", "16:15", "16:45", { placeDetail: "B" })],
      { approved },
    );
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0].approval?.reason).toMatch(/own teams/);
    expect(r.blocking).toEqual([]);
  });

  it("ignores meals, untimed milestones and all-day rows, and lists sessions without an end as unchecked", () => {
    const r = preflightAgenda([
      session("a", "10:00", "11:00", { placeDetail: "A" }),
      { ...session("b", "10:00", "11:00"), kind: "meal" },
      { ...session("c", "10:00", "11:00"), kind: "milestone", end: undefined },
      { ...session("d", "10:00", "11:00"), allDay: true },
      { ...session("e", "10:00", "11:00"), end: undefined },
    ]);
    expect(r.findings).toEqual([]);
    expect(r.unchecked).toEqual(["e"]);
  });

  it("counts a timed milestone (an opening ceremony) as a required session", () => {
    const r = preflightAgenda([
      { ...session("opening", "17:00", "17:30", { placeDetail: "Stage" }), kind: "milestone", tag: "Ceremony" },
      session("cp-briefing", "17:15", "17:45", { placeDetail: "Room 2" }),
    ]);
    expect(r.blocking.map((f) => f.ids)).toEqual([["opening", "cp-briefing"]]);
  });

  it("an approved time overlap does not approve a room clash between the same two sessions", () => {
    const items = [session("a", "16:00", "16:30", { placeDetail: "Room A" }), session("b", "16:15", "16:45", { placeDetail: "Room A" })];
    const r = preflightAgenda(items, { approved: [{ kind: "conflict", ids: ["a", "b"], reason: "Parallel by design.", approvedBy: "organiser" }] });
    expect(r.blocking.map((f) => f.kind)).toEqual(["room"]);
  });

  it("does not take an unnamed or undecided room for the same room", () => {
    const r = preflightAgenda([
      session("a", "10:00", "11:00", { audiences: ["builders"] }),
      session("b", "10:00", "11:00", { audiences: ["speakers"] }),
      session("c", "10:00", "11:00", { audiences: ["judges"], placeDetail: "Room to be confirmed" }),
      session("d", "10:00", "11:00", { audiences: ["partners"], placeDetail: "Room to be confirmed" }),
    ]);
    expect(r.findings).toEqual([]);
  });

  it("reports a transition once, between consecutive sessions only", () => {
    const r = preflightAgenda([
      session("a", "12:00", "12:30", { place: "educity" }),
      session("b", "12:35", "13:00", { place: "biocity" }),
      session("c", "13:05", "13:30", { place: "educity" }),
    ]);
    expect(r.findings.map((f) => f.ids.join("+"))).toEqual(["a+b", "b+c"]);
    expect(r.findings[0].message).toMatch(/Fri 12:30.*Fri 12:35/);
  });

  it("is order-independent and deterministic", () => {
    const items = [session("x", "16:15", "16:45", { placeDetail: "B" }), session("w", "16:00", "16:30", { placeDetail: "A" })];
    expect(preflightAgenda(items)).toEqual(preflightAgenda([...items].reverse()));
    expect(preflightAgenda(items).findings[0].ids).toEqual(["w", "x"]);
  });

  it("on the published 2026 schedule: one real overlap, and the partner briefings could not be checked", () => {
    const r = preflightAgenda(SCHEDULE);
    // Partners' arrival window (16:20–17:00) overlaps the MLH introduction (16:45–16:55) for partners.
    expect(r.findings.map((f) => `${f.kind}:${f.ids.join("+")}`)).toEqual(["conflict:fri-partner-arrival+fri-mlh-intro"]);
    // These have a start but no end in the 2026 data, so they were not checked: the 2027 schedule should give them one.
    expect(r.unchecked).toEqual(["fri-cp-saturday-briefing", "fri-cp-weekend-briefing", "sat-cp-sunday-briefing", "sun-evaluator-arrival"]);
    const approved = preflightAgenda(SCHEDULE, {
      approved: [{ kind: "conflict", ids: ["fri-partner-arrival", "fri-mlh-intro"], reason: "Arrival is a window; the introduction is in the same hall.", approvedBy: "organiser" }],
    });
    expect(approved.blocking).toEqual([]);
  });
});
