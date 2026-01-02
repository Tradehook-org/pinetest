/**
 * Historical Data Service
 * Fetches OHLCV data for futures contracts from multiple providers
 */

import { getDb } from './db';
import { historicalData, InsertHistoricalData } from '../drizzle/schema';
import { eq, and, gte, lte, sql } from 'drizzle-orm';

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

// Futures contract mappings
const FUTURES_SYMBOLS: Record<string, { polygon: string; alphaVantage: string; yahoo: string; name: string }> = {
  'ES': { polygon: 'ES', alphaVantage: 'ES=F', yahoo: 'ES=F', name: 'E-mini S&P 500' },
  'NQ': { polygon: 'NQ', alphaVantage: 'NQ=F', yahoo: 'NQ=F', name: 'E-mini NASDAQ 100' },
  'CL': { polygon: 'CL', alphaVantage: 'CL=F', yahoo: 'CL=F', name: 'Crude Oil' },
  'GC': { polygon: 'GC', alphaVantage: 'GC=F', yahoo: 'GC=F', name: 'Gold' },
  'MES': { polygon: 'MES', alphaVantage: 'MES=F', yahoo: 'MES=F', name: 'Micro E-mini S&P 500' },
  'MNQ': { polygon: 'MNQ', alphaVantage: 'MNQ=F', yahoo: 'MNQ=F', name: 'Micro E-mini NASDAQ 100' },
  'SI': { polygon: 'SI', alphaVantage: 'SI=F', yahoo: 'SI=F', name: 'Silver' },
  'NG': { polygon: 'NG', alphaVantage: 'NG=F', yahoo: 'NG=F', name: 'Natural Gas' },
  'ZB': { polygon: 'ZB', alphaVantage: 'ZB=F', yahoo: 'ZB=F', name: '30-Year T-Bond' },
  'ZN': { polygon: 'ZN', alphaVantage: 'ZN=F', yahoo: 'ZN=F', name: '10-Year T-Note' },
};

export const SUPPORTED_SYMBOLS = Object.keys(FUTURES_SYMBOLS);

/**
 * Fetch historical data from Yahoo Finance (free, no API key required)
 */
