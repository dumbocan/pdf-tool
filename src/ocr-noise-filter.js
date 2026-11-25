// Pure port of the bench's TesseractAnomi noise filter
// (/home/jmon/tesoc/ocr_bench/engines.py filter_noise), plus the accent
// normalization helper the acceptance check needs. Order of rules matches the
// bench recipe exactly, including the must-not-eat cases it pins.

const NOISE_SINGLE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]$|^[.,:;%€$&+-]$|^\d\.$/u;
const NOISE_STR = /^[|[\]{}<>·•°—–_=~^«»"']+$/u;

export function filterNoise(tokens) {
  const out = [];
  for (const token of tokens) {
    const text = String(token.text ?? "").trim();
    if (!text) continue;
    if (text.length === 1 && !NOISE_SINGLE.test(text)) continue;
    if (text.length <= 3 && NOISE_STR.test(text)) continue;
    const b = token.box;
    if (Array.isArray(b) && b.length >= 4) {
      const w = Math.max(1, b[2] - b[0]);
      const h = Math.max(1, b[3] - b[1]);
      if (text.length <= 3 && (h >= 4 * w || w >= 10 * h)) continue;
      if (text.length === 1 && ".-·".includes(text) && w * h < 40) continue;
    }
    let conf = token.conf ?? 100;
    if (conf <= 1.0) conf *= 100; // docTR scale 0-1; the rest is 0-100
    if (text.length <= 2 && conf < 55 && !/^\d/.test(text)) continue;
    out.push(token);
  }
  return out;
}

export function normalizeAccents(input) {
  const normalized = String(input ?? "").normalize("NFKD").replace(/\p{M}/gu, "");
  return normalized
    .replace(/€/gu, "EUR")
    .replace(/º/gu, "o")
    .replace(/[—–]/gu, "-");
}
