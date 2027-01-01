/** Answers worked out on this Mac, with no network. Returns null for anything not understood in full. */

const ZONES: Record<string, string> = {
  pst: "America/Los_Angeles", pdt: "America/Los_Angeles", pt: "America/Los_Angeles", pacific: "America/Los_Angeles",
  sf: "America/Los_Angeles", "san francisco": "America/Los_Angeles", seattle: "America/Los_Angeles", la: "America/Los_Angeles",
  "las vegas": "America/Los_Angeles", "san diego": "America/Los_Angeles", california: "America/Los_Angeles",
  mst: "America/Denver", mdt: "America/Denver", mt: "America/Denver",
  cst: "America/Chicago", cdt: "America/Chicago", ct: "America/Chicago", austin: "America/Chicago", dallas: "America/Chicago", houston: "America/Chicago",
  est: "America/New_York", edt: "America/New_York", et: "America/New_York", eastern: "America/New_York", nyc: "America/New_York",
  boston: "America/New_York", washington: "America/New_York", miami: "America/New_York", atlanta: "America/New_York",
  utc: "UTC", gmt: "UTC", z: "UTC", bst: "Europe/London", uk: "Europe/London", england: "Europe/London", edinburgh: "Europe/London", manchester: "Europe/London",
  cet: "Europe/Paris", cest: "Europe/Paris", france: "Europe/Paris", germany: "Europe/Berlin", munich: "Europe/Berlin", barcelona: "Europe/Madrid", milan: "Europe/Rome",
  jst: "Asia/Tokyo", japan: "Asia/Tokyo", kyoto: "Asia/Tokyo", osaka: "Asia/Tokyo", ist: "Asia/Kolkata", india: "Asia/Kolkata", mumbai: "Asia/Kolkata",
  delhi: "Asia/Kolkata", bangalore: "Asia/Kolkata", sgt: "Asia/Singapore", hkt: "Asia/Hong_Kong", beijing: "Asia/Shanghai", china: "Asia/Shanghai",
  aest: "Australia/Melbourne", aedt: "Australia/Melbourne", canberra: "Australia/Sydney", acst: "Australia/Adelaide", acdt: "Australia/Adelaide",
  awst: "Australia/Perth", nzst: "Pacific/Auckland", nzdt: "Pacific/Auckland", nz: "Pacific/Auckland", "new zealand": "Pacific/Auckland", wellington: "Pacific/Auckland",
};
for (const zone of Intl.supportedValuesOf("timeZone")) {
  const city = zone.split("/").pop()!.replace(/_/g, " ").toLowerCase();
  ZONES[city] ??= zone;
}

const DAY = 86_400_000;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const TIME = String.raw`(noon|midday|midnight|\d{1,2}(?:[:.]\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)|\d{1,2}:\d{2})`;

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WHEN = String.raw`(?:\s+(?:on\s+)?(today|tomorrow|${WEEKDAYS.join("|")}))?`;

type Wall = { y: number; mo: number; d: number; h: number; mi: number };

function wall(at: number, tz: string): Wall {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
      .formatToParts(at)
      .map((x) => [x.type, Number(x.value)]),
  );
  return { y: p.year!, mo: p.month! - 1, d: p.day!, h: p.hour!, mi: p.minute! };
}
const asUtc = (w: Wall) => Date.UTC(w.y, w.mo, w.d, w.h, w.mi);

/** The instant at which clocks in `tz` show `w`. */
function instant(w: Wall, tz: string): number {
  const target = asUtc(w);
  let at = target;
  for (let i = 0; i < 3; i++) at += target - asUtc(wall(at, tz));
  return at;
}

/** When clocks in `tz` next show `t`, or show it on the named day. */
function onDay(t: { h: number; mi: number }, when: string | undefined, now: number, tz: string, next: boolean): number {
  const w = wall(now, tz);
  const weekday = WEEKDAYS.indexOf(when ?? "");
  const shift = (days: number) => {
    const d = new Date(Date.UTC(w.y, w.mo, w.d + days));
    return instant({ y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), ...t }, tz);
  };
  if (when === "tomorrow") return shift(1);
  const ahead = weekday < 0 ? 0 : (weekday - new Date(Date.UTC(w.y, w.mo, w.d)).getUTCDay() + 7) % 7;
  const at = shift(ahead);
  return next && at <= now && when !== "today" ? shift(ahead + (weekday < 0 ? 1 : 7)) : at;
}

function parseTime(text: string): { h: number; mi: number } | null {
  const t = text.toLowerCase().replace(/[\s]|\.(?=m|$)/g, "");
  if (t === "noon" || t === "midday") return { h: 12, mi: 0 };
  if (t === "midnight") return { h: 0, mi: 0 };
  const m = /^(\d{1,2})(?:[:.](\d{2}))?(am|pm)?$/.exec(t);
  if (!m) return null;
  let h = Number(m[1]);
  const mi = Number(m[2] ?? 0);
  if (mi > 59 || (m[3] ? h < 1 || h > 12 : h > 23)) return null;
  if (m[3]) h = (h % 12) + (m[3] === "pm" ? 12 : 0);
  return { h, mi };
}

