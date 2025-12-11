/**
 * Simple logger utility to control verbosity during tests
 */

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

class Logger {
  private level: LogLevel = 'info';
  private isTestMode = false;

  constructor() {
    // Detect test environment
    this.isTestMode = process.env.NODE_ENV === 'test' || 
                     process.env.VITEST === 'true' ||
                     process.argv.some(arg => arg.includes('vitest')) ||
                     process.argv.some(arg => arg.includes('bun:test'));
    
    if (this.isTestMode) {
      this.level = 'error'; // Only show errors during tests
    }
  }

  setLevel(level: LogLevel) {
    this.level = level;
  }

  private shouldLog(level: LogLevel): boolean {
    const levels = { error: 0, warn: 1, info: 2, debug: 3 };
    return levels[level] <= levels[this.level];
  }

  error(...args: any[]) {
    if (!this.isTestMode && this.shouldLog('error')) {
      console.error(...args);
    }
  }

  warn(...args: any[]) {
    if (!this.isTestMode && this.shouldLog('warn')) {
      console.warn(...args);
    }
  }

  info(...args: any[]) {
    if (!this.isTestMode && this.shouldLog('info')) {
      console.log(...args);
    }
  }

  debug(...args: any[]) {
    if (!this.isTestMode && this.shouldLog('debug')) {
      console.log(...args);
    }
  }

  // Silent methods for tests - do nothing
  silentInfo(...args: any[]) {
    if (!this.isTestMode) {
      console.log(...args);
    }
  }

  silentWarn(...args: any[]) {
    if (!this.isTestMode) {
      console.warn(...args);
    }
  }
}

export const logger = new Logger();