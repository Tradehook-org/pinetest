/**
 * Pine Script Parser and Validator
 * Parses TradingView Pine Script strategy code and extracts trading signals
 */

export interface ParseError {
  line: number;
  column: number;
  message: string;
}

export interface ParsedVariable {
  name: string;
  type: string;
  value?: string;
}

export interface ParsedIndicator {
  name: string;
  params: Record<string, any>;
}

export interface ParsedSignal {
  type: 'entry' | 'exit';
  side: 'long' | 'short';
  condition: string;
  orderType: 'market' | 'limit' | 'stop';
  price?: string;
  quantity?: string;
  id?: string;
}

export interface ParseResult {
  isValid: boolean;
  errors: ParseError[];
  warnings: string[];
  variables: ParsedVariable[];
  indicators: ParsedIndicator[];
  signals: ParsedSignal[];
  strategySettings: {
    title?: string;
    overlay?: boolean;
    pyramiding?: number;
    defaultQty?: number;
    defaultQtyType?: string;
    commission?: number;
    slippage?: number;
  };
}

// Built-in Pine Script functions
const BUILTIN_FUNCTIONS = [
  'strategy', 'strategy.entry', 'strategy.exit', 'strategy.close', 'strategy.close_all',
  'strategy.order', 'strategy.cancel', 'strategy.cancel_all',
  'ta.sma', 'ta.ema', 'ta.wma', 'ta.rma', 'ta.vwma',
  'ta.rsi', 'ta.macd', 'ta.stoch', 'ta.cci', 'ta.atr',
  'ta.bb', 'ta.kc', 'ta.donchian',
  'ta.crossover', 'ta.crossunder', 'ta.cross',
  'ta.highest', 'ta.lowest', 'ta.highestbars', 'ta.lowestbars',
  'ta.change', 'ta.mom', 'ta.roc',
  'ta.tr', 'ta.atr', 'ta.supertrend',
  'math.abs', 'math.max', 'math.min', 'math.round', 'math.floor', 'math.ceil',
  'math.sqrt', 'math.pow', 'math.log', 'math.exp',
  'input', 'input.int', 'input.float', 'input.bool', 'input.string', 'input.source',
  'plot', 'plotshape', 'plotchar', 'plotarrow', 'bgcolor', 'barcolor',
  'alert', 'alertcondition',
  'nz', 'na', 'fixnan',
  'str.tostring', 'str.format',
  'array.new_float', 'array.push', 'array.pop', 'array.get', 'array.set',
  'time', 'timenow', 'year', 'month', 'dayofmonth', 'dayofweek', 'hour', 'minute', 'second',
  'syminfo.ticker', 'syminfo.tickerid', 'syminfo.prefix', 'syminfo.root',
  'close', 'open', 'high', 'low', 'volume', 'hl2', 'hlc3', 'ohlc4',
  'bar_index', 'barstate.isconfirmed', 'barstate.islast', 'barstate.isrealtime',
];

// Reserved keywords
const KEYWORDS = [
  'if', 'else', 'for', 'while', 'switch', 'case', 'default',
  'var', 'varip', 'const', 'export', 'import', 'type',
  'true', 'false', 'na', 'and', 'or', 'not',
  'int', 'float', 'bool', 'string', 'color', 'line', 'label', 'box', 'table',
  'series', 'simple', 'input', 'const',
  'strategy.long', 'strategy.short',
  'order.market', 'order.limit', 'order.stop', 'order.stop_limit',
];

class PineScriptParser {
  private code: string;
  private lines: string[];
  private errors: ParseError[];
  private warnings: string[];
  private variables: ParsedVariable[];
  private indicators: ParsedIndicator[];
  private signals: ParsedSignal[];
  private strategySettings: ParseResult['strategySettings'];

  constructor(code: string) {
    this.code = code;
    this.lines = code.split('\n');
    this.errors = [];
    this.warnings = [];
    this.variables = [];
    this.indicators = [];
    this.signals = [];
    this.strategySettings = {};
  }

  parse(): ParseResult {
    this.parseVersionIndicator();
    this.parseStrategyDeclaration();
    this.parseInputs();
    this.parseIndicators();
    this.parseSignals();
    this.validateSyntax();

    return {
      isValid: this.errors.length === 0,
      errors: this.errors,
      warnings: this.warnings,
      variables: this.variables,
      indicators: this.indicators,
      signals: this.signals,
      strategySettings: this.strategySettings,
    };
  }

