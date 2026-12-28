import type { CheckIssue, CheckReport } from '../core/checker.js';
import { createStyler } from '../utils/ansi.js';

export interface PrettyReporterOptions {
  color?: boolean | undefined;
}

function formatIssueLine(issue: CheckIssue, color: boolean): string {
  const s = createStyler(color);
  const badge = issue.severity === 'error' ? s.red('✖') : s.yellow('⚠');
  const lineInfo = issue.line !== undefined ? s.gray(`:${issue.line}`) : '';
  const typeTag = issue.expectedType ? s.cyan(` [@type=${issue.expectedType}]`) : '';
  const valueTag =
    issue.maskedValue !== undefined ? s.dim(` (value: ${issue.maskedValue})`) : '';

  return `  ${badge} ${s.bold(issue.key)}${lineInfo}${typeTag}  ${issue.message}${valueTag}`;
}

export function formatPrettyReport(
  report: CheckReport,
  options: PrettyReporterOptions = {},
): string {
  const color = options.color ?? false;
  const s = createStyler(color);
  const lines: string[] = [];

  const comparedTo = [report.exampleFile, report.schemaFile].filter(Boolean).join(' + ');
  lines.push(
    `${s.bold('env-doctor')} ${s.gray('—')} checking ${s.cyan(report.envFile)}${
      comparedTo ? ` against ${s.cyan(comparedTo)}` : ''
    }`,
  );
  lines.push('');

  if (report.issues.length === 0) {
    lines.push(
      `${s.green('✔')} All ${report.summary.totalExpected} expected variables are present and valid.`,
    );
    return lines.join('\n');
  }

  const errors = report.issues.filter((issue) => issue.severity === 'error');
  const warnings = report.issues.filter((issue) => issue.severity === 'warning');

  if (errors.length > 0) {
    lines.push(s.red(s.bold(`Errors (${errors.length})`)));
    for (const issue of errors) {
      lines.push(formatIssueLine(issue, color));
    }
    lines.push('');
  }

  if (warnings.length > 0) {
    lines.push(s.yellow(s.bold(`Warnings (${warnings.length})`)));
    for (const issue of warnings) {
      lines.push(formatIssueLine(issue, color));
    }
    lines.push('');
  }

  const statusText = report.ok
    ? s.green(s.bold('PASS'))
    : s.red(s.bold('FAIL'));
  const summaryParts = [
    `${report.summary.errors} error(s)`,
    `${report.summary.warnings} warning(s)`,
    `${report.summary.totalFound}/${report.summary.totalExpected} keys found`,
  ];
  if (report.strict) {
    summaryParts.push('strict mode');
  }

  lines.push(`${statusText}  ${summaryParts.join(' · ')}`);

  if (report.summary.missing > 0 || report.summary.empty > 0) {
    lines.push(
      s.dim('Tip: run `env-doctor --fix` to interactively fill missing or empty variables.'),
    );
  }

  return lines.join('\n');
}
