import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ReviewSlider } from "./review-slider";
import { monthKey } from "@/lib/data/reviews";
import { SAMPLE_REVIEWS } from "@/lib/data/reviews.fixture";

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
  it("lists every country that has reviews", () => {
    render(<ReviewSlider reviews={SAMPLE_REVIEWS} />);

    expect(screen.getByRole("button", { name: /^All\s*28$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Kenya\s*14/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Germany\s*7/ })).toBeInTheDocument();
  });

  it("draws the timeline as one bar per month", () => {
    render(<ReviewSlider reviews={SAMPLE_REVIEWS} />);

    expect(screen.getByText(/Review timeline · 6 months/)).toBeInTheDocument();
    expect(screen.getByText(/Jun 2026 – Dec 2026/)).toBeInTheDocument();

    const expected: [string, number][] = [
      ["Jun 2026", 4],
      ["Dec 2026", 4]
    ];
    for (const [label, count] of expected) {
      expect(screen.getByRole("button", { name: `${label}, ${count} reviews` }), label).toBeInTheDocument();
    }
  });

  it("shows three cards per page on desktop and one on a phone", () => {
    const { unmount } = render(<ReviewSlider reviews={SAMPLE_REVIEWS} />);
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(screen.getByText("1–3 of 28")).toBeInTheDocument();
    unmount();

    stubMatchMedia(false);
    render(<ReviewSlider reviews={SAMPLE_REVIEWS} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText("1–1 of 28")).toBeInTheDocument();
  });

  it("honours perView", () => {
    render(<ReviewSlider reviews={SAMPLE_REVIEWS} perView={2} />);
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByText("1–2 of 28")).toBeInTheDocument();
  });

  it("filters to one market and keeps that market's timeline", () => {
    render(<ReviewSlider reviews={SAMPLE_REVIEWS} />);
    fireEvent.click(screen.getByRole("button", { name: /Uganda\s*7/ }));

    expect(screen.getByText("1–3 of 7")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Jun 2026, 1 review" })).toBeInTheDocument();

    const uganda = SAMPLE_REVIEWS.filter((review) => review.country === "Uganda").map((review) => review.customerName);
    for (const card of screen.getAllByRole("article")) {
      const text = card.textContent ?? "";
      expect(uganda.some((name) => text.includes(name)), text.slice(0, 80)).toBe(true);
    }
  });

  it("filters to one month and can show every month again", () => {
    render(<ReviewSlider reviews={SAMPLE_REVIEWS} />);
    fireEvent.click(screen.getByRole("button", { name: "Jun 2026, 4 reviews" }));

    expect(screen.getByText("1–3 of 4")).toBeInTheDocument();
    expect(screen.getByText(/Showing Jun 2026/)).toBeInTheDocument();
    const cards = screen.getAllByRole("article");
    for (const card of cards) {
      expect(within(card).getByText(/Jun 2026/)).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole("button", { name: /show all months/i }));
    expect(screen.getByText("1–3 of 28")).toBeInTheDocument();
  });

  it("opens on a timeline mix and can switch to newest first", () => {
    render(<ReviewSlider reviews={SAMPLE_REVIEWS} />);

    const monthsOnFirstPage = new Set(
      screen.getAllByRole("article").map((card) => monthKey(card.querySelector("time")?.getAttribute("datetime") ?? ""))
    );
    expect(monthsOnFirstPage.size).toBe(3);

    fireEvent.click(screen.getByRole("button", { name: /newest first/i }));
    const newest = [...SAMPLE_REVIEWS].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]!;
    expect(within(screen.getAllByRole("article")[0]!).getByText(newest.title)).toBeInTheDocument();
  });

  it("pages forward and back", () => {
    render(<ReviewSlider reviews={SAMPLE_REVIEWS} />);
    fireEvent.click(screen.getByRole("button", { name: "Next reviews" }));
    expect(screen.getByText("4–6 of 28")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous reviews" }));
    expect(screen.getByText("1–3 of 28")).toBeInTheDocument();
  });

  it("can be embedded without the filter panel", () => {
    render(<ReviewSlider reviews={SAMPLE_REVIEWS} showFilters={false} />);
    expect(screen.queryByRole("button", { name: /Review timeline/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^All\s*28$/ })).toBeNull();
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });

  it("shows the Verified badge only on verified reviews", () => {
    render(<ReviewSlider reviews={SAMPLE_REVIEWS.slice(0, 2)} />);
    expect(screen.getAllByText("Verified")).toHaveLength(1);
  });

  it("says so when there are no reviews", () => {
    render(<ReviewSlider reviews={[]} />);
    expect(screen.getByText("No reviews yet")).toBeInTheDocument();
    expect(screen.queryByRole("article")).toBeNull();
  });
});
