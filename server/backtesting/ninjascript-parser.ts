/**
 * NinjaScript Parser
 * Parses NinjaTrader 8 NinjaScript (C#) strategy code to extract trading logic
 */

export interface NinjaScriptProperty {
  name: string;
  type: string;
  defaultValue: string | number | boolean;
  range?: { min: number; max: number };
  description?: string;
}

export interface NinjaScriptIndicator {
  name: string;
  parameters: (string | number)[];
  alias?: string;
}

export interface NinjaScriptOrder {
  type: 'EnterLong' | 'EnterShort' | 'ExitLong' | 'ExitShort' | 
        'EnterLongLimit' | 'EnterShortLimit' | 'ExitLongLimit' | 'ExitShortLimit' |
        'EnterLongStop' | 'EnterShortStop' | 'EnterLongStopLimit' | 'EnterShortStopLimit';
  quantity?: number;
  price?: string;
  signalName?: string;
  condition?: string;
}

export interface NinjaScriptStopTarget {
  type: 'SetStopLoss' | 'SetProfitTarget' | 'SetTrailStop';
  calculationMode: 'Ticks' | 'Price' | 'Percent' | 'Currency';
  value: number;
  fromEntrySignal?: string;
}

export interface NinjaScriptCondition {
  type: 'CrossAbove' | 'CrossBelow' | 'Rising' | 'Falling' | 'Comparison';
  left: string;
  right?: string;
  operator?: '>' | '<' | '>=' | '<=' | '==' | '!=';
  lookback?: number;
}

export interface ParsedNinjaScript {
  className: string;
  baseClass: 'Strategy' | 'Indicator';
  name: string;
  description: string;
  isOverlay: boolean;
  calculateMode: 'OnBarClose' | 'OnEachTick' | 'OnPriceChange';
  properties: NinjaScriptProperty[];
  indicators: NinjaScriptIndicator[];
  entryConditions: { condition: NinjaScriptCondition; order: NinjaScriptOrder }[];
  exitConditions: { condition: NinjaScriptCondition; order: NinjaScriptOrder }[];
  stopTargets: NinjaScriptStopTarget[];
  hasCurrentBarGuard: boolean;
  minimumBarsRequired: number;
  errors: string[];
  warnings: string[];
}

/**
 * Parse NinjaScript code and extract strategy components
 */
