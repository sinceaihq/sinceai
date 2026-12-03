/**
 * The /contact form's server side (#145): validation, the same-origin POST handling and forwarding to
 * the platform's contact intake (sinceai-platform #525). Runs only on the server — the service
 * credential never reaches a browser or the build output.
 *
 * The platform re-validates everything; this layer exists so a visitor gets field-level errors, so
 * nothing but the allowlisted fields ever leaves this site, and so a visitor cannot pick a recipient.
 */

export const TOPICS = [
  { value: "PARTNERSHIP", slug: "partnership", label: "Partnerships & sponsorships" },
  { value: "TECHNOLOGY", slug: "technology", label: "Technology & research collaboration" },
  { value: "EVENT", slug: "event", label: "Hackathon & participation" },
  { value: "BUILDERS", slug: "builders", label: "Builders & startup support" },
  { value: "PRESS", slug: "press", label: "Media & press" },
  { value: "GENERAL", slug: "general", label: "General enquiry" },
] as const;
export type Topic = (typeof TOPICS)[number]["value"];

export const LIMITS = { name: 120, email: 254, organisation: 160, message: 4000, body: 16 * 1024 } as const;

export interface ContactFields {
  name: string;
  email: string;
  organisation: string;
  topic: string;
  message: string;
}
export type FieldErrors = Partial<Record<keyof ContactFields, string>>;

/** ?topic=partnership → "PARTNERSHIP"; anything not on the list → no preselection. */
export function topicFromSlug(slug: string | null): Topic | "" {
  return TOPICS.find((t) => t.slug === slug?.toLowerCase())?.value ?? "";
}

// eslint-disable-next-line no-control-regex
const CONTROL_OR_BREAK = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/;

/** Field-level validation with the visitor's wording. Returns normalised values when valid. */
export function validate(raw: ContactFields): { ok: true; value: ContactFields } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const line = (v: string) => v.normalize("NFC").trim().replace(/[ \t]+/g, " ");
  const name = line(raw.name);
  const email = line(raw.email).toLowerCase();
  const organisation = line(raw.organisation);
  const message = raw.message.normalize("NFC").replace(/\r\n?/g, "\n").trim();

  if (!name) errors.name = "Enter your name.";
  else if (name.length > LIMITS.name) errors.name = `Use at most ${LIMITS.name} characters.`;
  else if (CONTROL_OR_BREAK.test(name)) errors.name = "Use a single line.";

  if (!email) errors.email = "Enter your email address.";
  else if (email.length > LIMITS.email || CONTROL_OR_BREAK.test(email) || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[a-z]{2,}$/i.test(email))
    errors.email = "Enter a valid email address, like name@example.com.";

  if (organisation.length > LIMITS.organisation) errors.organisation = `Use at most ${LIMITS.organisation} characters.`;
  else if (CONTROL_OR_BREAK.test(organisation)) errors.organisation = "Use a single line.";

  if (!TOPICS.some((t) => t.value === raw.topic)) errors.topic = "Select a topic.";

  if (!message) errors.message = "Write a message.";
  else if (message.length > LIMITS.message) errors.message = `Use at most ${LIMITS.message} characters (now ${message.length}).`;

  return Object.keys(errors).length
    ? { ok: false, errors }
    : { ok: true, value: { name, email, organisation, topic: raw.topic, message } };
}

/** A fresh idempotency key for one submission (kept in the form, so a retry reuses it). */
export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * The part of a client address that names one visitor: an IPv4 address whole, an IPv6 address by its
 * /64 (one subscriber's network; a script can rotate through the rest of it for free). An
 * IPv4-mapped IPv6 address is read as the IPv4 address it carries.
 */
export function visitorPrefix(address: string): string {
  const a = address.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/%.*$/, "");
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(a);
  if (mapped) return mapped[1];
  if (!a.includes(":")) return a;
  const [head, tail = ""] = a.split("::");
  const left = head ? head.split(":") : [];
  const right = a.includes("::") && tail ? tail.split(":") : [];
  const groups = a.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return `${groups.slice(0, 4).map((g) => (g || "0").replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/**
 * An opaque per-visitor value for the platform's per-visitor limit: HMAC of the visitor's address
 * prefix (see visitorPrefix) with a server secret, so the address itself never leaves this site.
 */
export async function clientKey(address: string | undefined, secret: string | undefined): Promise<string | undefined> {
  if (!address || !secret) return undefined;
  address = visitorPrefix(address);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(address)));
  return btoa(String.fromCharCode(...sig.slice(0, 18))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export type SubmitResult =
  | { kind: "received"; reference: string }
  | { kind: "invalid"; errors: FieldErrors }
  | { kind: "rate_limited" }
  /** The human check (Turnstile) did not pass, or was not done: solve it and send again. */
  | { kind: "verification_failed" }
  /**
   * The same submission key already carried a different version of this message, which the platform
   * accepted: the earlier version reached us. Sending this version needs a fresh key.
   */
  | { kind: "conflict" }
  | { kind: "unavailable" };

export interface IntakeConfig {
  url?: string;
  token?: string;
  clientSecret?: string;
  /** Injected in tests. */
  fetch?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Forward one validated enquiry. Only a 202 with a reference counts as received; a timeout, network
 * error or any other answer is "unavailable" so the visitor keeps the draft and can retry with the
 * same key (the platform turns a duplicate into the same receipt).
 */
export async function forward(
  value: ContactFields,
  idempotencyKey: string,
  clientAddress: string | undefined,
  cfg: IntakeConfig,
  turnstileToken: string,
): Promise<SubmitResult> {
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
        name: value.name,
        email: value.email,
        ...(value.organisation ? { organisation: value.organisation } : {}),
        topic: value.topic,
        message: value.message,
        // Verified by the platform (a token verifies once), never here.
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
    if (res.status === 409) return { kind: "conflict" };
    if (res.status === 400) {
      const body = (await res.json().catch(() => null)) as { field?: string } | null;
      const field = body?.field as keyof ContactFields | undefined;
      if (field && ["name", "email", "organisation", "topic", "message"].includes(field))
        return { kind: "invalid", errors: { [field]: "Check this field." } };
    }
    return { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}
