import type { CheckReport } from '../core/checker.js';

export function formatJsonReport(report: CheckReport): string {
  return JSON.stringify(report, null, 2);
}
