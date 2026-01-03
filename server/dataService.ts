/**
 * Historical Data Service
 * Fetches OHLCV data for futures contracts using Polygon.io API
 */
import { getDb } from './db';
import { historicalData } from '../drizzle/schema';
import { eq, and, gte, lte } from 'drizzle-orm';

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

// Map futures symbols to stock/ETF proxies for Polygon.io
// Using ETFs because they have better data availability than futures symbols on free tier
const SYMBOL_MAP: Record<string, { polygon: string; name: string; pointValue: number }> = {
  'ES': { polygon: 'SPY', name: 'E-mini S&P 500', pointValue: 50 },
  'NQ': { polygon: 'QQQ', name: 'E-mini NASDAQ 100', pointValue: 20 },
  'CL': { polygon: 'USO', name: 'Crude Oil', pointValue: 1000 },
  'GC': { polygon: 'GLD', name: 'Gold', pointValue: 100 },
  'MES': { polygon: 'SPY', name: 'Micro E-mini S&P 500', pointValue: 5 },
  'MNQ': { polygon: 'QQQ', name: 'Micro E-mini NASDAQ 100', pointValue: 2 },
  'SI': { polygon: 'SLV', name: 'Silver', pointValue: 5000 },
  'NG': { polygon: 'UNG', name: 'Natural Gas', pointValue: 10000 },
  'ZB': { polygon: 'TLT', name: '30-Year T-Bond', pointValue: 1000 },
  'ZN': { polygon: 'IEF', name: '10-Year T-Note', pointValue: 1000 },
};

export const SUPPORTED_SYMBOLS = Object.keys(SYMBOL_MAP);

/**
 * Format date as YYYY-MM-DD for Polygon API
 */
function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

/**
 * Fetch historical data using Polygon.io API
 */
async function fetchFromPolygonAPI(symbol: string, startDate: Date, endDate: Date): Promise<DataFetchResult> {
  try {
    const polygonApiKey = process.env.POLYGON_API_KEY;
    
    if (!polygonApiKey) {
      console.log('[DataService] POLYGON_API_KEY not configured, falling back to sample data');
      return {
        success: false,
        data: [],
        error: 'POLYGON_API_KEY is not configured',
      };
    }

    const polygonSymbol = SYMBOL_MAP[symbol]?.polygon || symbol;
    const from = formatDate(startDate);
    const to = formatDate(endDate);
    
    console.log(`[DataService] Fetching ${symbol} (${polygonSymbol}) via Polygon.io API, from: ${from}, to: ${to}`);
    
    // Polygon.io Aggregates (Bars) endpoint
    // Free tier: 5 API calls/minute, 2 years of historical data
    const url = `https://api.polygon.io/v2/aggs/ticker/${polygonSymbol}/range/1/day/${from}/${to}?adjusted=true&sort=asc&limit=50000&apiKey=${polygonApiKey}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[DataService] Polygon API error: ${response.status} - ${errorText}`);
      
      if (response.status === 403) {
        return {
          success: false,
          data: [],
          error: 'Polygon API access denied. Check your API key.',
        };
      }
      
      if (response.status === 429) {
        return {
          success: false,
          data: [],
          error: 'Polygon API rate limit exceeded. Please wait and try again.',
        };
      }
      
      return {
        success: false,
        data: [],
        error: `Polygon API error: ${response.status}`,
      };
    }
    
    const json = await response.json();
    
    if (json.status === 'ERROR') {
      console.error(`[DataService] Polygon API returned error: ${json.error}`);
      return {
        success: false,
        data: [],
        error: json.error || 'Unknown Polygon API error',
      };
    }
    
    if (!json.results || json.results.length === 0) {
      console.log(`[DataService] No data returned from Polygon for ${polygonSymbol}`);
      return {
        success: false,
        data: [],
        error: `No data available for ${symbol} in the requested date range`,
      };
    }
    
    // Transform Polygon response to OHLCV format
    // Polygon returns: t (timestamp ms), o (open), h (high), l (low), c (close), v (volume)
    const data: OHLCV[] = json.results.map((bar: any) => ({
      timestamp: bar.t, // Already in milliseconds
      open: bar.o,
      high: bar.h,
      low: bar.l,
      close: bar.c,
      volume: bar.v || 0,
    }));
    
    console.log(`[DataService] Fetched ${data.length} bars from Polygon.io for ${symbol}`);
    
    return {
      success: true,
      data,
      source: 'Polygon.io',
    };
  } catch (error) {
    console.error('[DataService] Polygon API error:', error);
    return {
      success: false,
      data: [],
      error: error instanceof Error ? error.message : 'Unknown error fetching from Polygon',
    };
  }
}

/**
 * Generate sample data for testing when API is unavailable
 */
function generateSampleData(symbol: string, startDate: Date, endDate: Date): OHLCV[] {
  console.log(`[DataService] Generating sample data for ${symbol}`);
  
  const data: OHLCV[] = [];
  const msPerDay = 24 * 60 * 60 * 1000;
  
  // Base prices for different symbols
  const basePrices: Record<string, number> = {
    'ES': 450, 'NQ': 380, 'CL': 75, 'GC': 185,
    'MES': 450, 'MNQ': 380, 'SI': 23, 'NG': 25,
    'ZB': 120, 'ZN': 110,
  };
  
  let price = basePrices[symbol] || 100;
  let currentDate = new Date(startDate);
  
  while (currentDate <= endDate) {
    // Skip weekends
    const dayOfWeek = currentDate.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      // Generate realistic price movement
      const volatility = 0.02;
      const change = (Math.random() - 0.5) * volatility * price;
      const open = price;
      const close = price + change;
      const high = Math.max(open, close) * (1 + Math.random() * 0.01);
      const low = Math.min(open, close) * (1 - Math.random() * 0.01);
      const volume = Math.floor(1000000 + Math.random() * 5000000);
      
      data.push({
        timestamp: currentDate.getTime(),
        open: parseFloat(open.toFixed(2)),
        high: parseFloat(high.toFixed(2)),
        low: parseFloat(low.toFixed(2)),
        close: parseFloat(close.toFixed(2)),
        volume,
      });
      
      price = close;
    }
    
    currentDate = new Date(currentDate.getTime() + msPerDay);
  }
  
  return data;
}

/**
 * Get data from cache
 */
async function getFromCache(symbol: string, startDate: Date, endDate: Date): Promise<OHLCV[] | null> {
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
          eq(historicalData.timeframe, '1D'),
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
  
  // Fetch from Polygon.io API
  let result = await fetchFromPolygonAPI(symbol, startDate, endDate);
  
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
export function getSymbolInfo(symbol: string): { name: string; supported: boolean; polygonSymbol: string } {
  const info = SYMBOL_MAP[symbol];
  return {
    name: info?.name || symbol,
    supported: !!info,
    polygonSymbol: info?.polygon || symbol,
  };
}

/**
 * Get all supported symbols with their names
 */
export function getAllSymbols(): Array<{ symbol: string; name: string; polygonProxy: string }> {
  return Object.entries(SYMBOL_MAP).map(([symbol, info]) => ({
    symbol,
    name: info.name,
    polygonProxy: info.polygon,
  }));
}
