import { describe, expect, it } from 'vitest';
import {
  chapterColumnWidth,
  chapterTrackMinWidth,
  minWidthForWrappedLines,
} from './timelineColumns';

/** 8px per character, 4px per space, so wrap math stays obvious. */
function measure(sample: string): number {
  if (sample === ' ') return 4;
  return sample.length * 8;
}

describe('chapter column wrapping', () => {
  it('moves the next whole word to the next line instead of splitting it', () => {
    const full = measure('That old house');
    const wrapped = minWidthForWrappedLines('That old house', measure, 2);
    expect(wrapped).toBeLessThan(full);
    expect(wrapped).toBeGreaterThanOrEqual(measure('house'));
    expect(wrapped).toBeGreaterThanOrEqual(measure('That'));
  });

  it('keeps a single long word on one line', () => {
    expect(minWidthForWrappedLines('Blunderbust', measure, 2)).toBe(measure('Blunderbust'));
  });

  it('sizes a chapter from the wider of its title and subtitle', () => {
    const width = chapterColumnWidth('Maestro', 'Extraordinary circumstances overnight', measure);
    const titleOnly = chapterColumnWidth('Maestro', null, measure);
    expect(width).toBeGreaterThan(titleOnly);
  });

  it('widens a column so a setting title word is never split', () => {
    const plain = chapterColumnWidth('Maestro', null, measure);
    const wide = chapterColumnWidth('Maestro', null, measure, ['Ashville Supercalifragilistic Harbor']);
    expect(wide).toBeGreaterThan(plain);
    expect(wide).toBeGreaterThanOrEqual(measure('Supercalifragilistic') + 28);
  });

  it('grows the track past one screen when columns cannot fit in two lines', () => {
    const columns = [
      chapterColumnWidth('That old house (Clara)', null, measure),
      chapterColumnWidth('The Door Not There before', null, measure),
      chapterColumnWidth('Blunderbust and Lightening Bolts', null, measure),
    ];
    expect(chapterTrackMinWidth(columns)).toBeGreaterThan(columns[0]!);
    expect(Math.min(...columns)).toBeGreaterThanOrEqual(measure('Lightening'));
  });
});