  private parseVersionIndicator(): void {
    const versionMatch = this.code.match(/\/\/@version=(\d+)/);
    if (!versionMatch) {
      this.warnings.push('No version indicator found. Assuming Pine Script v5.');
    } else {
      const version = parseInt(versionMatch[1]);
      if (version < 4) {
        this.warnings.push(`Pine Script v${version} detected. Some features may not be supported.`);
      }
    }
  }

  private parseStrategyDeclaration(): void {
    const strategyMatch = this.code.match(/strategy\s*\(\s*["']([^"']+)["']\s*(?:,([^)]+))?\)/);
    if (strategyMatch) {
      this.strategySettings.title = strategyMatch[1];
      
      if (strategyMatch[2]) {
        const params = strategyMatch[2];
        
        // Parse overlay
        const overlayMatch = params.match(/overlay\s*=\s*(true|false)/);
        if (overlayMatch) {
          this.strategySettings.overlay = overlayMatch[1] === 'true';
        }

        // Parse pyramiding
        const pyramidingMatch = params.match(/pyramiding\s*=\s*(\d+)/);
        if (pyramidingMatch) {
          this.strategySettings.pyramiding = parseInt(pyramidingMatch[1]);
        }

        // Parse default_qty_value
        const qtyMatch = params.match(/default_qty_value\s*=\s*([\d.]+)/);
        if (qtyMatch) {
          this.strategySettings.defaultQty = parseFloat(qtyMatch[1]);
        }

        // Parse default_qty_type
        const qtyTypeMatch = params.match(/default_qty_type\s*=\s*strategy\.(\w+)/);
        if (qtyTypeMatch) {
          this.strategySettings.defaultQtyType = qtyTypeMatch[1];
        }

        // Parse commission
        const commissionMatch = params.match(/commission_value\s*=\s*([\d.]+)/);
        if (commissionMatch) {
          this.strategySettings.commission = parseFloat(commissionMatch[1]);
        }

        // Parse slippage
        const slippageMatch = params.match(/slippage\s*=\s*(\d+)/);
        if (slippageMatch) {
          this.strategySettings.slippage = parseInt(slippageMatch[1]);
        }
      }
    } else {
      // Check if it's an indicator instead
      const indicatorMatch = this.code.match(/indicator\s*\(/);
      if (indicatorMatch) {
        this.errors.push({
          line: this.findLineNumber('indicator('),
          column: 0,
          message: 'This is an indicator, not a strategy. Please use strategy() declaration for backtesting.',
        });
      } else {
        this.errors.push({
          line: 1,
          column: 0,
          message: 'No strategy() declaration found. A strategy must include strategy() function.',
        });
      }
    }
  }

  private parseInputs(): void {
    const inputRegex = /(\w+)\s*=\s*input(?:\.\w+)?\s*\(\s*(?:defval\s*=\s*)?([^,)]+)(?:,\s*(?:title\s*=\s*)?["']([^"']+)["'])?/g;
    let match;

    while ((match = inputRegex.exec(this.code)) !== null) {
      this.variables.push({
        name: match[1],
        type: 'input',
        value: match[2].trim(),
      });
    }
  }

  // Helper method to resolve variable values from inputs
  private resolveVariableValue(varName: string): number | null {
    // First check if it's a direct number
    const num = parseInt(varName);
    if (!isNaN(num)) return num;
    
    // Look up the variable in parsed inputs
    const variable = this.variables.find(v => v.name === varName);
    if (variable && variable.value) {
      const val = parseInt(variable.value);
      if (!isNaN(val)) return val;
    }
    
    return null;
  }

