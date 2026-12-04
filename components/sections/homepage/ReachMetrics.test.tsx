import { render, screen, within } from "@testing-library/react";
import { MetricTiles } from "./ReachMetrics";
import type { Milestone, PublicReach } from "@/lib/public-reach";

const m = (metric: Milestone["metric"], value: number, display: string): Milestone => ({ metric, value, display, atLeast: display.endsWith("+") });

const projection = (metrics: Partial<PublicReach["metrics"]>, asOf = new Date().toISOString()): PublicReach => ({
  schemaVersion: 1,
  definitionVersion: "2026-11-29.1",
  revision: "0123456789abcdef",
  asOf,
  metrics: { accounts: null, countries: null, partners: null, reach: null, ...metrics },
});

const ALL = {
  reach: m("reach", 1_000_000, "1M+"),
  accounts: m("accounts", 4500, "4,500+"),
  countries: m("countries", 130, "130+"),
  partners: m("partners", 100, "100+"),
};

const tiles = (container: HTMLElement) => [...container.querySelectorAll("[data-metric]")] as HTMLElement[];

describe("MetricTiles", () => {
  it("renders all four tiles with the server's display values, labels and the methodology link", () => {
    const { container } = render(<MetricTiles reach={projection(ALL)} />);
    expect(tiles(container).map((t) => t.dataset.metric)).toEqual(["reach", "accounts", "countries", "partners"]);
    const text = tiles(container).map((t) => t.textContent);
    expect(text).toEqual([
      "Ecosystem Reach1M+Combined partner-network followers",
      "Platform Accounts4,500+",
      "Countries & Territories130+",
      "Partners & Supporters100+",
    ]);
    expect(screen.getByRole("link", { name: /how we count/i })).toHaveAttribute("href", "/impact#headline-metrics");
    // Accessible HTML: a definition list, label as term and value as definition.
    const reach = tiles(container)[0];
    expect(within(reach).getByRole("term")).toHaveTextContent("Ecosystem Reach");
    expect(within(reach).getAllByRole("definition").map((d) => d.textContent)).toEqual(["1M+", "Combined partner-network followers"]);
  });

  it("shows only the tiles the projection supplies (today: accounts and countries)", () => {
    const { container } = render(<MetricTiles reach={projection({ accounts: ALL.accounts, countries: ALL.countries })} />);
    expect(tiles(container).map((t) => t.dataset.metric)).toEqual(["accounts", "countries"]);
    expect(container.textContent).not.toMatch(/Ecosystem Reach|Partners & Supporters|followers/);
    expect(container.querySelector("dl")?.className).not.toMatch(/lg:grid-cols-4/);
  });

  it("never shows Ecosystem Reach without its subtitle", () => {
    for (const reach of [m("reach", 1_000_000, "1M+"), m("reach", 100_000, "100K+"), m("reach", 52_340, "52,340")]) {
      const { container, unmount } = render(<MetricTiles reach={projection({ reach })} />);
      const tile = container.querySelector('[data-metric="reach"]')!;
      expect(tile.querySelector("[data-qualifier]")).toHaveTextContent("Combined partner-network followers");
      expect(tile.querySelector("[data-qualifier]")).toBeVisible();
      unmount();
    }
  });

  it("explains the plus only when a value is a floor", () => {
    const { container, unmount } = render(<MetricTiles reach={projection({ accounts: m("accounts", 499, "499") })} />);
    expect(container.textContent).not.toMatch(/at least/);
    unmount();
    expect(render(<MetricTiles reach={projection({ accounts: ALL.accounts })} />).container.textContent).toMatch(/“\+” means at least/);
  });

  it("renders nothing without a projection or without any supplied metric", () => {
    expect(render(<MetricTiles reach={null} />).container).toBeEmptyDOMElement();
    expect(render(<MetricTiles reach={projection({})} />).container).toBeEmptyDOMElement();
  });

  it("hides the tiles in the browser once the projection has expired", () => {
    const old = new Date(Date.now() - 49 * 3_600_000).toISOString();
    const { container } = render(<MetricTiles reach={projection(ALL, old)} />);
    expect(container.querySelector("[data-valid-until]")).not.toBeVisible();
  });
});
