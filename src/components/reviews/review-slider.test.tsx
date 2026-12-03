import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ReviewSlider } from "./review-slider";
import { SEED_REVIEWS, monthKey } from "@/lib/data/reviews";

// jsdom never finishes an exit animation, so the outgoing page would linger in
// the DOM and every assertion after a click would see two pages at once.
// Render the motion wrappers as plain elements instead.
vi.mock("framer-motion", async () => {
  const React = await import("react");
  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
    motion: {
      div: (props: Record<string, unknown>) => {
        const { initial, animate, exit, transition, ...rest } = props;
        void initial;
        void animate;
        void exit;
        void transition;
        return React.createElement("div", rest);
      }
    }
  };
});

/** jsdom has no matchMedia; pretend we are on a desktop viewport. */
function stubMatchMedia(desktop: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("min-width: 1024px") ? desktop : false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false
  }));
}

beforeEach(() => stubMatchMedia(true));
afterEach(() => vi.restoreAllMocks());

describe("ReviewSlider", () => {
  it("lists every market with its share of the wall", () => {
    render(<ReviewSlider reviews={SEED_REVIEWS} />);

    expect(screen.getByRole("button", { name: /^All\s*210$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Kenya\s*58/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Malawi\s*16/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /International\s*6/ })).toBeInTheDocument();
  });

  it("draws the seven-month timeline as one bar per month", () => {
    render(<ReviewSlider reviews={SEED_REVIEWS} />);

    expect(screen.getByText(/Review timeline · 7 months/)).toBeInTheDocument();
    expect(screen.getByText(/May 2026 – Dec 2026/)).toBeInTheDocument();

    const expected: [string, number][] = [
      ["May 2026", 29],
      ["Jun 2026", 30],
      ["Jul 2026", 30],
      ["Aug 2026", 30],
      ["Sep 2026", 29],
      ["Oct 2026", 29],
      ["Nov 2026", 29],
      ["Dec 2026", 4]
    ];
    for (const [label, count] of expected) {
      expect(screen.getByRole("button", { name: `${label}, ${count} reviews` }), label).toBeInTheDocument();
    }
  });

  it("shows three cards per page on desktop and one on a phone", () => {
    const { unmount } = render(<ReviewSlider reviews={SEED_REVIEWS} />);
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(screen.getByText("1–3 of 210")).toBeInTheDocument();
    unmount();

    stubMatchMedia(false);
    render(<ReviewSlider reviews={SEED_REVIEWS} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText("1–1 of 210")).toBeInTheDocument();
  });

  it("honours perView", () => {
    render(<ReviewSlider reviews={SEED_REVIEWS} perView={2} />);
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByText("1–2 of 210")).toBeInTheDocument();
  });

  it("filters to one market and keeps that market's timeline", () => {
    render(<ReviewSlider reviews={SEED_REVIEWS} />);
    fireEvent.click(screen.getByRole("button", { name: /Uganda\s*33/ }));

    expect(screen.getByText("1–3 of 33")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "May 2026, 4 reviews" })).toBeInTheDocument();
    expect(screen.getByText(/Review timeline · 7 months/)).toBeInTheDocument();

    const uganda = SEED_REVIEWS.filter((review) => review.country === "Uganda").map((review) => review.customerName);
    for (const card of screen.getAllByRole("article")) {
      const text = card.textContent ?? "";
      expect(uganda.some((name) => text.includes(name)), text.slice(0, 80)).toBe(true);
    }
  });

  it("filters to one month and can show every month again", () => {
    render(<ReviewSlider reviews={SEED_REVIEWS} />);
    fireEvent.click(screen.getByRole("button", { name: "May 2026, 29 reviews" }));

    expect(screen.getByText("1–3 of 29")).toBeInTheDocument();
    expect(screen.getByText(/Showing May 2026/)).toBeInTheDocument();
    const cards = screen.getAllByRole("article");
    for (const card of cards) {
      expect(within(card).getByText(/May 2026/)).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole("button", { name: /show all months/i }));
    expect(screen.getByText("1–3 of 210")).toBeInTheDocument();
  });

  it("opens on a timeline mix and can switch to newest first", () => {
    render(<ReviewSlider reviews={SEED_REVIEWS} />);

    const monthsOnFirstPage = new Set(
      screen.getAllByRole("article").map((card) => monthKey(card.querySelector("time")?.getAttribute("datetime") ?? ""))
    );
    expect(monthsOnFirstPage.size).toBe(3);

    fireEvent.click(screen.getByRole("button", { name: /newest first/i }));
    const newest = [...SEED_REVIEWS].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]!;
    expect(within(screen.getAllByRole("article")[0]!).getByText(newest.title)).toBeInTheDocument();
  });

  it("pages forward and back", () => {
    render(<ReviewSlider reviews={SEED_REVIEWS} />);
    fireEvent.click(screen.getByRole("button", { name: "Next reviews" }));
    expect(screen.getByText("4–6 of 210")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous reviews" }));
    expect(screen.getByText("1–3 of 210")).toBeInTheDocument();
  });

  it("can be embedded without the filter panel", () => {
    render(<ReviewSlider reviews={SEED_REVIEWS} showFilters={false} />);
    expect(screen.queryByRole("button", { name: /Review timeline/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^All\s*210$/ })).toBeNull();
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });
});
