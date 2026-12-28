import type { CheckReport } from '../core/checker.js';
import { formatGithubReport } from './github.js';
import { formatJsonReport } from './json.js';
import { formatPrettyReport } from './pretty.js';

export type OutputFormat = 'pretty' | 'json' | 'github';

export interface FormatReportOptions {
  color?: boolean | undefined;
}

export function formatReport(
  report: CheckReport,
  format: OutputFormat,
  options: FormatReportOptions = {},
): string {
  switch (format) {
    case 'json':
      return formatJsonReport(report);
    case 'github':
      return formatGithubReport(report);
    case 'pretty':
    default:
      return formatPrettyReport(report, options);
  }
}

export { formatGithubReport } from './github.js';
export { formatJsonReport } from './json.js';
export { formatPrettyReport } from './pretty.js';
