import { describe, expect, it } from "bun:test";
import { parseGoogleHolidayEvents } from "./festivals";

describe("festivals parser", () => {
  it("parses, deduplicates, and sorts Google Calendar holiday events", () => {
    const items = parseGoogleHolidayEvents(
      [
        {
          id: "2",
          summary: "Diwali/Deepavali",
          description: "Observance",
          start: { date: "2026-11-08" },
        },
        {
          id: "1",
          summary: "Republic Day",
          description: "Public holiday",
          start: { date: "2026-01-26" },
        },
        {
          id: "1-dup",
          summary: "Republic Day",
          start: { date: "2026-01-26" },
        },
        {
          id: "bad",
          summary: "Missing date",
          start: {},
        },
      ],
      2026,
      "IN"
    );

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      date: "2026-01-26",
      name: "Republic Day",
      type: "Public",
      source: "google",
    });
    expect(items[1]).toMatchObject({
      date: "2026-11-08",
      name: "Diwali/Deepavali",
      type: "Observance",
      source: "google",
    });
  });
});
