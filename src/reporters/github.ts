import type { CheckReport } from '../core/checker.js';

function escapeProperty(value: string): string {
  return value
    .replace(/%/g, '%25')
    .replace(/\r/g, '%0D')
    .replace(/\n/g, '%0A')
    .replace(/:/g, '%3A')
    .replace(/,/g, '%2C');
}

function escapeData(value: string): string {
  return value.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

export function formatGithubReport(report: CheckReport): string {
  if (report.issues.length === 0) {
    return `::notice title=env-doctor::All ${report.summary.totalExpected} environment variables in ${escapeData(report.envFile)} are valid.`;
  }

  const lines = report.issues.map((issue) => {
    const level = issue.severity === 'error' ? 'error' : 'warning';
    const file =
      issue.code === 'MISSING_KEY' && report.exampleFile !== undefined
        ? report.exampleFile
        : report.envFile;
    const props = [`file=${escapeProperty(file)}`];
    if (issue.line !== undefined) {
      props.push(`line=${issue.line}`);
    }
    props.push(`title=${escapeProperty(`env-doctor: ${issue.code} (${issue.key})`)}`);

    const suffix =
      issue.maskedValue !== undefined ? ` (value: ${issue.maskedValue})` : '';
    return `::${level} ${props.join(',')}::${escapeData(issue.message + suffix)}`;
  });

  return lines.join('\n');
}
