export interface Styler {
  red(value: string): string;
  green(value: string): string;
  yellow(value: string): string;
  cyan(value: string): string;
  blue(value: string): string;
  gray(value: string): string;
  bold(value: string): string;
  dim(value: string): string;
}

export interface ColorOptions {
  noColor?: boolean | undefined;
  ci?: boolean | undefined;
  isTTY?: boolean | undefined;
  env?: NodeJS.ProcessEnv | undefined;
}

function wrap(code: string, close: string, enabled: boolean): (value: string) => string {
  if (!enabled) {
    return (value: string) => value;
  }
  return (value: string) => `\u001b[${code}m${value}\u001b[${close}m`;
}

export function createStyler(enabled: boolean): Styler {
  return {
    red: wrap('31', '39', enabled),
    green: wrap('32', '39', enabled),
    yellow: wrap('33', '39', enabled),
    cyan: wrap('36', '39', enabled),
    blue: wrap('34', '39', enabled),
    gray: wrap('90', '39', enabled),
    bold: wrap('1', '22', enabled),
    dim: wrap('2', '22', enabled),
  };
}

export function shouldUseColor(options: ColorOptions = {}): boolean {
  const env = options.env ?? process.env;
  if (options.noColor === true || options.ci === true) {
    return false;
  }
  if (env['NO_COLOR'] !== undefined && env['NO_COLOR'] !== '') {
    return false;
  }
  if (env['FORCE_COLOR'] !== undefined && env['FORCE_COLOR'] !== '0' && env['FORCE_COLOR'] !== '') {
    return true;
  }
  return options.isTTY ?? Boolean(process.stdout.isTTY);
}
