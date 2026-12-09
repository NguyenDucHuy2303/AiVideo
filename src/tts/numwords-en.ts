/**
 * English numbers in words, for Kokoro (it read "5,000" so that Whisper heard "5, 0, 0, 0") and
 * for the English check (what was meant and what Whisper wrote, "5,000", "5000" or "five
 * thousand", all compare as the same words). Years stay years: "1783" is "seventeen eighty-three".
 */
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function under1000(n: number): string {
  const h = Math.floor(n / 100), r = n % 100, out: string[] = [];
  if (h) out.push(`${ONES[h]} hundred`);
  if (r || !h) out.push(r < 20 ? ONES[r]! : `${TENS[Math.floor(r / 10)]}${r % 10 ? `-${ONES[r % 10]}` : ""}`);
  return out.join(" ");
}

/** A whole number in words ("5000" → "five thousand"); past a billion, the digits. */
export function cardinal(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n >= 1e9) return String(n);
  if (n < 1000) return under1000(n);
  const parts: string[] = [];
  for (const [size, name] of [[1e6, "million"], [1e3, "thousand"]] as const) {
    if (n >= size) { parts.push(`${under1000(Math.floor(n / size))} ${name}`); n %= size; }
  }
  if (n) parts.push(under1000(n));
  return parts.join(" ");
}

/** A year as it is said ("1783" → "seventeen eighty-three", "1900" → "nineteen hundred", "2005" → "two thousand five"). */
export function year(n: number): string {
  if (n >= 2000 && n < 2010) return cardinal(n);
  const a = Math.floor(n / 100), b = n % 100;
  return `${under1000(a)} ${b ? (b < 10 ? `oh ${ONES[b]}` : under1000(b)) : "hundred"}`;
}

/**
 * Every number of a text in words: "5,000" as an amount, a bare four-digit number from
 * 1100 to 2099 as a year, decimals as "point" digits.
 */
export function numbersInWords(text: string): string {
  return text
    .replace(/\b\d{1,3}(?:,\d{3})+\b/g, (m) => cardinal(Number(m.replace(/,/g, ""))))
    .replace(/\b(\d+)\.(\d+)\b/g, (_, a, b) => `${cardinal(Number(a))} point ${[...b].map((d: string) => ONES[Number(d)]).join(" ")}`)
    .replace(/\b\d+\b/g, (m) => { const n = Number(m); return m.length === 4 && n >= 1100 && n < 2100 ? year(n) : cardinal(n); });
}
