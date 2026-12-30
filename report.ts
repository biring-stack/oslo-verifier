/*
 * REPORT · what the client receives.
 * The report renders a Findings object into a Markdown string.
 * It shows the verdict first, then any numeric data, and finally evidence links.
 */

export type Findings = {
  title: string;
  points: string[];
  evidence: string[];
  data?: unknown; // optional numeric or structured data to display
};

/**
 * Render a Findings object into a Markdown string.
 *
 * The output format is:
 *   ## <title>
 *   **Verdict:** <first point>
 *   <numeric data section if present>
 *   - <point 1>
 *   - <point 2>
 *   ...
 *   **Evidence:**
 *   - <evidence 1>
 *   - <evidence 2>
 *
 * The first point is treated as the overall verdict (SAFE / CAUTION / DANGER).
 */
export function render(f: Findings): string {
  const lines: string[] = [];

  // Title
  lines.push(`## ${f.title}`);
  lines.push('');

  // Verdict – first point
  if (f.points.length > 0) {
    lines.push(`**Verdict:** ${f.points[0]}`);
    lines.push('');
  }

  // Numeric data section
  if (f.data) {
    // Pretty‑print JSON but keep it readable
    const json = JSON.stringify(f.data, null, 2);
    lines.push('**Data:**');
    lines.push('');
    lines.push('```json');
    lines.push(json);
    lines.push('```');
    lines.push('');
  }

  // Remaining points
  if (f.points.length > 1) {
    lines.push('**Findings:**');
    lines.push('');
    for (const p of f.points.slice(1)) {
      lines.push(`- ${p}`);
    }
    lines.push('');
  }

  // Evidence links
  if (f.evidence.length > 0) {
    lines.push('**Evidence:**');
    lines.push('');
    for (const ev of f.evidence) {
      lines.push(`- ${ev}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
