export type LogLevel = "debug" | "info" | "warn" | "error" | "silent"
export type LogContext = Record<string, unknown>

export interface Logger {
  debug(message: string, context?: LogContext): void
  info(message: string, context?: LogContext): void
  warn(message: string, context?: LogContext): void
  error(message: string, context?: LogContext): void
}

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 }

/** Structured, level-filtered console logger. One JSON line per entry. */
export function createConsoleLogger(level: LogLevel = "info", base: LogContext = {}): Logger {
  const write = (at: Exclude<LogLevel, "silent">, message: string, context?: LogContext) => {
    if (ORDER[at] < ORDER[level]) return
    const line = JSON.stringify({ level: at, time: new Date().toISOString(), message, ...base, ...context })
    if (at === "error") console.error(line)
    else if (at === "warn") console.warn(line)
    else console.log(line)
  }
  return {
    debug: (m, c) => write("debug", m, c),
    info: (m, c) => write("info", m, c),
    warn: (m, c) => write("warn", m, c),
    error: (m, c) => write("error", m, c),
  }
}

export const silentLogger: Logger = createConsoleLogger("silent")
