const SEM_NUM_TO_LABEL: Record<number, string> = {
  1: '1-1',
  2: '1-2',
  3: '2-1',
  4: '2-2',
  5: '3-1',
  6: '3-2',
  7: '4-1',
  8: '4-2',
};

export function semesterNumberToLabel(num?: number | null): string {
  if (!num) return '';
  return SEM_NUM_TO_LABEL[num] || String(num);
}

/**
 * Normalizes common semester representations to canonical "Y-S" labels (e.g., "1-1" .. "4-2").
 * Falls back to the trimmed raw string for unrecognized custom semester names.
 */
export function normalizeSemesterValue(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const s = String(raw).trim();
  if (!s) return '';

  // Already canonical: "1-1", "2 - 2", "2/2", "2.2"
  const pairMatch = s.match(/^([1-4])\s*[-/.]\s*([1-2])$/);
  if (pairMatch) {
    return `${pairMatch[1]}-${pairMatch[2]}`;
  }

  // Roman numerals: "II-II", "I-I", "IV-I"
  const romanMap: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4 };
  const romanPair = s.toUpperCase().match(/^(IV|III|II|I)\s*[-/.]\s*(II|I)$/);
  if (romanPair) {
    return `${romanMap[romanPair[1]]}-${romanMap[romanPair[2]]}`;
  }

  // Full descriptive label: "II B.Tech II Semester", "III Year I Sem"
  const fullMatch = s
    .toUpperCase()
    .match(/(IV|III|II|I|[1-4])\s*(?:B\.?\s*TECH|YEAR|YR)?\s*(?:[-,]|\s)+\s*(II|I|[1-2])\s*(?:SEMESTER|SEM)/);
  if (fullMatch) {
    const y = romanMap[fullMatch[1]] || Number(fullMatch[1]);
    const sm = romanMap[fullMatch[2]] || Number(fullMatch[2]);
    if (y >= 1 && y <= 4 && (sm === 1 || sm === 2)) {
      return `${y}-${sm}`;
    }
  }

  // Numeric semester number: "4", "Sem 4", "Semester 4", "S4"
  const numMatch = s.match(/^(?:SEMESTER|SEM|S)?\s*([1-8])$/i);
  if (numMatch) {
    const n = Number(numMatch[1]);
    return SEM_NUM_TO_LABEL[n] || String(n);
  }

  return s;
}

/**
 * Normalizes common academic year representations to "YYYY-YY" (e.g., "2024-2025" -> "2024-25").
 * Falls back to the trimmed raw string for custom formats.
 */
export function normalizeAcademicYear(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const s = String(raw).trim();
  if (!s) return '';

  // "2024-2025" or "2024 / 2025" or "2024–2025"
  const full = s.match(/^(\d{4})\s*[-/–—]\s*(\d{4})$/);
  if (full) {
    return `${full[1]}-${full[2].slice(-2)}`;
  }

  // "2024-25" or "2024 / 25" or "2024–25"
  const short = s.match(/^(\d{4})\s*[-/–—]\s*(\d{2})$/);
  if (short) {
    return `${short[1]}-${short[2]}`;
  }

  return s;
}
