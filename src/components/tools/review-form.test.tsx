import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { reviewSchema } from "@/lib/validation";
import { ReviewForm } from "./review-form";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ReviewForm", () => {
  it("accepts a customer from before the website, who has no order reference", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ ok: true })));
    vi.stubGlobal("fetch", fetchMock);
    const { container } = render(<ReviewForm />);

    const fill = (id: string, value: string) => fireEvent.change(container.querySelector(`#${id}`)!, { target: { value } });
    fill("rv-name", "Test Buyer");
    fill("rv-country", "Kenya");
    fill("rv-email", "buyer@example.com");
    fill("rv-title", "Good phone");
    fill("rv-body", "The phone works well and arrived in its box.");

    const form = container.querySelector("form")!;
    expect(form.checkValidity()).toBe(true);
    fireEvent.submit(form);

    expect(await screen.findByText("Review received.")).toBeTruthy();
    expect(screen.queryByText("Check review status")).toBeNull();
    const sent = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(reviewSchema.safeParse(sent).success).toBe(true);
  });
});
