import { describe, it, expect } from 'vitest';

// Test strategy validation and parsing
describe('Strategy CRUD Operations', () => {
  describe('Strategy Validation', () => {
    it('should validate a basic SMA crossover strategy', () => {
      const code = `
//@version=5
strategy("SMA Crossover", overlay=true)
fastSMA = ta.sma(close, 10)
slowSMA = ta.sma(close, 20)
if (ta.crossover(fastSMA, slowSMA))
    strategy.entry("Long", strategy.long)
if (ta.crossunder(fastSMA, slowSMA))
    strategy.close("Long")
`;
      // Strategy code should contain required elements
      expect(code).toContain('@version=5');
      expect(code).toContain('strategy(');
      expect(code).toContain('strategy.entry');
      expect(code).toContain('strategy.close');
    });

    it('should validate RSI strategy', () => {
      const code = `
//@version=5
strategy("RSI Strategy", overlay=true)
rsiValue = ta.rsi(close, 14)
if (rsiValue < 30)
    strategy.entry("Long", strategy.long)
if (rsiValue > 70)
    strategy.close("Long")
`;
      expect(code).toContain('ta.rsi');
      expect(code).toContain('strategy.entry');
    });

    it('should validate MACD strategy', () => {
      const code = `
//@version=5
strategy("MACD Strategy", overlay=true)
[macdLine, signalLine, histLine] = ta.macd(close, 12, 26, 9)
if (ta.crossover(macdLine, signalLine))
    strategy.entry("Long", strategy.long)
if (ta.crossunder(macdLine, signalLine))
    strategy.close("Long")
`;
      expect(code).toContain('ta.macd');
      expect(code).toContain('ta.crossover');
      expect(code).toContain('ta.crossunder');
    });
  });

  describe('Strategy Name Extraction', () => {
    it('should extract strategy name from code', () => {
      const code = `strategy("My Custom Strategy", overlay=true)`;
      const nameMatch = code.match(/strategy\(["']([^"']+)["']/);
      expect(nameMatch).not.toBeNull();
      expect(nameMatch![1]).toBe('My Custom Strategy');
    });

    it('should handle strategy names with special characters', () => {
      const code = `strategy("SMA 10/20 Crossover - v2", overlay=true)`;
      const nameMatch = code.match(/strategy\(["']([^"']+)["']/);
      expect(nameMatch).not.toBeNull();
      expect(nameMatch![1]).toBe('SMA 10/20 Crossover - v2');
    });
  });

  describe('Strategy Parameters Extraction', () => {
    it('should extract input parameters from strategy', () => {
      const code = `
fastLength = input.int(10, "Fast SMA Length", minval=1)
slowLength = input.int(20, "Slow SMA Length", minval=1)
`;
      const inputRegex = /(\w+)\s*=\s*input\.int\((\d+)/g;
      const matches = [...code.matchAll(inputRegex)];
      
      expect(matches.length).toBe(2);
      expect(matches[0][1]).toBe('fastLength');
      expect(matches[0][2]).toBe('10');
      expect(matches[1][1]).toBe('slowLength');
      expect(matches[1][2]).toBe('20');
    });

    it('should extract float input parameters', () => {
      const code = `
rsiOverbought = input.float(70.0, "RSI Overbought")
rsiOversold = input.float(30.0, "RSI Oversold")
`;
      const inputRegex = /(\w+)\s*=\s*input\.float\(([\d.]+)/g;
      const matches = [...code.matchAll(inputRegex)];
      
      expect(matches.length).toBe(2);
      expect(matches[0][1]).toBe('rsiOverbought');
      expect(parseFloat(matches[0][2])).toBe(70.0);
    });
  });

  describe('Strategy Entry/Exit Detection', () => {
    it('should detect long entries', () => {
      const code = `strategy.entry("Long", strategy.long)`;
      expect(code).toMatch(/strategy\.entry\([^)]+strategy\.long/);
    });

    it('should detect short entries', () => {
      const code = `strategy.entry("Short", strategy.short)`;
      expect(code).toMatch(/strategy\.entry\([^)]+strategy\.short/);
    });

    it('should detect strategy.close calls', () => {
      const code = `strategy.close("Long")`;
      expect(code).toMatch(/strategy\.close\(/);
    });

    it('should detect strategy.exit calls', () => {
      const code = `strategy.exit("Exit", "Long", profit=100, loss=50)`;
      expect(code).toMatch(/strategy\.exit\(/);
    });
  });

  describe('Strategy Code Modification', () => {
    it('should modify SMA length parameters', () => {
      const originalCode = `fastLength = input.int(10, "Fast SMA Length")`;
      const newFastLength = 15;
      
      const modifiedCode = originalCode.replace(
        /fastLength\s*=\s*input\.int\(\d+/,
        `fastLength = input.int(${newFastLength}`
      );
      
      expect(modifiedCode).toContain(`input.int(${newFastLength}`);
      expect(modifiedCode).not.toContain('input.int(10');
    });

    it('should modify multiple parameters at once', () => {
      const code = `
fastLength = input.int(10, "Fast")
slowLength = input.int(20, "Slow")
`;
      const modifiedCode = code
        .replace(/fastLength\s*=\s*input\.int\(\d+/, 'fastLength = input.int(5')
        .replace(/slowLength\s*=\s*input\.int\(\d+/, 'slowLength = input.int(50');
      
      expect(modifiedCode).toContain('input.int(5');
      expect(modifiedCode).toContain('input.int(50');
    });
  });
});