  private parseIndicators(): void {
    // Parse SMA - support both numeric and variable lengths
    const smaRegex = /(\w+)\s*=\s*ta\.sma\s*\(\s*([^,]+)\s*,\s*([\w]+)\s*\)/g;
    let match;
    while ((match = smaRegex.exec(this.code)) !== null) {
      const lengthValue = this.resolveVariableValue(match[3].trim());
      this.indicators.push({
        name: 'sma',
        params: { 
          source: match[2].trim(), 
          length: lengthValue || 20, // Default to 20 if can't resolve
          varName: match[1],
          lengthVar: match[3].trim() // Store original variable name
        },
      });
    }

    // Parse EMA - support both numeric and variable lengths
    const emaRegex = /(\w+)\s*=\s*ta\.ema\s*\(\s*([^,]+)\s*,\s*([\w]+)\s*\)/g;
    while ((match = emaRegex.exec(this.code)) !== null) {
      const lengthValue = this.resolveVariableValue(match[3].trim());
      this.indicators.push({
        name: 'ema',
        params: { 
          source: match[2].trim(), 
          length: lengthValue || 20,
          varName: match[1],
          lengthVar: match[3].trim()
        },
      });
    }

    // Parse RSI - support both numeric and variable lengths
    const rsiRegex = /(\w+)\s*=\s*ta\.rsi\s*\(\s*([^,]+)\s*,\s*([\w]+)\s*\)/g;
    while ((match = rsiRegex.exec(this.code)) !== null) {
      const lengthValue = this.resolveVariableValue(match[3].trim());
      this.indicators.push({
        name: 'rsi',
        params: { 
          source: match[2].trim(), 
          length: lengthValue || 14,
          varName: match[1],
          lengthVar: match[3].trim()
        },
      });
    }

    // Parse MACD
    const macdRegex = /\[(\w+)\s*,\s*(\w+)\s*,\s*(\w+)\]\s*=\s*ta\.macd\s*\(\s*([^,]+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/g;
    while ((match = macdRegex.exec(this.code)) !== null) {
      this.indicators.push({
        name: 'macd',
        params: {
          source: match[4].trim(),
          fastLength: parseInt(match[5]),
          slowLength: parseInt(match[6]),
          signalLength: parseInt(match[7]),
          macdLine: match[1],
          signalLine: match[2],
          histogram: match[3],
        },
      });
    }

    // Parse Bollinger Bands
    const bbRegex = /\[(\w+)\s*,\s*(\w+)\s*,\s*(\w+)\]\s*=\s*ta\.bb\s*\(\s*([^,]+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/g;
    while ((match = bbRegex.exec(this.code)) !== null) {
      this.indicators.push({
        name: 'bb',
        params: {
          source: match[4].trim(),
          length: parseInt(match[5]),
          mult: parseFloat(match[6]),
          middle: match[1],
          upper: match[2],
          lower: match[3],
        },
      });
    }

    // Parse ATR
    const atrRegex = /(\w+)\s*=\s*ta\.atr\s*\(\s*(\d+)\s*\)/g;
    while ((match = atrRegex.exec(this.code)) !== null) {
      this.indicators.push({
        name: 'atr',
        params: { length: parseInt(match[2]), varName: match[1] },
      });
    }
  }

  private parseSignals(): void {
    // Parse strategy.entry
    const entryRegex = /strategy\.entry\s*\(\s*["']([^"']+)["']\s*,\s*strategy\.(long|short)(?:\s*,\s*(?:when\s*=\s*)?([^,)]+))?(?:\s*,\s*qty\s*=\s*([^,)]+))?(?:\s*,\s*limit\s*=\s*([^,)]+))?(?:\s*,\s*stop\s*=\s*([^,)]+))?\)/g;
    let match;

    while ((match = entryRegex.exec(this.code)) !== null) {
      const signal: ParsedSignal = {
        type: 'entry',
        side: match[2] as 'long' | 'short',
        condition: match[3]?.trim() || 'true',
        orderType: 'market',
        id: match[1],
      };

      if (match[4]) signal.quantity = match[4].trim();
      if (match[5]) {
        signal.orderType = 'limit';
        signal.price = match[5].trim();
      }
      if (match[6]) {
        signal.orderType = 'stop';
        signal.price = match[6].trim();
      }

      this.signals.push(signal);
    }

    // Parse strategy.exit
    const exitRegex = /strategy\.exit\s*\(\s*["']([^"']+)["']\s*,\s*["']([^"']+)["'](?:\s*,\s*(?:profit\s*=\s*)?([^,)]+))?(?:\s*,\s*loss\s*=\s*([^,)]+))?(?:\s*,\s*limit\s*=\s*([^,)]+))?(?:\s*,\s*stop\s*=\s*([^,)]+))?\)/g;

    while ((match = exitRegex.exec(this.code)) !== null) {
      const signal: ParsedSignal = {
        type: 'exit',
        side: 'long', // Will be determined by the entry it references
        condition: 'true',
        orderType: 'market',
        id: match[1],
      };

      if (match[5]) {
        signal.orderType = 'limit';
        signal.price = match[5].trim();
      }
      if (match[6]) {
        signal.orderType = 'stop';
        signal.price = match[6].trim();
      }

      this.signals.push(signal);
    }

    // Parse strategy.close
    const closeRegex = /strategy\.close\s*\(\s*["']([^"']+)["'](?:\s*,\s*(?:when\s*=\s*)?([^)]+))?\)/g;

    while ((match = closeRegex.exec(this.code)) !== null) {
      this.signals.push({
        type: 'exit',
        side: 'long',
        condition: match[2]?.trim() || 'true',
        orderType: 'market',
        id: match[1],
      });
    }

    // Parse strategy.close_all
    const closeAllRegex = /strategy\.close_all\s*\((?:\s*(?:when\s*=\s*)?([^)]+))?\)/g;

    while ((match = closeAllRegex.exec(this.code)) !== null) {
      this.signals.push({
        type: 'exit',
        side: 'long',
        condition: match[1]?.trim() || 'true',
        orderType: 'market',
        id: 'close_all',
      });
    }

    // Parse conditional entries with if statements
    this.parseConditionalSignals();
  }

  // Map to store variable assignments for condition resolution
  private conditionVariables: Map<string, string> = new Map();

  private parseConditionVariables(): void {
    // Parse variable assignments that contain conditions
    // Look for lines like: varName = condition (where condition contains crossover, crossunder, and, or, comparisons)
    const lines = this.code.split('\n');
    
    for (const line of lines) {
      // Match: varName = expression (with crossover/crossunder or and/or)
      const match = line.match(/^\s*(\w+)\s*=\s*(.+)$/);
      if (!match) continue;
      
      const varName = match[1].trim();
      let condition = match[2].trim();
      
      // Skip if this is an indicator assignment (ta.sma, ta.ema, ta.rsi, etc.)
      if (condition.match(/^ta\.(sma|ema|rsi|macd|bb|atr|tr|highest|lowest)/)) {
        continue;
      }
      
      // Skip if this is an input assignment
      if (condition.match(/^input\./)) {
        continue;
      }
      
      // Only capture if it looks like a condition (contains crossover, crossunder, and, or, or comparison operators)
      if (!condition.match(/(crossover|crossunder|ta\.crossover|ta\.crossunder|\s+and\s+|\s+or\s+|>|<|>=|<=|==|!=)/)) {
        continue;
      }
      
      // Normalize the condition
      condition = condition.replace(/ta\.crossover/g, 'crossover');
      condition = condition.replace(/ta\.crossunder/g, 'crossunder');
      
      this.conditionVariables.set(varName, condition);
    }
  }

  private resolveCondition(condition: string): string {
    // If the condition is a variable name, resolve it
    if (this.conditionVariables.has(condition)) {
      return this.conditionVariables.get(condition)!;
    }
    return condition;
  }

  private parseConditionalSignals(): void {
    // First, parse all condition variable assignments
    this.parseConditionVariables();

    // Look for crossover/crossunder conditions with optional 'and' compound conditions
    // Pattern: if condition\n    strategy.entry
    const ifBlockRegex = /if\s+([^\n]+)\s*\n\s*strategy\.entry\s*\(\s*["']([^"']+)["']\s*,\s*strategy\.(long|short)/g;

    let match;
    while ((match = ifBlockRegex.exec(this.code)) !== null) {
      const rawCondition = match[1].trim();
      const entryId = match[2];
      const side = match[3];
      
      // Resolve the condition (in case it's a variable reference)
      let fullCondition = this.resolveCondition(rawCondition);
      
      // Find the signal with this id and update its condition
      const signalIndex = this.signals.findIndex(s => 
        s.id === entryId && s.type === 'entry'
      );
      
      if (signalIndex >= 0) {
        // Parse the condition - handle ta.crossover, ta.crossunder, and compound conditions
        let parsedCondition = fullCondition;
        
        // Replace ta.crossover with crossover
        parsedCondition = parsedCondition.replace(/ta\.crossover/g, 'crossover');
        // Replace ta.crossunder with crossunder
        parsedCondition = parsedCondition.replace(/ta\.crossunder/g, 'crossunder');
        
        this.signals[signalIndex].condition = parsedCondition;
      } else {
        // Signal not found by id, try to find by condition 'true' and matching side
        const fallbackIndex = this.signals.findIndex(s => 
          s.condition === 'true' && s.type === 'entry' && s.side === side
        );
        if (fallbackIndex >= 0) {
          let parsedCondition = fullCondition;
          parsedCondition = parsedCondition.replace(/ta\.crossover/g, 'crossover');
          parsedCondition = parsedCondition.replace(/ta\.crossunder/g, 'crossunder');
          this.signals[fallbackIndex].condition = parsedCondition;
        }
      }
    }

    // Also handle simple crossover/crossunder patterns (backward compatibility)
    const crossoverRegex = /if\s+ta\.crossover\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)\s*\n\s*strategy\.entry/g;
    const crossunderRegex = /if\s+ta\.crossunder\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)\s*\n\s*strategy\.entry/g;

    while ((match = crossoverRegex.exec(this.code)) !== null) {
      // Update the condition for the next signal
      const signalIndex = this.signals.findIndex(s => 
        s.condition === 'true' && s.type === 'entry'
      );
      if (signalIndex >= 0) {
        this.signals[signalIndex].condition = `crossover(${match[1].trim()}, ${match[2].trim()})`;
      }
    }

    while ((match = crossunderRegex.exec(this.code)) !== null) {
      const signalIndex = this.signals.findIndex(s => 
        s.condition === 'true' && s.type === 'entry'
      );
      if (signalIndex >= 0) {
        this.signals[signalIndex].condition = `crossunder(${match[1].trim()}, ${match[2].trim()})`;
      }
    }
  }

  private validateSyntax(): void {
    // Check for unmatched brackets
    let parenCount = 0;
    let bracketCount = 0;
    let braceCount = 0;

    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i];
      
      // Skip comments
      if (line.trim().startsWith('//')) continue;

      for (const char of line) {
        if (char === '(') parenCount++;
        if (char === ')') parenCount--;
        if (char === '[') bracketCount++;
        if (char === ']') bracketCount--;
        if (char === '{') braceCount++;
        if (char === '}') braceCount--;

        if (parenCount < 0) {
          this.errors.push({ line: i + 1, column: 0, message: 'Unmatched closing parenthesis' });
          parenCount = 0;
        }
        if (bracketCount < 0) {
          this.errors.push({ line: i + 1, column: 0, message: 'Unmatched closing bracket' });
          bracketCount = 0;
        }
        if (braceCount < 0) {
          this.errors.push({ line: i + 1, column: 0, message: 'Unmatched closing brace' });
          braceCount = 0;
        }
      }
    }

    if (parenCount > 0) {
      this.errors.push({ line: this.lines.length, column: 0, message: 'Unclosed parenthesis' });
    }
    if (bracketCount > 0) {
      this.errors.push({ line: this.lines.length, column: 0, message: 'Unclosed bracket' });
    }
    if (braceCount > 0) {
      this.errors.push({ line: this.lines.length, column: 0, message: 'Unclosed brace' });
    }

    // Check for strategy signals
    if (this.signals.length === 0) {
      this.warnings.push('No trading signals found. Strategy needs strategy.entry() or strategy.exit() calls.');
    }
  }

  private findLineNumber(text: string): number {
    for (let i = 0; i < this.lines.length; i++) {
      if (this.lines[i].includes(text)) {
        return i + 1;
      }
    }
    return 1;
  }
}

export function parsePineScript(code: string): ParseResult {
  const parser = new PineScriptParser(code);
  return parser.parse();
}

export function validatePineScript(code: string): { isValid: boolean; errors: ParseError[]; warnings: string[] } {
  const result = parsePineScript(code);
  return {
    isValid: result.isValid,
    errors: result.errors,
    warnings: result.warnings,
  };
}

// Export built-in functions for syntax highlighting
export const PINE_SCRIPT_BUILTINS = BUILTIN_FUNCTIONS;
export const PINE_SCRIPT_KEYWORDS = KEYWORDS;
