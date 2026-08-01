/**
 * Structured, level-filtered logger.
 *
 * Emits newline-delimited JSON to a configurable sink (stdout by default) so
 * logs are trivially machine-parseable in production. Each record carries a
 * stable schema: `ts`, `level`, `logger`, `msg`, plus optional fields.
 */
import type { LogLevel } from "../config/schema.js";

const SEVERITY: Record<LogLevel, number> = {
  trace: 10,
  debug: 20,
  info: 30,
  warn: 40,
  error: 50,
  fatal: 60,
};

export interface LogRecord {
  ts: string;
  level: LogLevel;
  logger: string;
  msg: string;
  [key: string]: unknown;
}

export type LogSink = (record: LogRecord) => void;

export interface LoggerOptions {
  level: LogLevel;
  name?: string;
  sink?: LogSink;
  /** When true, also pretty-prints to stderr for local development. */
  pretty?: boolean;
}

const DEFAULT_SINK: LogSink = (record) => {
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(record));
};

export class Logger {
  readonly level: LogLevel;
  private readonly name: string;
  private readonly sink: LogSink;
  private readonly pretty: boolean;

  constructor(opts: LoggerOptions) {
    this.level = opts.level;
    this.name = opts.name ?? "finance-consultant";
    this.sink = opts.sink ?? DEFAULT_SINK;
    this.pretty = opts.pretty ?? false;
  }

  child(name: string): Logger {
    return new Logger({
      level: this.level,
      name: `${this.name}.${name}`,
      sink: this.sink,
      pretty: this.pretty,
    });
  }

  private shouldEmit(level: LogLevel): boolean {
    return SEVERITY[level] >= SEVERITY[this.level];
  }

  private write(level: LogLevel, msg: string, fields?: Record<string, unknown>): void {
    if (!this.shouldEmit(level)) return;
    const record: LogRecord = {
      ts: new Date().toISOString(),
      level,
      logger: this.name,
      msg,
      ...(fields ?? {}),
    };
    this.sink(record);
    if (this.pretty) {
      // eslint-disable-next-line no-console
      console.error(`[${level}] ${this.name}: ${msg}`);
    }
  }

  trace(msg: string, fields?: Record<string, unknown>): void {
    this.write("trace", msg, fields);
  }
  debug(msg: string, fields?: Record<string, unknown>): void {
    this.write("debug", msg, fields);
  }
  info(msg: string, fields?: Record<string, unknown>): void {
    this.write("info", msg, fields);
  }
  warn(msg: string, fields?: Record<string, unknown>): void {
    this.write("warn", msg, fields);
  }
  error(msg: string, fields?: Record<string, unknown>): void {
    this.write("error", msg, fields);
  }
  fatal(msg: string, fields?: Record<string, unknown>): void {
    this.write("fatal", msg, fields);
  }
}

/**
 * Create a logger bound to the resolved skill configuration's log level.
 */
export function createLogger(level: LogLevel, name?: string, pretty?: boolean): Logger {
  return new Logger({ level, name, pretty });
}
