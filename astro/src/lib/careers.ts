/**
 * /careers (#146): role content, the server-side availability check and the application forwarder.
 * The platform (#526) owns whether applications are open and where they go; this site never names a
 * recipient and fails closed when the platform cannot be asked.
 */
import { clientKey } from "./contact";

export const ROLES = [
  {
    value: "SALES_PARTNERSHIPS",
    slug: "sales-partnerships",
    title: "Sales & Partnerships",
    summary: "Build relationships that help companies, technology partners and builders create value together.",
    doing: [
      "Identify organisations where Since AI can create meaningful value.",
      "Develop partnerships and communicate the value of real-world AI challenges.",
      "Help shape proposals, coordinate follow-up and maintain long-term relationships.",
    ],
    valuing: [
      "Clear, honest communication and curiosity about business needs.",
      "Interest or experience in B2B partnerships, sales or business development.",
      "Initiative, reliability and sound commercial judgment.",
    ],
  },
  {
    value: "MARKETING_GROWTH",
    slug: "marketing-growth",
    title: "Marketing & Growth",
    summary: "Make the work of our global builder ecosystem visible to the people who can benefit from it.",
    doing: [
      "Create clear editorial content, campaigns and authentic event stories.",
      "Grow community engagement and support international communications.",
      "Measure results and improve how people discover Since AI.",
    ],
    valuing: [
      "Strong writing, visual judgment or relevant marketing experience.",
      "Respect for accuracy, privacy and the quality of our brand.",
      "An experimental, evidence-led approach to growth.",
    ],
  },
  {
    value: "TECHNOLOGY_ENGINEERING",
    slug: "technology-engineering",
    title: "Technology & Engineering",
    summary: "Build the software and infrastructure that help people collaborate, innovate and execute.",
    doing: [
      "Improve sinceai.ai, sinceai.app and the systems behind our events.",
      "Develop reliable software, AI integrations and useful automation.",
      "Improve accessibility, performance, security and developer experience.",
    ],
    valuing: [
      "Practical software or technical skills and a willingness to learn.",
      "Interest in applied AI and building reliable products.",
      "Ownership of quality, security and maintainability.",
    ],
    stackNote: "Our current stack includes TypeScript, Astro, Next.js, NestJS and PostgreSQL — examples, not a checklist.",
  },
  {
    value: "OPEN_APPLICATION",
    slug: "open-application",
    title: "Open application",
    summary: "Have a different way to contribute? Tell us what you would like to build or improve.",
    doing: [] as string[],
    valuing: [] as string[],
  },
] as const;
export type RoleValue = (typeof ROLES)[number]["value"];

export const LIMITS = { name: 120, email: 254, profileUrl: 500, about: 2000, availability: 200, body: 16 * 1024 } as const;

export interface Availability {
  accepting: boolean;
  roles: RoleValue[];
  noticeVersion: string | null;
}
export const CLOSED: Availability = { accepting: false, roles: [], noticeVersion: null };

/** ?role=marketing-growth → "MARKETING_GROWTH"; anything else → no preselection. */
export function roleFromSlug(slug: string | null): RoleValue | "" {
  return ROLES.find((r) => r.slug === slug?.toLowerCase())?.value ?? "";
}

/** The platform endpoints next to the contact intake: …/api/contact/enquiries → …/team-applications, …/careers/availability. */
export function careersUrls(intakeUrl: string | undefined) {
  if (!intakeUrl) return null;
  try {
    return {
      apply: new URL("team-applications", intakeUrl).toString(),
      availability: new URL("../careers/availability", intakeUrl).toString(),
    };
  } catch {
    return null;
  }
}

/** Fail closed: no answer, a slow answer or a malformed one all mean "not accepting". */
export async function fetchAvailability(url: string | undefined, f: typeof fetch = fetch, timeoutMs = 2500): Promise<Availability> {
  if (!url) return CLOSED;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await f(url, { signal: controller.signal, headers: { accept: "application/json" } });
    if (!res.ok) return CLOSED;
    const b = (await res.json()) as Partial<Availability>;
    const roles = Array.isArray(b.roles) ? (b.roles.filter((r) => ROLES.some((x) => x.value === r)) as RoleValue[]) : [];
    if (b.accepting !== true || roles.length === 0) return CLOSED;
    return { accepting: true, roles, noticeVersion: typeof b.noticeVersion === "string" ? b.noticeVersion : null };
  } catch {
    return CLOSED;
  } finally {
    clearTimeout(timer);
  }
}

export interface ApplicationFields {
  role: string;
  name: string;
  email: string;
  profileUrl: string;
  about: string;
  availability: string;
}
export type FieldErrors = Partial<Record<keyof ApplicationFields, string>>;

// eslint-disable-next-line no-control-regex
const CONTROL_OR_BREAK = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/;

