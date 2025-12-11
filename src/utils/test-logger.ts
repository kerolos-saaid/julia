/**
 * Test Logger - Silences console output during tests
 */

const isTestMode = process.env.NODE_ENV === 'test' || 
                  process.env.VITEST === 'true' ||
                  process.argv.some(arg => arg.includes('vitest')) ||
                  process.argv.some(arg => arg.includes('bun:test'));

// Override console methods during tests to reduce noise
if (isTestMode) {
  const originalConsole = { ...console };
  
  console.log = () => {}; // Silent
  console.info = () => {}; // Silent
  console.warn = () => {}; // Silent
  console.debug = () => {}; // Silent
  
  // Keep error logging for actual errors
  console.error = originalConsole.error;
  
  // Provide a way to force logging if needed
  (console as any).forceLog = originalConsole.log;
  (console as any).forceWarn = originalConsole.warn;
  (console as any).forceInfo = originalConsole.info;
}

export { isTestMode };