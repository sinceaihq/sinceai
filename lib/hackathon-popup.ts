/**
 * The Hackathon 2026 wrap-up card's snooze key, shared by the Next.js card
 * (components/HackathonPopup.tsx) and the Astro one (astro/src/components/HackathonPopup.astro),
 * so closing it on either site counts on both.
 * v2: the post-event card. A new key, so visitors who closed the "Apply" card still see it once.
 */
export const POPUP_STORAGE_KEY = "hackathon2026_popup_v2";
