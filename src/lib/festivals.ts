export interface FestivalHolidayItem {
  id: string;
  countryCode: string;
  year: number;
  date: string;
  name: string;
  localName: string;
  type: string;
  source: string;
}

type GoogleCalendarEvent = {
  id?: string;
  summary?: string;
  description?: string;
  start?: {
    date?: string;
    dateTime?: string;
  };
};

const DEFAULT_COUNTRY = "IN";
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

const GOOGLE_HOLIDAY_CALENDARS: Record<string, string> = {
  IN: "en.indian#holiday@group.v.calendar.google.com",
  US: "en.usa#holiday@group.v.calendar.google.com",
  GB: "en.uk#holiday@group.v.calendar.google.com",
  CA: "en.canadian#holiday@group.v.calendar.google.com",
  AU: "en.australian#holiday@group.v.calendar.google.com",
};

const memoryCache = new Map<string, { expiresAt: number; items: FestivalHolidayItem[] }>();

export function parseGoogleHolidayEvents(
  items: GoogleCalendarEvent[],
  year: number,
  countryCode: string
): FestivalHolidayItem[] {
  const seen = new Set<string>();
  const parsed: FestivalHolidayItem[] = [];

  for (const event of items) {
    const rawDate = event.start?.date || event.start?.dateTime || "";
    const date = rawDate.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

    const name = (event.summary || "Holiday").trim();
    const dedupeKey = `${date}:${name.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const type = event.description?.toLowerCase().includes("observance")
      ? "Observance"
      : "Public";

    parsed.push({
      id: event.id || `${countryCode}-${date}-${name}`,
      countryCode,
      year,
      date,
      name,
      localName: name,
      type,
      source: "google",
    });
  }

  return parsed.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

async function fetchGoogleHolidayCalendar(
  year: number,
  countryCode: string
): Promise<FestivalHolidayItem[]> {
  const apiKey = process.env.GOOGLE_CALENDAR_API_KEY?.trim();
  if (!apiKey) return [];

  const calendarId =
    process.env[`GOOGLE_HOLIDAY_CALENDAR_${countryCode}`]?.trim() ||
    GOOGLE_HOLIDAY_CALENDARS[countryCode];
  if (!calendarId) return [];

  const params = new URLSearchParams({
    key: apiKey,
    timeMin: `${year}-01-01T00:00:00Z`,
    timeMax: `${year + 1}-01-01T00:00:00Z`,
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "2500",
  });

  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      calendarId
    )}/events?${params.toString()}`,
    { next: { revalidate: 60 * 60 * 24 } }
  );

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    console.warn(
      `[Festivals]: Google Calendar API ${response.status} for ${countryCode} ${year}: ${errorText.slice(0, 200)}`
    );
    return [];
  }

  const data = (await response.json()) as {
    items?: GoogleCalendarEvent[];
  };

  return parseGoogleHolidayEvents(data.items ?? [], year, countryCode);
}

export async function getFestivalHolidays(
  year: number,
  countryCode = DEFAULT_COUNTRY
): Promise<FestivalHolidayItem[]> {
  const safeYear = Math.max(1970, Math.min(2100, Math.round(year)));
  const safeCountry = countryCode.trim().toUpperCase().slice(0, 2) || DEFAULT_COUNTRY;
  const cacheKey = `${safeCountry}:${safeYear}`;

  const cached = memoryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  const items = await fetchGoogleHolidayCalendar(safeYear, safeCountry);
  if (items.length > 0) {
    memoryCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      items,
    });
  }

  return items;
}
