/**
 * Historical Data Service
 * Fetches OHLCV data for futures contracts using Manus Data API (Yahoo Finance)
 */

import { getDb } from './db';
import { historicalData } from '../drizzle/schema';
import { eq, and, gte, lte } from 'drizzle-orm';
import { callDataApi } from './_core/dataApi';

export interface OHLCV {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface DataFetchResult {
  success: boolean;
  data: OHLCV[];
  error?: string;
  source?: string;
}

// Map futures symbols to ETF proxies for Yahoo Finance
// Using ETFs because they have better data availability than futures symbols
const SYMBOL_MAP: Record<string, { yahoo: string; name: string; pointValue: number }> = {
  'ES': { yahoo: 'SPY', name: 'E-mini S&P 500', pointValue: 50 },
  'NQ': { yahoo: 'QQQ', name: 'E-mini NASDAQ 100', pointValue: 20 },
  'CL': { yahoo: 'USO', name: 'Crude Oil', pointValue: 1000 },
  'GC': { yahoo: 'GLD', name: 'Gold', pointValue: 100 },
  'MES': { yahoo: 'SPY', name: 'Micro E-mini S&P 500', pointValue: 5 },
  'MNQ': { yahoo: 'QQQ', name: 'Micro E-mini NASDAQ 100', pointValue: 2 },
  'SI': { yahoo: 'SLV', name: 'Silver', pointValue: 5000 },
  'NG': { yahoo: 'UNG', name: 'Natural Gas', pointValue: 10000 },
  'ZB': { yahoo: 'TLT', name: '30-Year T-Bond', pointValue: 1000 },
  'ZN': { yahoo: 'IEF', name: '10-Year T-Note', pointValue: 1000 },
};

export const SUPPORTED_SYMBOLS = Object.keys(SYMBOL_MAP);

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
 * Fetch historical data using Manus Data API (Yahoo Finance)
 */
async function fetchFromYahooAPI(symbol: string, startDate: Date, endDate: Date): Promise<DataFetchResult> {
  try {
    const yahooSymbol = SYMBOL_MAP[symbol]?.yahoo || symbol;
    const range = calculateRange(startDate, endDate);
    
    console.log(`[DataService] Fetching ${symbol} (${yahooSymbol}) via Manus API, range: ${range}`);
    
    const response = await callDataApi("YahooFinance/get_stock_chart", {
      query: {
        symbol: yahooSymbol,
        region: 'US',
        interval: '1d',
        range: range,
        includeAdjustedClose: true,
      },
    }) as any;
    
    if (!response?.chart?.result?.[0]) {
      throw new Error(`No data returned for symbol ${yahooSymbol}`);
    }
    
    const result = response.chart.result[0];
    const timestamps = result.timestamp || [];
    const quotes = result.indicators?.quote?.[0] || {};
    
    // Filter data to requested date range
    const startTimestamp = Math.floor(startDate.getTime() / 1000);
    const endTimestamp = Math.floor(endDate.getTime() / 1000);
    
    const data: OHLCV[] = [];
    
    for (let i = 0; i < timestamps.length; i++) {
      const ts = timestamps[i];
      
      // Filter by date range
      if (ts < startTimestamp || ts > endTimestamp) continue;
      
      // Skip bars with missing data
      if (quotes.open?.[i] == null || quotes.close?.[i] == null) continue;
      
      data.push({
        timestamp: ts * 1000, // Convert to milliseconds
        open: quotes.open[i],
        high: quotes.high[i],
        low: quotes.low[i],
        close: quotes.close[i],
        volume: quotes.volume?.[i] || 0,
      });
    }
    
    console.log(`[DataService] Retrieved ${data.length} bars for ${symbol} from Yahoo Finance API`);
    
    return { 
      success: true, 
      data, 
      source: `Yahoo Finance (${yahooSymbol})` 
    };
  } catch (error) {
    console.error(`[DataService] Yahoo Finance API error:`, error);
    return { 
      success: false, 
      data: [], 
      error: String(error), 
      source: 'Yahoo Finance API' 
    };
  }
}

/**
 * Generate sample data for testing when APIs are unavailable
 */
function generateSampleData(symbol: string, startDate: Date, endDate: Date): OHLCV[] {
  console.log(`[DataService] Generating sample data for ${symbol}`);
  
  const data: OHLCV[] = [];
  const basePrices: Record<string, number> = {
    'ES': 450,    // SPY price range
    'NQ': 400,    // QQQ price range
    'CL': 75,     // USO price range
    'GC': 180,    // GLD price range
    'MES': 450,
    'MNQ': 400,
    'SI': 22,     // SLV price range
    'NG': 15,     // UNG price range
    'ZB': 95,     // TLT price range
    'ZN': 100,    // IEF price range
  };
  
  let currentDate = new Date(startDate);
  let price = basePrices[symbol] || 100;
  
  while (currentDate <= endDate) {
    // Skip weekends
    if (currentDate.getDay() !== 0 && currentDate.getDay() !== 6) {
      // Random walk with slight upward bias
      const change = (Math.random() - 0.48) * price * 0.02;
      price = Math.max(price * 0.5, price + change);
      
      const dailyVolatility = price * 0.015;
      const open = price + (Math.random() - 0.5) * dailyVolatility;
      const close = price + (Math.random() - 0.5) * dailyVolatility;
      const high = Math.max(open, close) + Math.random() * dailyVolatility;
      const low = Math.min(open, close) - Math.random() * dailyVolatility;
      const volume = Math.floor(Math.random() * 50000000) + 10000000;
      
      data.push({
        timestamp: currentDate.getTime(),
        open: parseFloat(open.toFixed(2)),
        high: parseFloat(high.toFixed(2)),
        low: parseFloat(low.toFixed(2)),
        close: parseFloat(close.toFixed(2)),
        volume,
      });
    }
    
    currentDate.setDate(currentDate.getDate() + 1);
  }
  
  return data;
}

/**
 * Check cache for historical data
 */
async function getFromCache(symbol: string, startDate: Date, endDate: Date, timeframe: string = '1D'): Promise<OHLCV[] | null> {
  try {
    const db = await getDb();
    if (!db) return null;

    const startTs = startDate.getTime();
    const endTs = endDate.getTime();

    const cached = await db.select()
      .from(historicalData)
      .where(
        and(
          eq(historicalData.symbol, symbol),
          eq(historicalData.timeframe, timeframe),
          gte(historicalData.timestamp, startTs),
          lte(historicalData.timestamp, endTs)
        )
      )
      .orderBy(historicalData.timestamp);

    if (cached.length === 0) return null;

    // Check if we have enough data (at least 80% of expected trading days)
    const expectedDays = Math.ceil((endTs - startTs) / (1000 * 60 * 60 * 24)) * 0.7; // ~70% for trading days
    if (cached.length < expectedDays * 0.8) {
      console.log(`[DataService] Cache has insufficient data (${cached.length} bars, expected ~${Math.floor(expectedDays)})`);
      return null;
    }

    console.log(`[DataService] Retrieved ${cached.length} bars from cache for ${symbol}`);
    
    return cached.map(row => ({
      timestamp: row.timestamp,
      open: row.open,
      high: row.high,
      low: row.low,
      close: row.close,
      volume: Number(row.volume),
    }));
  } catch (error) {
    console.error('[DataService] Cache read error:', error);
    return null;
  }
}

/**
 * Save data to cache
 */
async function saveToCache(symbol: string, data: OHLCV[], timeframe: string = '1D'): Promise<void> {
  try {
    const db = await getDb();
    if (!db || data.length === 0) return;

    // Delete existing data for this symbol/timeframe range
    const minTs = Math.min(...data.map(d => d.timestamp));
    const maxTs = Math.max(...data.map(d => d.timestamp));

    await db.delete(historicalData)
      .where(
        and(
          eq(historicalData.symbol, symbol),
          eq(historicalData.timeframe, timeframe),
          gte(historicalData.timestamp, minTs),
          lte(historicalData.timestamp, maxTs)
        )
      );

    // Insert new data in batches
    const batchSize = 100;
    for (let i = 0; i < data.length; i += batchSize) {
      const batch = data.slice(i, i + batchSize).map(d => ({
        symbol,
        timestamp: d.timestamp,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
        volume: d.volume,
        timeframe,
      }));

      await db.insert(historicalData).values(batch);
    }
    
    console.log(`[DataService] Cached ${data.length} bars for ${symbol}`);
  } catch (error) {
    console.error('[DataService] Cache write error:', error);
  }
}

/**
 * Main function to fetch historical data
 */
export async function fetchHistoricalData(
  symbol: string,
  startDate: Date,
  endDate: Date,
  options: {
    useCache?: boolean;
    useSampleData?: boolean;
  } = {}
): Promise<DataFetchResult> {
  const { useCache = true, useSampleData = false } = options;

  // Validate symbol
  if (!SUPPORTED_SYMBOLS.includes(symbol)) {
    return {
      success: false,
      data: [],
      error: `Unsupported symbol: ${symbol}. Supported symbols: ${SUPPORTED_SYMBOLS.join(', ')}`,
    };
  }

  // If sample data explicitly requested, return it immediately
  if (useSampleData) {
    const sampleData = generateSampleData(symbol, startDate, endDate);
    return { success: true, data: sampleData, source: 'Sample Data (Simulated)' };
  }

  // Check cache first
  if (useCache) {
    const cached = await getFromCache(symbol, startDate, endDate);
    if (cached && cached.length > 0) {
      return { success: true, data: cached, source: 'Cache' };
    }
  }

  // Fetch from Yahoo Finance API via Manus Data API
  let result = await fetchFromYahooAPI(symbol, startDate, endDate);
  
  // Fallback to sample data if API fails
  if (!result.success || result.data.length < 10) {
    console.log(`[DataService] API returned insufficient data, falling back to sample data`);
    const sampleData = generateSampleData(symbol, startDate, endDate);
    result = { success: true, data: sampleData, source: 'Sample Data (Simulated - API unavailable)' };
  }

  // Cache successful API results (not sample data)
  if (result.success && result.data.length > 0 && useCache && !result.source?.includes('Sample')) {
    await saveToCache(symbol, result.data);
  }

  return result;
}

/**
 * Get symbol information
 */
export function getSymbolInfo(symbol: string): { name: string; supported: boolean; yahooSymbol: string } {
  const info = SYMBOL_MAP[symbol];
  return {
    name: info?.name || symbol,
    supported: !!info,
    yahooSymbol: info?.yahoo || symbol,
  };
}

/**
 * Get all supported symbols with their names
 */
export function getAllSymbols(): Array<{ symbol: string; name: string; yahooProxy: string }> {
  return Object.entries(SYMBOL_MAP).map(([symbol, info]) => ({
    symbol,
    name: info.name,
    yahooProxy: info.yahoo,
  }));
}
