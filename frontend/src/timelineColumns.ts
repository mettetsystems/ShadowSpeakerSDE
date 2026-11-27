/** Horizontal padding inside a chapter heading button, in CSS pixels. */
export const CHAPTER_COLUMN_PADDING_PX = 28;

/** Columns stay at least this wide so short titles are still usable. */
export const CHAPTER_COLUMN_FLOOR_PX = 120;

export const CHAPTER_COLUMN_GAP_PX = 9;

/** Matches the timeline's fixed row-label column (11rem). */
export const CHAPTER_LABEL_COLUMN_PX = 176;

/**
 * Smallest width at which `text` wraps onto at most `lines` lines.
 * Breaks only between words, so the result is never narrower than the longest word.
 */
export function minWidthForWrappedLines(
  text: string,
  measure: (sample: string) => number,
  lines = 2,
): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 0;
  const space = measure(' ');
  const widths = words.map((word) => measure(word));
  const longest = Math.max(...widths);
  const full =
    widths.reduce((sum, width) => sum + width, 0) + space * Math.max(words.length - 1, 0);
  if (lines <= 1 || words.length === 1) return full;

  const fits = (maxWidth: number) => {
    let lineWidth = 0;
    let used = 1;
    for (const word of widths) {
      const next = lineWidth === 0 ? word : lineWidth + space + word;
      if (lineWidth > 0 && next > maxWidth) {
        used += 1;
        if (used > lines) return false;
        lineWidth = word;
      } else {
        lineWidth = next;
      }
    }
    return used <= lines;
  };

  if (fits(longest)) return longest;
  let low = longest;
  let high = full;
  while (high - low > 0.5) {
    const mid = (low + high) / 2;
    if (fits(mid)) high = mid;
    else low = mid;
  }
  return high;
}

export function chapterColumnWidth(
  title: string,
  subtitle: string | null | undefined,
  measure: (sample: string) => number,
  extraTexts: readonly string[] = [],
): number {
  const heading = minWidthForWrappedLines(title || 'Untitled', measure, 2);
  const sub = subtitle?.trim() ? minWidthForWrappedLines(subtitle, measure, 2) : 0;
  const longestWord = [title || 'Untitled', subtitle ?? '', ...extraTexts]
    .join(' ')
    .split(/\s+/)
    .filter(Boolean)
    .reduce((max, word) => Math.max(max, measure(word)), 0);
  return Math.ceil(
    Math.max(heading, sub, longestWord, CHAPTER_COLUMN_FLOOR_PX) + CHAPTER_COLUMN_PADDING_PX,
  );
}

export function chapterTrackMinWidth(columnWidths: number[]): number {
  if (columnWidths.length === 0) return 0;
  const gaps = CHAPTER_COLUMN_GAP_PX * Math.max(columnWidths.length - 1, 0);
  return columnWidths.reduce((sum, width) => sum + width, 0) + gaps;
}