async function fetchFromYahoo(symbol: string, startDate: Date, endDate: Date): Promise<DataFetchResult> {
  try {
    const yahooSymbol = FUTURES_SYMBOLS[symbol]?.yahoo || `${symbol}=F`;
    const period1 = Math.floor(startDate.getTime() / 1000);
    const period2 = Math.floor(endDate.getTime() / 1000);
    
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?period1=${period1}&period2=${period2}&interval=1d&includePrePost=false`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    if (!response.ok) {
      throw new Error(`Yahoo Finance API error: ${response.status}`);
    }

    const json = await response.json();
    const result = json.chart?.result?.[0];
    
    if (!result || !result.timestamp) {
      throw new Error('No data returned from Yahoo Finance');
    }

    const timestamps = result.timestamp;
    const quotes = result.indicators?.quote?.[0];
    
    if (!quotes) {
      throw new Error('No quote data in Yahoo Finance response');
    }

    const data: OHLCV[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      if (quotes.open[i] != null && quotes.close[i] != null) {
        data.push({
          timestamp: timestamps[i] * 1000,
          open: quotes.open[i],
          high: quotes.high[i],
          low: quotes.low[i],
          close: quotes.close[i],
          volume: quotes.volume[i] || 0,
        });
      }
    }

    return { success: true, data, source: 'Yahoo Finance' };
  } catch (error) {
    return { success: false, data: [], error: String(error), source: 'Yahoo Finance' };
  }
}

/**
 * Fetch historical data from Alpha Vantage (requires API key)
 */
async function fetchFromAlphaVantage(symbol: string, apiKey: string): Promise<DataFetchResult> {
  try {
    const avSymbol = FUTURES_SYMBOLS[symbol]?.alphaVantage || symbol;
    const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${avSymbol}&outputsize=full&apikey=${apiKey}`;
    
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Alpha Vantage API error: ${response.status}`);
    }

    const json = await response.json();
    
    if (json['Error Message']) {
      throw new Error(json['Error Message']);
    }

    const timeSeries = json['Time Series (Daily)'];
    if (!timeSeries) {
      throw new Error('No time series data in Alpha Vantage response');
    }

    const data: OHLCV[] = [];
    for (const [dateStr, values] of Object.entries(timeSeries)) {
      const v = values as Record<string, string>;
      data.push({
        timestamp: new Date(dateStr).getTime(),
        open: parseFloat(v['1. open']),
        high: parseFloat(v['2. high']),
        low: parseFloat(v['3. low']),
        close: parseFloat(v['4. close']),
        volume: parseInt(v['5. volume']) || 0,
      });
    }

    // Sort by timestamp ascending
    data.sort((a, b) => a.timestamp - b.timestamp);

    return { success: true, data, source: 'Alpha Vantage' };
  } catch (error) {
    return { success: false, data: [], error: String(error), source: 'Alpha Vantage' };
  }
}

/**
 * Generate sample data for testing when APIs are unavailable
 */
function generateSampleData(symbol: string, startDate: Date, endDate: Date): OHLCV[] {
  const data: OHLCV[] = [];
  const basePrice = symbol === 'ES' ? 4500 : symbol === 'NQ' ? 15000 : symbol === 'CL' ? 75 : symbol === 'GC' ? 1900 : 100;
  
  let currentDate = new Date(startDate);
  let price = basePrice;
  
  while (currentDate <= endDate) {
    // Skip weekends
    if (currentDate.getDay() !== 0 && currentDate.getDay() !== 6) {
      const change = (Math.random() - 0.5) * basePrice * 0.02;
      const open = price;
      const close = price + change;
      const high = Math.max(open, close) + Math.random() * basePrice * 0.005;
      const low = Math.min(open, close) - Math.random() * basePrice * 0.005;
      const volume = Math.floor(Math.random() * 1000000) + 500000;
      
      data.push({
        timestamp: currentDate.getTime(),
        open,
        high,
        low,
        close,
        volume,
      });
      
      price = close;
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

    return cached.map(row => ({
      timestamp: row.timestamp,
      open: row.open,
      high: row.high,
      low: row.low,
      close: row.close,
      volume: Number(row.volume),
    }));
  } catch (error) {
    console.error('Cache read error:', error);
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
  } catch (error) {
    console.error('Cache write error:', error);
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
    alphaVantageKey?: string;
    polygonKey?: string;
    useSampleData?: boolean;
  } = {}
): Promise<DataFetchResult> {
  const { useCache = true, alphaVantageKey, useSampleData = false } = options;

  // Validate symbol
  if (!SUPPORTED_SYMBOLS.includes(symbol) && !useSampleData) {
    return {
      success: false,
      data: [],
      error: `Unsupported symbol: ${symbol}. Supported symbols: ${SUPPORTED_SYMBOLS.join(', ')}`,
    };
  }

  // Check cache first
  if (useCache) {
    const cached = await getFromCache(symbol, startDate, endDate);
    if (cached && cached.length > 0) {
      return { success: true, data: cached, source: 'Cache' };
    }
  }

  // Try Yahoo Finance first (free)
  let result = await fetchFromYahoo(symbol, startDate, endDate);
  
  // Fallback to Alpha Vantage if Yahoo fails and API key is provided
  if (!result.success && alphaVantageKey) {
    result = await fetchFromAlphaVantage(symbol, alphaVantageKey);
  }

  // Use sample data if all APIs fail or explicitly requested
  if (!result.success || useSampleData) {
    const sampleData = generateSampleData(symbol, startDate, endDate);
    result = { success: true, data: sampleData, source: 'Sample Data (Simulated)' };
  }

  // Cache successful results
  if (result.success && result.data.length > 0 && useCache && result.source !== 'Sample Data (Simulated)') {
    await saveToCache(symbol, result.data);
  }

  return result;
}

/**
 * Get symbol information
 */
export function getSymbolInfo(symbol: string): { name: string; supported: boolean } {
  const info = FUTURES_SYMBOLS[symbol];
  return {
    name: info?.name || symbol,
    supported: !!info,
  };
}

/**
 * Get all supported symbols with their names
 */
export function getAllSymbols(): Array<{ symbol: string; name: string }> {
  return Object.entries(FUTURES_SYMBOLS).map(([symbol, info]) => ({
    symbol,
    name: info.name,
  }));
}