export function validate(raw: ApplicationFields, open: readonly RoleValue[]): { ok: true; value: ApplicationFields } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const line = (v: string) => v.normalize("NFC").trim().replace(/[ \t]+/g, " ");
  const name = line(raw.name);
  const email = line(raw.email).toLowerCase();
  const profileUrl = line(raw.profileUrl);
  const availability = line(raw.availability);
  const about = raw.about.normalize("NFC").replace(/\r\n?/g, "\n").trim();

  if (!ROLES.some((r) => r.value === raw.role)) errors.role = "Choose where you would like to contribute.";
  else if (!open.includes(raw.role as RoleValue)) errors.role = "We are not taking expressions of interest for this area right now.";

  if (!name) errors.name = "Enter your full name.";
  else if (name.length > LIMITS.name) errors.name = `Use at most ${LIMITS.name} characters.`;
  else if (CONTROL_OR_BREAK.test(name)) errors.name = "Use a single line.";

  if (!email) errors.email = "Enter your email address.";
  else if (email.length > LIMITS.email || CONTROL_OR_BREAK.test(email) || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[a-z]{2,}$/i.test(email))
    errors.email = "Enter a valid email address, like name@example.com.";

  if (profileUrl) {
    let ok = false;
    try {
      const u = new URL(profileUrl);
      ok = (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password && u.hostname.includes(".");
    } catch {
      ok = false;
    }
    if (!ok || profileUrl.length > LIMITS.profileUrl) errors.profileUrl = "Enter a full web address starting with https://, or leave it empty.";
  }

  if (!about) errors.about = "Tell us briefly what you would like to contribute.";
  else if (about.length > LIMITS.about) errors.about = `Use at most ${LIMITS.about} characters (now ${about.length}).`;

  if (availability.length > LIMITS.availability) errors.availability = `Use at most ${LIMITS.availability} characters.`;
  else if (CONTROL_OR_BREAK.test(availability)) errors.availability = "Use a single line.";

  return Object.keys(errors).length
    ? { ok: false, errors }
    : { ok: true, value: { role: raw.role, name, email, profileUrl, about, availability } };
}

export type ApplyResult =
  | { kind: "received"; reference: string }
  | { kind: "invalid"; errors: FieldErrors }
  | { kind: "rate_limited" }
  | { kind: "closed" }
  /** The human check (Turnstile) did not pass, or was not done. */
  | { kind: "verification_failed" }
  /** An earlier version under the same key was accepted: this version needs a fresh key. */
  | { kind: "conflict" }
  | { kind: "unavailable" };

/** Forward one validated application. Only the platform's 202 with a reference counts as received. */
export async function forwardApplication(
  value: ApplicationFields,
  idempotencyKey: string,
  clientAddress: string | undefined,
  cfg: { url?: string; token?: string; clientSecret?: string; fetch?: typeof fetch; timeoutMs?: number },
  turnstileToken: string,
): Promise<ApplyResult> {
  if (!cfg.url || !cfg.token) return { kind: "unavailable" };
  const client = await clientKey(clientAddress, cfg.clientSecret);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs ?? 8000);
  try {
    const res = await (cfg.fetch ?? fetch)(cfg.url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${cfg.token}`,
        "idempotency-key": idempotencyKey,
        ...(client ? { "x-contact-client": client } : {}),
      },
      body: JSON.stringify({
        role: value.role,
        name: value.name,
        email: value.email,
        ...(value.profileUrl ? { profileUrl: value.profileUrl } : {}),
        about: value.about,
        ...(value.availability ? { availability: value.availability } : {}),
        // Verified by the platform for the action "careers" (a token verifies once).
        turnstileToken,
      }),
    });
    if (res.status === 202) {
      const body = (await res.json().catch(() => null)) as { reference?: unknown } | null;
      return typeof body?.reference === "string" && /^SAI-[0-9A-Z]{10}$/.test(body.reference)
        ? { kind: "received", reference: body.reference }
        : { kind: "unavailable" };
    }
    if (res.status === 429) return { kind: "rate_limited" };
    if (res.status === 403) return { kind: "verification_failed" };
    if (res.status === 409) {
      const error = ((await res.clone().json().catch(() => null)) as { error?: string } | null)?.error;
      // 409 is either a paused role or an edited retry under an accepted key.
      return error === "idempotency_conflict" ? { kind: "conflict" } : { kind: "closed" };
    }
    if (res.status === 503 && (await res.clone().json().catch(() => null))?.error === "closed") return { kind: "closed" };
    if (res.status === 400) {
      const body = (await res.json().catch(() => null)) as { field?: string } | null;
      const field = body?.field as keyof ApplicationFields | undefined;
      if (field && ["role", "name", "email", "profileUrl", "about", "availability"].includes(field))
        return { kind: "invalid", errors: { [field]: "Check this field." } };
    }
    return { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}