export function parseNinjaScript(code: string): ParsedNinjaScript {
  const result: ParsedNinjaScript = {
    className: '',
    baseClass: 'Strategy',
    name: 'Unnamed Strategy',
    description: '',
    isOverlay: false,
    calculateMode: 'OnBarClose',
    properties: [],
    indicators: [],
    entryConditions: [],
    exitConditions: [],
    stopTargets: [],
    hasCurrentBarGuard: false,
    minimumBarsRequired: 0,
    errors: [],
    warnings: [],
  };

  try {
    // Extract class declaration
    const classMatch = code.match(/public\s+class\s+(\w+)\s*:\s*(Strategy|Indicator)/);
    if (classMatch) {
      result.className = classMatch[1];
      result.baseClass = classMatch[2] as 'Strategy' | 'Indicator';
    } else {
      result.errors.push('No valid class declaration found. Must inherit from Strategy or Indicator.');
    }

    // Extract Name from SetDefaults
    const nameMatch = code.match(/Name\s*=\s*["']([^"']+)["']/);
    if (nameMatch) {
      result.name = nameMatch[1];
    }

    // Extract Description
    const descMatch = code.match(/Description\s*=\s*["']([^"']+)["']/);
    if (descMatch) {
      result.description = descMatch[1];
    }

    // Extract IsOverlay
    const overlayMatch = code.match(/IsOverlay\s*=\s*(true|false)/i);
    if (overlayMatch) {
      result.isOverlay = overlayMatch[1].toLowerCase() === 'true';
    }

    // Extract Calculate mode
    const calcMatch = code.match(/Calculate\s*=\s*Calculate\.(\w+)/);
    if (calcMatch) {
      result.calculateMode = calcMatch[1] as 'OnBarClose' | 'OnEachTick' | 'OnPriceChange';
    }

    // Check for CurrentBar guard
    const currentBarGuardMatch = code.match(/if\s*\(\s*CurrentBar\s*<\s*(\d+)\s*\)\s*(return|continue)/);
    if (currentBarGuardMatch) {
      result.hasCurrentBarGuard = true;
      result.minimumBarsRequired = parseInt(currentBarGuardMatch[1], 10);
    } else {
      // Check for variable-based guard
      const varGuardMatch = code.match(/if\s*\(\s*CurrentBar\s*<\s*(\w+)\s*\)\s*(return|continue)/);
      if (varGuardMatch) {
        result.hasCurrentBarGuard = true;
        result.minimumBarsRequired = 20; // Default assumption
      } else {
        result.warnings.push('Missing CurrentBar guard in OnBarUpdate(). This may cause runtime errors.');
      }
    }

    // Extract NinjaScriptProperty attributes and properties
    result.properties = extractProperties(code);

    // Extract indicator declarations
    result.indicators = extractIndicators(code);

    // Extract entry conditions and orders
    result.entryConditions = extractEntryConditions(code);

    // Extract exit conditions and orders
    result.exitConditions = extractExitConditions(code);

    // Extract stop loss and profit targets
    result.stopTargets = extractStopTargets(code);

    // Validate OnStateChange exists
    if (!code.includes('OnStateChange')) {
      result.errors.push('Missing OnStateChange() method. Required for NinjaScript initialization.');
    }

    // Validate OnBarUpdate exists for strategies
    if (result.baseClass === 'Strategy' && !code.includes('OnBarUpdate')) {
      result.errors.push('Missing OnBarUpdate() method. Required for strategy execution.');
    }

    // Check for State.SetDefaults
    if (!code.includes('State.SetDefaults')) {
      result.errors.push('Missing State.SetDefaults block in OnStateChange().');
    }

  } catch (error) {
    result.errors.push(`Parse error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  return result;
}

/**
 * Extract properties with NinjaScriptProperty attributes
 */
function extractProperties(code: string): NinjaScriptProperty[] {
  const properties: NinjaScriptProperty[] = [];
  
  // Match property declarations with attributes
  const propertyPattern = /\[NinjaScriptProperty\][\s\S]*?\[Display\s*\([^\]]+\)\][\s\S]*?public\s+(\w+)\s+(\w+)\s*{\s*get;\s*set;\s*}/g;
  
  let match;
  while ((match = propertyPattern.exec(code)) !== null) {
    const type = match[1];
    const name = match[2];
    
    // Find default value in SetDefaults
    const defaultMatch = code.match(new RegExp(`${name}\\s*=\\s*([^;]+);`));
    let defaultValue: string | number | boolean = '';
    
    if (defaultMatch) {
      const val = defaultMatch[1].trim();
      if (val === 'true' || val === 'false') {
        defaultValue = val === 'true';
      } else if (!isNaN(Number(val))) {
        defaultValue = Number(val);
      } else {
        defaultValue = val;
      }
    }

    // Extract Range attribute
    const rangeMatch = code.match(new RegExp(`\\[Range\\s*\\(\\s*(\\d+)\\s*,\\s*([^)]+)\\s*\\)\\][\\s\\S]*?public\\s+${type}\\s+${name}`));
    let range: { min: number; max: number } | undefined;
    if (rangeMatch) {
      range = {
        min: parseInt(rangeMatch[1], 10),
        max: rangeMatch[2].includes('int.MaxValue') ? 999999 : parseInt(rangeMatch[2], 10),
      };
    }

    // Extract Display description
    const displayMatch = code.match(new RegExp(`\\[Display\\s*\\([^)]*Description\\s*=\\s*["']([^"']+)["'][^)]*\\)\\][\\s\\S]*?public\\s+${type}\\s+${name}`));
    const description = displayMatch ? displayMatch[1] : undefined;

    properties.push({
      name,
      type,
      defaultValue,
      range,
      description,
    });
  }

  // Also extract simple property assignments in SetDefaults
  const simplePropertyPattern = /(\w+)\s*=\s*(\d+);.*?\/\/.*?(?:period|length|lookback)/gi;
  while ((match = simplePropertyPattern.exec(code)) !== null) {
    const name = match[1];
    const value = parseInt(match[2], 10);
    
    if (!properties.find(p => p.name === name)) {
      properties.push({
        name,
        type: 'int',
        defaultValue: value,
      });
    }
  }

  return properties;
}

/**
 * Extract indicator declarations and initializations
 */
function extractIndicators(code: string): NinjaScriptIndicator[] {
  const indicators: NinjaScriptIndicator[] = [];
  
  // Common NinjaScript indicators
  const indicatorNames = [
    'SMA', 'EMA', 'WMA', 'DEMA', 'TEMA', 'HMA',
    'RSI', 'MACD', 'Stochastics', 'StochasticsRSI',
    'ATR', 'ADX', 'CCI', 'MFI', 'OBV',
    'BollingerBands', 'Keltner', 'DonchianChannel',
    'MAX', 'MIN', 'StdDev', 'LinReg',
    'Momentum', 'ROC', 'VROC',
    'ParabolicSAR', 'SuperTrend', 'Ichimoku',
    'VWAP', 'Pivots', 'FibonacciRetracements',
  ];

  for (const indicator of indicatorNames) {
    // Match indicator initialization: indicator = INDICATOR(params)
    const initPattern = new RegExp(`(\\w+)\\s*=\\s*${indicator}\\s*\\(([^)]+)\\)`, 'g');
    let match;
    while ((match = initPattern.exec(code)) !== null) {
      const alias = match[1];
      const paramsStr = match[2];
      const params = paramsStr.split(',').map(p => {
        const trimmed = p.trim();
        return isNaN(Number(trimmed)) ? trimmed : Number(trimmed);
      });
      
      indicators.push({
        name: indicator,
        parameters: params,
        alias,
      });
    }

    // Match inline indicator usage: INDICATOR(params)[0]
    const inlinePattern = new RegExp(`${indicator}\\s*\\(([^)]+)\\)\\s*\\[\\d+\\]`, 'g');
    while ((match = inlinePattern.exec(code)) !== null) {
      const paramsStr = match[1];
      const params = paramsStr.split(',').map(p => {
        const trimmed = p.trim();
        return isNaN(Number(trimmed)) ? trimmed : Number(trimmed);
      });
      
      // Avoid duplicates
      const exists = indicators.some(i => 
        i.name === indicator && 
        JSON.stringify(i.parameters) === JSON.stringify(params)
      );
      
      if (!exists) {
        indicators.push({
          name: indicator,
          parameters: params,
        });
      }
    }
  }

  return indicators;
}

/**
 * Extract entry conditions and orders
 */
function extractEntryConditions(code: string): { condition: NinjaScriptCondition; order: NinjaScriptOrder }[] {
  const conditions: { condition: NinjaScriptCondition; order: NinjaScriptOrder }[] = [];

  // Match CrossAbove/CrossBelow patterns with EnterLong/EnterShort
  const crossEntryPattern = /if\s*\(\s*(CrossAbove|CrossBelow)\s*\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*(\d+)\s*\)\s*\)\s*\n?\s*(EnterLong|EnterShort|EnterLongLimit|EnterShortLimit)\s*\(([^)]*)\)/g;
  
  let match;
  while ((match = crossEntryPattern.exec(code)) !== null) {
    const crossType = match[1] as 'CrossAbove' | 'CrossBelow';
    const left = match[2].trim();
    const right = match[3].trim();
    const lookback = parseInt(match[4], 10);
    const orderType = match[5] as NinjaScriptOrder['type'];
    const orderParams = match[6];

    const condition: NinjaScriptCondition = {
      type: crossType,
      left,
      right,
      lookback,
    };

    const order = parseOrderParams(orderType, orderParams);
    order.condition = `${crossType}(${left}, ${right}, ${lookback})`;

    conditions.push({ condition, order });
  }

  // Match comparison patterns: if (indicator[0] > value)
  const comparisonEntryPattern = /if\s*\(\s*([^<>=!]+)\s*(>|<|>=|<=|==|!=)\s*([^)]+)\s*\)\s*\n?\s*(EnterLong|EnterShort|EnterLongLimit|EnterShortLimit)\s*\(([^)]*)\)/g;
  
  while ((match = comparisonEntryPattern.exec(code)) !== null) {
    const left = match[1].trim();
    const operator = match[2] as NinjaScriptCondition['operator'];
    const right = match[3].trim();
    const orderType = match[4] as NinjaScriptOrder['type'];
    const orderParams = match[5];

    // Skip if this is a CrossAbove/CrossBelow (already handled)
    if (left.includes('CrossAbove') || left.includes('CrossBelow')) continue;

    const condition: NinjaScriptCondition = {
      type: 'Comparison',
      left,
      right,
      operator,
    };

    const order = parseOrderParams(orderType, orderParams);
    order.condition = `${left} ${operator} ${right}`;

    conditions.push({ condition, order });
  }

  return conditions;
}

/**
 * Extract exit conditions and orders
 */
function extractExitConditions(code: string): { condition: NinjaScriptCondition; order: NinjaScriptOrder }[] {
  const conditions: { condition: NinjaScriptCondition; order: NinjaScriptOrder }[] = [];

  // Match CrossAbove/CrossBelow patterns with ExitLong/ExitShort
  const crossExitPattern = /if\s*\(\s*(CrossAbove|CrossBelow)\s*\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*(\d+)\s*\)\s*\)\s*\n?\s*(ExitLong|ExitShort|ExitLongLimit|ExitShortLimit)\s*\(([^)]*)\)/g;
  
  let match;
  while ((match = crossExitPattern.exec(code)) !== null) {
    const crossType = match[1] as 'CrossAbove' | 'CrossBelow';
    const left = match[2].trim();
    const right = match[3].trim();
    const lookback = parseInt(match[4], 10);
    const orderType = match[5] as NinjaScriptOrder['type'];
    const orderParams = match[6];

    const condition: NinjaScriptCondition = {
      type: crossType,
      left,
      right,
      lookback,
    };

    const order = parseOrderParams(orderType, orderParams);
    order.condition = `${crossType}(${left}, ${right}, ${lookback})`;

    conditions.push({ condition, order });
  }

  // Match comparison patterns for exits
  const comparisonExitPattern = /if\s*\(\s*([^<>=!]+)\s*(>|<|>=|<=|==|!=)\s*([^)]+)\s*\)\s*\n?\s*(ExitLong|ExitShort|ExitLongLimit|ExitShortLimit)\s*\(([^)]*)\)/g;
  
  while ((match = comparisonExitPattern.exec(code)) !== null) {
    const left = match[1].trim();
    const operator = match[2] as NinjaScriptCondition['operator'];
    const right = match[3].trim();
    const orderType = match[4] as NinjaScriptOrder['type'];
    const orderParams = match[5];

    if (left.includes('CrossAbove') || left.includes('CrossBelow')) continue;

    const condition: NinjaScriptCondition = {
      type: 'Comparison',
      left,
      right,
      operator,
    };

    const order = parseOrderParams(orderType, orderParams);
    order.condition = `${left} ${operator} ${right}`;

    conditions.push({ condition, order });
  }

  return conditions;
}

/**
 * Parse order parameters
 */
function parseOrderParams(orderType: NinjaScriptOrder['type'], paramsStr: string): NinjaScriptOrder {
  const order: NinjaScriptOrder = { type: orderType };
  
  const params = paramsStr.split(',').map(p => p.trim()).filter(p => p);
  
  if (params.length >= 1) {
    const first = params[0];
    if (!isNaN(Number(first))) {
      order.quantity = Number(first);
    } else if (first.startsWith('"') || first.startsWith("'")) {
      order.signalName = first.replace(/['"]/g, '');
    }
  }
  
  if (params.length >= 2) {
    const second = params[1];
    if (orderType.includes('Limit') || orderType.includes('Stop')) {
      order.price = second;
    } else if (second.startsWith('"') || second.startsWith("'")) {
      order.signalName = second.replace(/['"]/g, '');
    }
  }

  if (params.length >= 3) {
    order.signalName = params[2].replace(/['"]/g, '');
  }

  return order;
}

/**
 * Extract stop loss and profit target settings
 */
function extractStopTargets(code: string): NinjaScriptStopTarget[] {
  const stopTargets: NinjaScriptStopTarget[] = [];

  // Match SetStopLoss
  const stopLossPattern = /SetStopLoss\s*\(\s*(?:["']([^"']+)["']\s*,\s*)?CalculationMode\.(\w+)\s*,\s*(\d+(?:\.\d+)?)\s*(?:,\s*false)?\s*\)/g;
  
  let match;
  while ((match = stopLossPattern.exec(code)) !== null) {
    stopTargets.push({
      type: 'SetStopLoss',
      fromEntrySignal: match[1] || undefined,
      calculationMode: match[2] as NinjaScriptStopTarget['calculationMode'],
      value: parseFloat(match[3]),
    });
  }

  // Match SetProfitTarget
  const profitTargetPattern = /SetProfitTarget\s*\(\s*(?:["']([^"']+)["']\s*,\s*)?CalculationMode\.(\w+)\s*,\s*(\d+(?:\.\d+)?)\s*\)/g;
  
  while ((match = profitTargetPattern.exec(code)) !== null) {
    stopTargets.push({
      type: 'SetProfitTarget',
      fromEntrySignal: match[1] || undefined,
      calculationMode: match[2] as NinjaScriptStopTarget['calculationMode'],
      value: parseFloat(match[3]),
    });
  }

  // Match SetTrailStop
  const trailStopPattern = /SetTrailStop\s*\(\s*(?:["']([^"']+)["']\s*,\s*)?CalculationMode\.(\w+)\s*,\s*(\d+(?:\.\d+)?)\s*(?:,\s*false)?\s*\)/g;
  
  while ((match = trailStopPattern.exec(code)) !== null) {
    stopTargets.push({
      type: 'SetTrailStop',
      fromEntrySignal: match[1] || undefined,
      calculationMode: match[2] as NinjaScriptStopTarget['calculationMode'],
      value: parseFloat(match[3]),
    });
  }

  return stopTargets;
}

/**
 * Validate NinjaScript code and return validation result
 */
export function validateNinjaScript(code: string): { isValid: boolean; errors: string[]; warnings: string[] } {
  const parsed = parseNinjaScript(code);
  
  return {
    isValid: parsed.errors.length === 0,
    errors: parsed.errors,
    warnings: parsed.warnings,
  };
}

/**
 * Extract strategy parameters for optimization
 */
export function extractNinjaScriptParameters(code: string): NinjaScriptProperty[] {
  const parsed = parseNinjaScript(code);
  return parsed.properties.filter(p => p.range !== undefined);
}
