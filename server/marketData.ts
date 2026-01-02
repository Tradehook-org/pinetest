/**
 * Market Data Service
 * Fetches real historical OHLCV data using Yahoo Finance API
 */

import { callDataApi } from "./_core/dataApi";

// Map our futures symbols to Yahoo Finance symbols
// Yahoo Finance uses different symbols for futures
const SYMBOL_MAP: Record<string, string> = {
  // E-mini S&P 500 futures - use SPY ETF as proxy (tracks S&P 500)
  'ES': 'SPY',
  // E-mini NASDAQ 100 futures - use QQQ ETF as proxy (tracks NASDAQ 100)
  'NQ': 'QQQ',
  // Crude Oil futures - use USO ETF as proxy (tracks crude oil)
  'CL': 'USO',
  // Gold futures - use GLD ETF as proxy (tracks gold)
  'GC': 'GLD',
  // Micro E-mini S&P 500 - same as ES
  'MES': 'SPY',
  // Micro E-mini NASDAQ 100 - same as NQ
  'MNQ': 'QQQ',
  // Silver futures - use SLV ETF as proxy
  'SI': 'SLV',
  // Natural Gas futures - use UNG ETF as proxy
  'NG': 'UNG',
  // 30-Year T-Bond - use TLT ETF as proxy
  'ZB': 'TLT',
  // 10-Year T-Note - use IEF ETF as proxy
  'ZN': 'IEF',
};

// Point values for futures contracts (for P&L calculation)
export const FUTURES_POINT_VALUES: Record<string, number> = {
  'ES': 50,      // $50 per point
  'NQ': 20,      // $20 per point
  'CL': 1000,    // $1000 per point (1000 barrels)
  'GC': 100,     // $100 per point (100 oz)
  'MES': 5,      // $5 per point (micro)
  'MNQ': 2,      // $2 per point (micro)
  'SI': 5000,    // $5000 per point (5000 oz)
  'NG': 10000,   // $10000 per point (10000 MMBtu)
  'ZB': 1000,    // $1000 per point
  'ZN': 1000,    // $1000 per point
};

// Tick sizes for futures contracts
export const FUTURES_TICK_SIZES: Record<string, number> = {
  'ES': 0.25,
  'NQ': 0.25,
  'CL': 0.01,
  'GC': 0.10,
  'MES': 0.25,
  'MNQ': 0.25,
  'SI': 0.005,
  'NG': 0.001,
  'ZB': 0.03125,
  'ZN': 0.015625,
};

export interface OHLCVBar {
  timestamp: number;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketDataResult {
  symbol: string;
  yahooSymbol: string;
  bars: OHLCVBar[];
  meta: {
    currency: string;
    exchangeName: string;
    instrumentType: string;
    regularMarketPrice: number;
  };
}

/**
 * Calculate the Yahoo Finance range parameter based on date range
 */
function calculateRange(startDate: Date, endDate: Date): string {
  const diffDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffDays <= 5) return '5d';
  if (diffDays <= 30) return '1mo';
  if (diffDays <= 90) return '3mo';
  if (diffDays <= 180) return '6mo';
  if (diffDays <= 365) return '1y';
  if (diffDays <= 730) return '2y';
  if (diffDays <= 1825) return '5y';
  return '10y';
}

/**
 * Fetch historical OHLCV data for a futures symbol
 */
