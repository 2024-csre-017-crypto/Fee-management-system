export interface ExtractedPdfUnit {
  unitNumber: string;
  title: string;
  topics: string[];
  practicals: string[];
  excludedPortions: string[];
  estimatedWeight: number;
}

/**
 * Deterministically extracts explicit chapter / unit headings and subtopics from
 * selectable PDF text without inventing or fabricating missing entries.
 */
export function parseSyllabusTextFromPdf(rawText: string): {
  units: ExtractedPdfUnit[];
  smartSyllabusApplied: boolean;
  excludedSummary: string;
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 3);

  const units: ExtractedPdfUnit[] = [];
  const excludedLines: string[] = [];
  const smartSyllabusApplied = /\bsmart\s+syllabus|\balp\b|\baccelerated\s+learning\s+program|\bdeleted\s+portions?/i.test(
    rawText
  );

  const chapterRegex =
    /^(?:(chapter|unit|lesson|module|section|ch\.?)\s+(\d+|[ivx]+))[\s:\-–—.]+(.{3,120})$/i;
  const numberedRegex = /^(\d{1,2})\.\s+([A-Z][A-Za-z0-9 ,&'()\-–—/]{3,100})$/;

  let currentUnit: ExtractedPdfUnit | null = null;

  for (const line of lines) {
    if (/\b(excluded|deleted|omitted|not\s+included)\b/i.test(line)) {
      excludedLines.push(line.slice(0, 120));
      if (currentUnit && currentUnit.excludedPortions.length < 4) {
        currentUnit.excludedPortions.push(line.slice(0, 100));
      }
      continue;
    }

    const chMatch = line.match(chapterRegex);
    if (chMatch) {
      const label = chMatch[1].replace(/\.$/, '');
      const num = chMatch[2];
      const title = chMatch[3].replace(/\.{2,}\s*\d+$/, '').trim();
      if (title.length >= 3) {
        currentUnit = {
          unitNumber: `${label.charAt(0).toUpperCase()}${label.slice(1).toLowerCase()} ${num}`,
          title,
          topics: [],
          practicals: [],
          excludedPortions: [],
          estimatedWeight: 1,
        };
        units.push(currentUnit);
        continue;
      }
    }

    const numMatch = line.match(numberedRegex);
    if (numMatch) {
      const num = numMatch[1];
      const title = numMatch[2].replace(/\.{2,}\s*\d+$/, '').trim();
      currentUnit = {
        unitNumber: `Chapter ${num}`,
        title,
        topics: [],
        practicals: [],
        excludedPortions: [],
        estimatedWeight: 1,
      };
      units.push(currentUnit);
      continue;
    }

    if (currentUnit) {
      if (/\bpractical\b/i.test(line) && currentUnit.practicals.length < 3) {
        currentUnit.practicals.push(line.slice(0, 100));
      } else if (
        currentUnit.topics.length < 6 &&
        line.length <= 90 &&
        !/^(page|table\s+of\s+contents|syllabus|bise|pctb|pectaa)\b/i.test(line)
      ) {
        currentUnit.topics.push(line.replace(/\.{2,}\s*\d+$/, '').trim());
        if (currentUnit.topics.length >= 4) {
          currentUnit.estimatedWeight = 2;
        }
      }
    }
  }

  return {
    units,
    smartSyllabusApplied,
    excludedSummary: excludedLines.slice(0, 3).join('; '),
  };
}
