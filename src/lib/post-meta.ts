export type PostMeta = {
  slug: string;
  title: string;
  date: string;
  category: string;
  tags: string[];
  summary: string;
};

export type SearchDoc = PostMeta & {
  body: string;
};

const UTC8_OFFSET_MS = 8 * 60 * 60 * 1000;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/;

export type ParsedPostDate = {
  year: number;
  month: number;
  day: number;
  hour: number | null;
  minute: number | null;
  timestamp: number;
};

function utc8Timestamp(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): number {
  return Date.UTC(year, month - 1, day, hour, minute, second) - UTC8_OFFSET_MS;
}

function parseOffsetMs(offset: string): number | null {
  if (offset === "Z") return 0;
  const match = /^([+-])(\d{2}):?(\d{2})$/.exec(offset);
  if (!match) return null;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3])) * 60 * 1000;
}

function utc8Parts(timestamp: number): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const shifted = new Date(timestamp + UTC8_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

export function parsePostDate(date: string): ParsedPostDate | null {
  const value = date.trim();
  const dateOnly = DATE_ONLY.exec(value);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    return {
      year,
      month,
      day,
      hour: null,
      minute: null,
      timestamp: utc8Timestamp(year, month, day),
    };
  }

  const dateTime = DATE_TIME.exec(value);
  if (!dateTime) return null;

  const year = Number(dateTime[1]);
  const month = Number(dateTime[2]);
  const day = Number(dateTime[3]);
  const hour = Number(dateTime[4]);
  const minute = Number(dateTime[5]);
  const second = dateTime[6] ? Number(dateTime[6]) : 0;
  const offset = dateTime[7];

  let timestamp: number;
  if (offset) {
    const offsetMs = parseOffsetMs(offset);
    if (offsetMs === null) return null;
    timestamp = Date.UTC(year, month - 1, day, hour, minute, second) - offsetMs;
  } else {
    timestamp = utc8Timestamp(year, month, day, hour, minute, second);
  }

  const local = utc8Parts(timestamp);
  return {
    year: local.year,
    month: local.month,
    day: local.day,
    hour: local.hour,
    minute: local.minute,
    timestamp,
  };
}

export function parsePostTimestamp(date: string): number {
  return parsePostDate(date)?.timestamp ?? Number.NEGATIVE_INFINITY;
}

export function formatDate(date: string): string {
  const parsed = parsePostDate(date);
  if (!parsed) return date;
  const day = `${parsed.year}年${parsed.month}月${parsed.day}日`;
  if (parsed.hour === null || parsed.minute === null) return day;
  const hh = String(parsed.hour).padStart(2, "0");
  const mm = String(parsed.minute).padStart(2, "0");
  return `${day} ${hh}:${mm}`;
}

export function toDateTimeAttr(date: string): string {
  const parsed = parsePostDate(date);
  if (!parsed) return date;
  const ymd = `${parsed.year}-${String(parsed.month).padStart(2, "0")}-${String(parsed.day).padStart(2, "0")}`;
  if (parsed.hour === null || parsed.minute === null) return ymd;
  const hh = String(parsed.hour).padStart(2, "0");
  const mm = String(parsed.minute).padStart(2, "0");
  return `${ymd}T${hh}:${mm}:00+08:00`;
}

export function getAllTags(posts: PostMeta[]): string[] {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
    .map(([tag]) => tag);
}