export async function fetchMarketData(
  symbol: string,
  startDate: Date,
  endDate: Date,
  interval: string = '1d'
): Promise<MarketDataResult> {
  const yahooSymbol = SYMBOL_MAP[symbol] || symbol;
  const range = calculateRange(startDate, endDate);
  
  console.log(`[MarketData] Fetching ${symbol} (${yahooSymbol}) data, range: ${range}, interval: ${interval}`);
  
  try {
    const response = await callDataApi("YahooFinance/get_stock_chart", {
      query: {
        symbol: yahooSymbol,
        region: 'US',
        interval: interval,
        range: range,
        includeAdjustedClose: true,
      },
    }) as any;
    
    if (!response?.chart?.result?.[0]) {
      throw new Error(`No data returned for symbol ${yahooSymbol}`);
    }
    
    const result = response.chart.result[0];
    const meta = result.meta;
    const timestamps = result.timestamp || [];
    const quotes = result.indicators?.quote?.[0] || {};
    
    // Filter data to requested date range
    const startTimestamp = Math.floor(startDate.getTime() / 1000);
    const endTimestamp = Math.floor(endDate.getTime() / 1000);
    
    const bars: OHLCVBar[] = [];
    
    for (let i = 0; i < timestamps.length; i++) {
      const ts = timestamps[i];
      
      // Filter by date range
      if (ts < startTimestamp || ts > endTimestamp) continue;
      
      // Skip bars with missing data
      if (quotes.open?.[i] == null || quotes.close?.[i] == null) continue;
      
      bars.push({
        timestamp: ts * 1000, // Convert to milliseconds
        date: new Date(ts * 1000).toISOString().split('T')[0],
        open: quotes.open[i],
        high: quotes.high[i],
        low: quotes.low[i],
        close: quotes.close[i],
        volume: quotes.volume?.[i] || 0,
      });
    }
    
    console.log(`[MarketData] Retrieved ${bars.length} bars for ${symbol}`);
    
    return {
      symbol,
      yahooSymbol,
      bars,
      meta: {
        currency: meta.currency || 'USD',
        exchangeName: meta.exchangeName || 'Unknown',
        instrumentType: meta.instrumentType || 'ETF',
        regularMarketPrice: meta.regularMarketPrice || 0,
      },
    };
  } catch (error) {
    console.error(`[MarketData] Error fetching data for ${symbol}:`, error);
    throw error;
  }
}

/**
 * Generate sample data as fallback when API fails
 */
export function generateSampleData(
  symbol: string,
  startDate: Date,
  endDate: Date
): MarketDataResult {
  console.log(`[MarketData] Generating sample data for ${symbol}`);
  
  const bars: OHLCVBar[] = [];
  const currentDate = new Date(startDate);
  
  // Starting prices based on symbol
  const basePrices: Record<string, number> = {
    'ES': 4500,
    'NQ': 15000,
    'CL': 75,
    'GC': 1900,
    'MES': 4500,
    'MNQ': 15000,
    'SI': 23,
    'NG': 2.5,
    'ZB': 120,
    'ZN': 110,
  };
  
  let price = basePrices[symbol] || 100;
  
  while (currentDate <= endDate) {
    // Skip weekends
    const dayOfWeek = currentDate.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      // Random walk with slight upward bias
      const change = (Math.random() - 0.48) * price * 0.02;
      price = Math.max(price * 0.5, price + change);
      
      const dailyVolatility = price * 0.015;
      const open = price + (Math.random() - 0.5) * dailyVolatility;
      const close = price + (Math.random() - 0.5) * dailyVolatility;
      const high = Math.max(open, close) + Math.random() * dailyVolatility;
      const low = Math.min(open, close) - Math.random() * dailyVolatility;
      
      bars.push({
        timestamp: currentDate.getTime(),
        date: currentDate.toISOString().split('T')[0],
        open: parseFloat(open.toFixed(2)),
        high: parseFloat(high.toFixed(2)),
        low: parseFloat(low.toFixed(2)),
        close: parseFloat(close.toFixed(2)),
        volume: Math.floor(Math.random() * 1000000) + 500000,
      });
    }
    
    currentDate.setDate(currentDate.getDate() + 1);
  }
  
  return {
    symbol,
    yahooSymbol: SYMBOL_MAP[symbol] || symbol,
    bars,
    meta: {
      currency: 'USD',
      exchangeName: 'Sample',
      instrumentType: 'Sample',
      regularMarketPrice: price,
    },
  };
}

/**
 * Fetch market data with fallback to sample data
 */
export async function fetchMarketDataWithFallback(
  symbol: string,
  startDate: Date,
  endDate: Date,
  interval: string = '1d'
): Promise<MarketDataResult> {
  try {
    const data = await fetchMarketData(symbol, startDate, endDate, interval);
    
    // If we got very few bars, supplement with sample data
    if (data.bars.length < 10) {
      console.log(`[MarketData] Insufficient data (${data.bars.length} bars), using sample data`);
      return generateSampleData(symbol, startDate, endDate);
    }
    
    return data;
  } catch (error) {
    console.warn(`[MarketData] API failed, falling back to sample data:`, error);
    return generateSampleData(symbol, startDate, endDate);
  }
}
