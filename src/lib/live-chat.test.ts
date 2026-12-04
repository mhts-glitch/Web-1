import { describe, expect, it } from "vitest";
import { hashToken, newGuestToken, summarizeTranscript, toVisitorMessage } from "./live-chat-shared";

describe("live chat helpers", () => {
  it("makes long random guest tokens and hashes them stably", () => {
    const a = newGuestToken();
    const b = newGuestToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(32);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).toBe(hashToken(a));
    expect(hashToken(a)).not.toBe(hashToken(b));
  });

  it("summarizes the AI conversation for the team, newest 12 lines", () => {
    const transcript = Array.from({ length: 20 }, (_, index) => ({ role: index % 2 ? "assistant" : "user", content: `line ${index}` }));
    const summary = summarizeTranscript(transcript);
    expect(summary.split("\n")).toHaveLength(12);
    expect(summary).toContain("Visitor: line 18");
    expect(summary).not.toContain("line 7\n");
    expect(summarizeTranscript([])).toBe("(no earlier messages)");
  });

  it("never shows the visitor the internal opening note or its token hash", () => {
    const base = { threadId: "t", createdAt: "2026-12-04T00:00:00Z" };
    expect(toVisitorMessage({ ...base, id: "1", senderType: "system", body: "internal", metadata: { kind: "live-start", guestTokenHash: "x" } }).body).toBeNull();
    expect(toVisitorMessage({ ...base, id: "2", senderType: "admin", body: "Hi!" })).toMatchObject({ from: "agent", body: "Hi!" });
    expect(toVisitorMessage({ ...base, id: "3", senderType: "user", body: "Hello" })).toMatchObject({ from: "visitor" });
    const shown = toVisitorMessage({ ...base, id: "4", senderType: "system", body: "Welcome", metadata: { kind: "live-welcome" } });
    expect(shown).toEqual({ id: "4", from: "system", body: "Welcome", createdAt: base.createdAt });
  });
});
