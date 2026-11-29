import { faqs } from "./faqs";
import { LIVE_DEMO_GUIDANCE_2027, NEXT_EVENT_2027 } from "./sinceai";

describe("live demo guidance for 2027 (#135)", () => {
  it("is in the FAQ, names 2027 and never the 2026 event", () => {
    const faq = faqs.find((f) => f.question === LIVE_DEMO_GUIDANCE_2027.question);
    expect(faq).toBeDefined();
    expect(faq!.question).toContain(NEXT_EVENT_2027.name);
    expect(`${faq!.question} ${faq!.answer}`).not.toMatch(/2026/);
  });

  it("keeps the demo optional and separate from the video, and warns about secrets and confidential challenges", () => {
    const a = LIVE_DEMO_GUIDANCE_2027.answer;
    expect(a).toMatch(/optional live demo URL in addition to your demo video/);
    expect(a).toMatch(/not a scoring requirement/);
    expect(a).toMatch(/credentials, restricted company data or private information/);
    expect(a).toMatch(/Confidential challenges may have additional restrictions/);
    // No repository links or participant URLs are promised on the public site.
    expect(a).not.toMatch(/repository|github/i);
  });
});
