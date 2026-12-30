// File ai generated
/**
 * Convention:
 * | Colour | Purpose |
 * | :--- | :--- |
 * | red | time |
 * | magenta | process types |
 * | white | non-time numbers, threads |
 * | cyan | hostnames, strings |
 */
export const ANSI = {
  // Reset & Styles
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  italic: "\x1b[3m",
  underline: "\x1b[4m",
  blink: "\x1b[5m",
  inverse: "\x1b[7m",
  hidden: "\x1b[8m",
  strikethrough: "\x1b[9m",

  // Style Resets
  resetBoldDim: "\x1b[22m",
  resetItalic: "\x1b[23m",
  resetUnderline: "\x1b[24m",
  resetBlink: "\x1b[25m",
  resetInverse: "\x1b[27m",
  resetHidden: "\x1b[28m",
  resetStrikethrough: "\x1b[29m",

  // Standard Foreground Colors
  black: "\x1b[30m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
  defaultFg: "\x1b[39m",

  // Bright Foreground Colors
  brightBlack: "\x1b[90m",
  gray: "\x1b[90m", // Alias for brightBlack
  brightRed: "\x1b[91m",
  brightGreen: "\x1b[92m",
  brightYellow: "\x1b[93m",
  brightBlue: "\x1b[94m",
  brightMagenta: "\x1b[95m",
  brightCyan: "\x1b[96m",
  brightWhite: "\x1b[97m",

  // Standard Background Colors
  bgBlack: "\x1b[40m",
  bgRed: "\x1b[41m",
  bgGreen: "\x1b[42m",
  bgYellow: "\x1b[43m",
  bgBlue: "\x1b[44m",
  bgMagenta: "\x1b[45m",
  bgCyan: "\x1b[46m",
  bgWhite: "\x1b[47m",
  defaultBg: "\x1b[49m",

  // Bright Background Colors
  bgBrightBlack: "\x1b[100m",
  bgGray: "\x1b[100m", // Alias for bgBrightBlack
  bgBrightRed: "\x1b[101m",
  bgBrightGreen: "\x1b[102m",
  bgBrightYellow: "\x1b[103m",
  bgBrightBlue: "\x1b[104m",
  bgBrightMagenta: "\x1b[105m",
  bgBrightCyan: "\x1b[106m",
  bgBrightWhite: "\x1b[107m",

  // Extended Color Helpers (256-color & 24-bit RGB)
  fg256: (code: number) => `\x1b[38;5;${code}m`,
  bg256: (code: number) => `\x1b[48;5;${code}m`,
  fgRgb: (r: number, g: number, b: number) => `\x1b[38;2;${r};${g};${b}m`,
  bgRgb: (r: number, g: number, b: number) => `\x1b[48;2;${r};${g};${b}m`,
} as const;