const zoneOf = (name: string | undefined, here: string) =>
  !name || /^(here|local|my time)$/.test(name) ? here : ZONES[name.replace(/\s+time$/, "").trim()];
const clock = (at: number, tz: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(at).replace(/\u202f/g, " ");
const day = (at: number, tz: string) => new Intl.DateTimeFormat("en-AU", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(at);
const place = (tz: string) => (tz === "UTC" ? "UTC" : tz.split("/").pop()!.replace(/_/g, " "));
const plural = (n: number, unit: string) => `${n.toLocaleString("en-US")} ${unit}${n === 1 ? "" : "s"}`;

function length(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 60_000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h ? plural(h, "hour") : "", m || !h ? plural(m, "minute") : ""].filter(Boolean).join(" ");
}

function times(q: string, now: number, here: string): string | null {
  let m = new RegExp(String.raw`^(?:how (?:long|much (?:time|longer))|how many (?:hours|minutes)(?: and minutes)?|time)(?: is it| is there| is left| left| do i have| have i got)*\s+(?:until|till|til|to|before)\s+(?:it'?s\s+)?${TIME}${WHEN}(?:\s+(?:in\s+)?(.+))?$`).exec(q);
  if (m) {
    const t = parseTime(m[1]!);
    const tz = zoneOf(m[3], here);
    if (!t || !tz) return null;
    const at = onDay(t, m[2], now, tz, true);
    if (at <= now) return null;
    const there = tz === here ? `${clock(at, here)} on ${day(at, here)}` : `${clock(at, tz)} in ${place(tz)} is ${clock(at, here)} on ${day(at, here)} here`;
    return `**${length(at - now)}**\n\n${there}.`;
  }
  m = /^(?:what(?:'s| is)? (?:the )?(?:current )?time(?: is it)?(?: right)?(?: now)?|(?:current )?time|what time is it(?: right)?(?: now)?)(?: in (.+?))?(?: right now| now)?$/.exec(q);
  if (m) {
    const tz = zoneOf(m[1], here);
    return tz ? `**${clock(now, tz)}**\n\n${day(now, tz)}, ${place(tz)}.` : null;
  }
  m = new RegExp(String.raw`^(?:what(?:'s| is)? (?:time is )?|when is |convert )?${TIME}${WHEN}\s+(?:in\s+)?(.+?)(?:\s+(?:(?:is )?what time in|in|to)\s+(.+?))?(?: time)?$`).exec(q);
  if (m) {
    const t = parseTime(m[1]!);
    const from = zoneOf(m[3], here);
    const to = zoneOf(m[4], here);
    if (!t || !from || !to || from === to) return null;
    const at = onDay(t, m[2], now, from, false);
    return `**${clock(at, to)}** ${day(at, to)}, ${place(to)}\n\n${clock(at, from)} ${day(at, from)}, ${place(from)}.`;
  }
  return null;
}

function dates(q: string, now: number, here: string): string | null {
  const m = /^(?:how (?:many days|long)(?: is it| is there| are there| left)*|days)\s+(?:until|till|til|to|before)\s+(.+)$/.exec(q);
  if (!m) return null;
  const text = m[1]!.replace(/(\d)(st|nd|rd|th)\b/g, "$1").replace(/,|\bof\b|\bthe\b/g, " ").replace(/\s+/g, " ").trim();
  const named: Record<string, string> = { christmas: "25 dec", xmas: "25 dec", "christmas day": "25 dec", "new year": "1 jan", "new years": "1 jan", "new year's": "1 jan", "new year's day": "1 jan", halloween: "31 oct", "valentine's day": "14 feb" };
  const d = /^(\d{1,2}) ([a-z]{3,9})(?: (\d{4}))?$/.exec(named[text] ?? text.replace(/^([a-z]{3,9}) (\d{1,2})\b/, "$2 $1"));
  if (!d) return null;
  const mo = MONTHS.indexOf(d[2]!.slice(0, 3));
  const full = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"][mo];
  if (!full || (!full.startsWith(d[2]!) && d[2] !== "sept")) return null;
  const w = wall(now, here);
  const today = Date.UTC(w.y, w.mo, w.d);
  let at = Date.UTC(Number(d[3] ?? w.y), mo, Number(d[1]));
  if (new Date(at).getUTCMonth() !== mo) return null;
  if (!d[3] && at < today) at = Date.UTC(w.y + 1, mo, Number(d[1]));
  const n = Math.round((at - today) / DAY);
  const when = new Intl.DateTimeFormat("en-AU", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(at);
  return n < 0 ? `**${plural(-n, "day")} ago**\n\n${when}.` : `**${n ? plural(n, "day") : "Today"}**\n\n${when}.`;
}

// Each unit is [kind, size in the kind's base unit].
const UNITS: Record<string, [string, number]> = {};
const unit = (kind: string, size: number, names: string) => names.split(" ").forEach((n) => (UNITS[n] = [kind, size]));
unit("length", 0.001, "mm millimetre millimetres millimeter millimeters");
unit("length", 0.01, "cm centimetre centimetres centimeter centimeters");
unit("length", 1, "m metre metres meter meters");
unit("length", 1000, "km kms kilometre kilometres kilometer kilometers");
unit("length", 0.0254, "in inch inches");
unit("length", 0.3048, "ft foot feet");
unit("length", 0.9144, "yd yard yards");
unit("length", 1609.344, "mi mile miles");
unit("mass", 0.001, "g gram grams");
unit("mass", 1, "kg kgs kilo kilos kilogram kilograms");
unit("mass", 0.45359237, "lb lbs pound pounds");
unit("mass", 0.028349523125, "oz ounce ounces");
unit("mass", 6.35029318, "stone");
unit("volume", 0.001, "ml millilitre millilitres milliliter milliliters");
unit("volume", 1, "l litre litres liter liters");
unit("speed", 1, "kmh kph km/h");
unit("speed", 1.609344, "mph");
unit("time", 1, "second seconds sec secs");
unit("time", 60, "minute minutes min mins");
unit("time", 3600, "hour hours hr hrs");
unit("time", 86400, "day days");
unit("time", 604800, "week weeks");
const TEMP: Record<string, "c" | "f"> = { c: "c", "°c": "c", celsius: "c", centigrade: "c", f: "f", "°f": "f", fahrenheit: "f" };

const num = (n: number) => Number(n.toPrecision(12)).toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 1 ? 8 : 6 });
const short = (n: number) => Number(n.toPrecision(Math.abs(n) >= 1000 ? 7 : 5)).toLocaleString("en-US", { maximumFractionDigits: 6 });

function units(q: string): string | null {
  const m = /^(-?[\d,]*\.?\d+)\s*(?:degrees?\s*)?([a-z°/]+)\s+(?:in|to|into|as)\s+(?:degrees?\s*)?([a-z°/]+)$/.exec(q);
  if (!m) return null;
  const n = Number(m[1]!.replace(/,/g, ""));
  const from = m[2]!;
  const to = m[3]!;
  const a = TEMP[from];
  const b = TEMP[to];
  if (a && b && a !== b) return `**${short(a === "f" ? ((n - 32) * 5) / 9 : (n * 9) / 5 + 32)}°${b.toUpperCase()}**\n\n${num(n)}°${a.toUpperCase()}.`;
  const x = UNITS[from];
  const y = UNITS[to];
  return x && y && x[0] === y[0] ? `**${short((n * x[1]) / y[1])} ${to}**\n\n${num(n)} ${from}.` : null;
}

function maths(q: string): string | null {
  const s = q.replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/(\d)\s*[x×]\s*(?=[\d(])/g, "$1*").replace(/÷/g, "/").replace(/\*\*/g, "^")
    .replace(/\bplus\b/g, "+").replace(/\bminus\b/g, "-").replace(/\b(times|multiplied by)\b/g, "*").replace(/\bdivided by\b/g, "/")
    .replace(/%\s*of\b/g, "/100*").replace(/\bpercent of\b/g, "/100*");
  // "10% off 50" and "50 + 10%" mean different things to different people, so a bare % goes to the model.
  if (!/^[\d.\s+\-*/^()]+$/.test(s) || !/\d\s*[+\-*/^)]/.test(s)) return null;
  // A lone 24/7 or 2027-01-01 is a phrase or a date, not a sum.
  if (/^\d+\/\d+\/\d+$|^\d{4}-\d{1,2}-\d{1,2}$|^24\/7$/.test(s.trim())) return null;
  const tokens = s.match(/\d+\.?\d*|\.\d+|[+\-*/^()]/g) ?? [];
  if (tokens.join("") !== s.replace(/\s/g, "") || /[\d.]\s+[\d.]/.test(s)) return null;
  let i = 0;
  const sum = (): number => {
    let v = product();
    while (tokens[i] === "+" || tokens[i] === "-") v = tokens[i++] === "+" ? v + product() : v - product();
    return v;
  };
  const product = (): number => {
    let v = signed();
    while (tokens[i] === "*" || tokens[i] === "/") v = tokens[i++] === "*" ? v * signed() : v / signed();
    return v;
  };
  const signed = (): number => {
    if (tokens[i] === "-") return i++, -signed();
    const base = atom();
    return tokens[i] === "^" ? (i++, base ** signed()) : base;
  };
  const atom = (): number => {
    const t = tokens[i++];
    if (t !== "(") return t && /\d/.test(t) ? Number(t) : NaN;
    const v = sum();
    return tokens[i++] === ")" ? v : NaN;
  };
  const v = sum();
  return i === tokens.length && Number.isFinite(v) ? `**${num(v)}**` : null;
}

export function answerLocally(question: string, now = Date.now(), here = Intl.DateTimeFormat().resolvedOptions().timeZone): string | null {
  const q = question.trim().toLowerCase().replace(/[’]/g, "'").replace(/[?=\s]+$/, "").replace(/\s+/g, " ");
  const bare = q.replace(/^(?:what(?:'s| is)|calculate|convert|how much is)\s+/, "");
  return times(q, now, here) ?? dates(q, now, here) ?? units(bare) ?? maths(bare);
}
