import { describe, expect, it } from 'vitest';
import { createStyler, shouldUseColor } from '../../src/utils/ansi.js';

describe('ansi utilities', () => {
  it('wraps text with ANSI codes when enabled', () => {
    const s = createStyler(true);
    expect(s.red('err')).toBe('\u001b[31merr\u001b[39m');
    expect(s.green('ok')).toBe('\u001b[32mok\u001b[39m');
    expect(s.yellow('warn')).toBe('\u001b[33mwarn\u001b[39m');
    expect(s.cyan('url')).toBe('\u001b[36murl\u001b[39m');
    expect(s.blue('info')).toBe('\u001b[34minfo\u001b[39m');
    expect(s.gray('dim')).toBe('\u001b[90mdim\u001b[39m');
    expect(s.bold('b')).toBe('\u001b[1mb\u001b[22m');
    expect(s.dim('d')).toBe('\u001b[2md\u001b[22m');
  });

  it('returns plain text when disabled', () => {
    const s = createStyler(false);
    expect(s.red('err')).toBe('err');
    expect(s.bold('b')).toBe('b');
  });

  it('respects noColor, ci, NO_COLOR, FORCE_COLOR, and isTTY', () => {
    expect(shouldUseColor({ noColor: true, isTTY: true, env: {} })).toBe(false);
    expect(shouldUseColor({ ci: true, isTTY: true, env: {} })).toBe(false);
    expect(shouldUseColor({ isTTY: true, env: { NO_COLOR: '1' } })).toBe(false);
    expect(shouldUseColor({ isTTY: false, env: { FORCE_COLOR: '1' } })).toBe(true);
    expect(shouldUseColor({ isTTY: true, env: {} })).toBe(true);
    expect(shouldUseColor({ isTTY: false, env: {} })).toBe(false);
  });
});
