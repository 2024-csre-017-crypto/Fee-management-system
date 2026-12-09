import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSyllabusTextFromPdf } from './pdfTextSyllabusParser';

test('parseSyllabusTextFromPdf extracts chapters, topics, practicals, and smart syllabus exclusions accurately', () => {
  const samplePdfText = `
    BISE Lahore Smart Syllabus (ALP) 2026-27
    Chapter 1: Physical Quantities & Measurement
    Base and Derived Quantities
    Vernier Callipers
    Screw Gauge
    Practical: Determine diameter using Vernier Callipers
    Excluded: Exercise 1.5 numericals omitted

    Chapter 2: Kinematics
    Scalars and Vectors
    Equations of Motion
  `;

  const parsed = parseSyllabusTextFromPdf(samplePdfText);
  assert.equal(parsed.smartSyllabusApplied, true);
  assert.equal(parsed.units.length, 2);
  assert.equal(parsed.units[0].unitNumber, 'Chapter 1');
  assert.equal(parsed.units[0].title, 'Physical Quantities & Measurement');
  assert.equal(parsed.units[0].topics.length, 3);
  assert.equal(parsed.units[0].practicals.length, 1);
  assert.ok(parsed.excludedSummary.includes('Exercise 1.5'));
});
