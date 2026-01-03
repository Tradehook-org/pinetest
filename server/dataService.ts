/**
 * Historical Data Service
 * Fetches OHLCV data for futures contracts using Tradovate API (primary) and Polygon.io (fallback)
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

// Tradovate futures symbol mapping
const TRADOVATE_SYMBOLS: Record<string, { tradovate: string; name: string; pointValue: number }> = {
  'ES': { tradovate: 'ES', name: 'E-mini S&P 500', pointValue: 50 },
  'NQ': { tradovate: 'NQ', name: 'E-mini NASDAQ 100', pointValue: 20 },
  'CL': { tradovate: 'CL', name: 'Crude Oil', pointValue: 1000 },
  'GC': { tradovate: 'GC', name: 'Gold', pointValue: 100 },
  'MES': { tradovate: 'MES', name: 'Micro E-mini S&P 500', pointValue: 5 },
  'MNQ': { tradovate: 'MNQ', name: 'Micro E-mini NASDAQ 100', pointValue: 2 },
  'SI': { tradovate: 'SI', name: 'Silver', pointValue: 5000 },
  'NG': { tradovate: 'NG', name: 'Natural Gas', pointValue: 10000 },
  'ZB': { tradovate: 'ZB', name: '30-Year T-Bond', pointValue: 1000 },
  'ZN': { tradovate: 'ZN', name: '10-Year T-Note', pointValue: 1000 },
  'YM': { tradovate: 'YM', name: 'E-mini Dow', pointValue: 5 },
  'RTY': { tradovate: 'RTY', name: 'E-mini Russell 2000', pointValue: 50 },
  '6E': { tradovate: '6E', name: 'Euro FX', pointValue: 125000 },
  '6J': { tradovate: '6J', name: 'Japanese Yen', pointValue: 12500000 },
  'HG': { tradovate: 'HG', name: 'Copper', pointValue: 25000 },
};

// Polygon ETF proxies as fallback
const POLYGON_PROXIES: Record<string, string> = {
  'ES': 'SPY', 'NQ': 'QQQ', 'CL': 'USO', 'GC': 'GLD',
  'MES': 'SPY', 'MNQ': 'QQQ', 'SI': 'SLV', 'NG': 'UNG',
  'ZB': 'TLT', 'ZN': 'IEF', 'YM': 'DIA', 'RTY': 'IWM',
};

export const SUPPORTED_SYMBOLS = Object.keys(TRADOVATE_SYMBOLS);

// Tradovate token cache
let tradovateAccessToken: string | null = null;
let tradovateMdAccessToken: string | null = null;
let tokenExpiry: Date | null = null;

/**
 * Get the current front-month contract symbol for a futures product
 * E.g., for ES in January 2026, returns "ESH6" (March 2026 contract)
 */
function getCurrentContractSymbol(baseSymbol: string): string {
  const now = new Date();
  const currentMonth = now.getMonth(); // 0-11
  const currentYear = now.getFullYear();
  
  // Futures contract months: H=Mar, M=Jun, U=Sep, Z=Dec for most index futures
  // For ES, NQ, YM, RTY - quarterly contracts
  const quarterlyMonths = ['H', 'M', 'U', 'Z']; // Mar, Jun, Sep, Dec
  const quarterlyMonthNums = [2, 5, 8, 11]; // 0-indexed months
  
  // Find the next quarterly expiration
  let contractMonth: string;
  let contractYear = currentYear;
  
  // Find the next expiration month
  let nextMonthIndex = quarterlyMonthNums.findIndex(m => m > currentMonth);
  if (nextMonthIndex === -1) {
    // We're past December, roll to March next year
    nextMonthIndex = 0;
    contractYear = currentYear + 1;
  }
  
  contractMonth = quarterlyMonths[nextMonthIndex];
  
  // Year is represented as single digit (e.g., 2026 = 6)
  const yearDigit = contractYear % 10;
  
  return `${baseSymbol}${contractMonth}${yearDigit}`;
}

/**
 * Get Tradovate access token
 */
async function getTradovateToken(): Promise<{ accessToken: string; mdAccessToken: string } | null> {
  // Check if we have a valid cached token
  if (tradovateAccessToken && tradovateMdAccessToken && tokenExpiry && new Date() < tokenExpiry) {
    return { accessToken: tradovateAccessToken, mdAccessToken: tradovateMdAccessToken };
  }

  const username = process.env.TRADOVATE_USERNAME;
  const password = process.env.TRADOVATE_PASSWORD;
  const cid = process.env.TRADOVATE_CID;
  const secret = process.env.TRADOVATE_SECRET;

  if (!username || !password || !cid || !secret) {
    console.log('[DataService] Tradovate credentials not configured');
    return null;
  }

  try {
    // Use demo API for testing, live for production
    const baseUrl = process.env.TRADOVATE_ENV === 'live' 
      ? 'https://live.tradovateapi.com' 
      : 'https://demo.tradovateapi.com';

    const response = await fetch(`${baseUrl}/v1/auth/accesstokenrequest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        name: username,
        password: password,
        appId: 'PineTest',
        appVersion: '1.0',
        cid: parseInt(cid),
        sec: secret,
        deviceId: 'pinetest-backtester-001',
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[DataService] Tradovate auth error: ${response.status} - ${errorText}`);
      return null;
    }

    const json = await response.json();

    if (json.errorText) {
      console.error(`[DataService] Tradovate auth failed: ${json.errorText}`);
      return null;
    }

    // Cache the tokens
    tradovateAccessToken = json.accessToken;
    tradovateMdAccessToken = json.mdAccessToken;
    tokenExpiry = new Date(json.expirationTime);

    console.log(`[DataService] Tradovate authentication successful, token expires: ${tokenExpiry}`);

    return { accessToken: json.accessToken, mdAccessToken: json.mdAccessToken };
  } catch (error) {
    console.error('[DataService] Tradovate auth error:', error);
    return null;
  }
}

/**
 * Fetch historical data from Tradovate using REST API
 */
async function fetchFromTradovateAPI(symbol: string, startDate: Date, endDate: Date): Promise<DataFetchResult> {
  try {
    const tokens = await getTradovateToken();
    
    if (!tokens) {
      return {
        success: false,
        data: [],
        error: 'Tradovate authentication failed',
      };
    }

    const baseUrl = process.env.TRADOVATE_ENV === 'live' 
      ? 'https://live.tradovateapi.com' 
      : 'https://demo.tradovateapi.com';

    // Get the current front-month contract symbol
    const tradovateSymbol = TRADOVATE_SYMBOLS[symbol]?.tradovate || symbol;
    const contractSymbol = getCurrentContractSymbol(tradovateSymbol);
    
    console.log(`[DataService] Looking for contract: ${contractSymbol}`);

    // Use contract/find to get the specific contract
    const contractResponse = await fetch(`${baseUrl}/v1/contract/find?name=${contractSymbol}`, {
      headers: {
        'Authorization': `Bearer ${tokens.accessToken}`,
        'Accept': 'application/json',
      },
    });

    if (!contractResponse.ok) {
      console.error(`[DataService] Failed to find contract ${contractSymbol}`);
      return {
        success: false,
        data: [],
        error: `Contract not found: ${contractSymbol}`,
      };
    }

    const contract = await contractResponse.json();
    
    if (!contract || !contract.id) {
      console.error(`[DataService] Contract ${contractSymbol} not found in response`);
      return {
        success: false,
        data: [],
        error: `Contract not found: ${contractSymbol}`,
      };
    }

    console.log(`[DataService] Found contract: ${contract.name}, ID: ${contract.id}`);

    // Fetch historical bars using the market data endpoint
    const mdBaseUrl = process.env.TRADOVATE_ENV === 'live'
      ? 'https://md.tradovateapi.com'
      : 'https://md-demo.tradovateapi.com';
    
    // Format dates for Tradovate API
    const startStr = startDate.toISOString();
    const endStr = endDate.toISOString();

    console.log(`[DataService] Fetching bars from ${startStr} to ${endStr}`);

    // Try to get historical bars via the REST endpoint
    const barsResponse = await fetch(`${mdBaseUrl}/v1/md/getChart`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${tokens.mdAccessToken}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        symbol: contract.name,
        chartDescription: {
          underlyingType: 'MinuteBar',
          elementSize: 1440, // Daily bars (1440 minutes = 1 day)
          elementSizeUnit: 'UnderlyingUnits',
          withHistogram: false,
        },
        timeRange: {
          asFarAsTimestamp: startStr,
          closestTimestamp: endStr,
        },
      }),
    });

    if (!barsResponse.ok) {
      const errorText = await barsResponse.text();
      console.error(`[DataService] Tradovate market data error: ${barsResponse.status} - ${errorText}`);
      
      return {
        success: false,
        data: [],
        error: `Tradovate market data error: ${barsResponse.status}`,
      };
    }

    const barsData = await barsResponse.json();

    if (!barsData.bars || barsData.bars.length === 0) {
      console.log(`[DataService] No bars returned from Tradovate for ${symbol}`);
      return {
        success: false,
        data: [],
        error: 'No historical data available from Tradovate',
      };
    }

    // Transform Tradovate bars to OHLCV format
    const data: OHLCV[] = barsData.bars.map((bar: any) => ({
      timestamp: new Date(bar.timestamp).getTime(),
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
      volume: (bar.upVolume || 0) + (bar.downVolume || 0),
    }));

    console.log(`[DataService] Fetched ${data.length} bars from Tradovate for ${symbol} (${contract.name})`);

    return {
      success: true,
      data,
      source: `Tradovate (${contract.name})`,
    };
  } catch (error) {
    console.error('[DataService] Tradovate API error:', error);
    return {
      success: false,
      data: [],
      error: error instanceof Error ? error.message : 'Unknown Tradovate error',
    };
  }
}

/**
 * Format date as YYYY-MM-DD for Polygon API
 */
function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

/**
 * Fetch historical data from Polygon.io using ETF proxies
 */
async function fetchFromPolygon(symbol: string, startDate: Date, endDate: Date): Promise<DataFetchResult> {
  const apiKey = process.env.POLYGON_API_KEY;
  
  if (!apiKey) {
    console.log('[DataService] Polygon API key not configured');
    return {
      success: false,
      data: [],
      error: 'Polygon API key not configured',
    };
  }

  // Get the ETF proxy for this futures symbol
  const proxySymbol = POLYGON_PROXIES[symbol] || symbol;
  const from = formatDate(startDate);
  const to = formatDate(endDate);

  console.log(`[DataService] Fetching ${symbol} (${proxySymbol}) via Polygon.io API, from: ${from}, to: ${to}`);

  try {
    const url = `https://api.polygon.io/v2/aggs/ticker/${proxySymbol}/range/1/day/${from}/${to}?adjusted=true&sort=asc&limit=50000&apiKey=${apiKey}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[DataService] Polygon API error: ${response.status} - ${errorText}`);
      return {
        success: false,
        data: [],
        error: `Polygon API error: ${response.status}`,
      };
    }

    const json = await response.json();

    if (json.status === 'ERROR') {
      console.error(`[DataService] Polygon API error: ${json.error}`);
      return {
        success: false,
        data: [],
        error: json.error || 'Polygon API error',
      };
    }

    if (!json.results || json.results.length === 0) {
      console.log(`[DataService] No data returned from Polygon for ${proxySymbol}`);
      return {
        success: false,
        data: [],
        error: 'No data available from Polygon',
      };
    }

    // Transform Polygon data to OHLCV format
    const data: OHLCV[] = json.results.map((bar: any) => ({
      timestamp: bar.t,
      open: bar.o,
      high: bar.h,
      low: bar.l,
      close: bar.c,
      volume: bar.v,
    }));

    console.log(`[DataService] Fetched ${data.length} bars from Polygon.io for ${symbol} (using ${proxySymbol} as proxy)`);

    return {
      success: true,
      data,
      source: `Polygon.io (${proxySymbol} proxy)`,
    };
  } catch (error) {
    console.error('[DataService] Polygon API error:', error);
    return {
      success: false,
      data: [],
      error: error instanceof Error ? error.message : 'Unknown Polygon error',
    };
  }
}

/**
 * Generate sample data for testing when APIs are unavailable
 */
function generateSampleData(startDate: Date, endDate: Date): OHLCV[] {
  const data: OHLCV[] = [];
  const msPerDay = 24 * 60 * 60 * 1000;
  
  let currentDate = new Date(startDate);
  let price = 4500 + Math.random() * 500; // Starting price around S&P 500 level
  
  while (currentDate <= endDate) {
    // Skip weekends
    const dayOfWeek = currentDate.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      // Generate realistic OHLCV data
      const volatility = 0.015; // 1.5% daily volatility
      const change = (Math.random() - 0.5) * 2 * volatility * price;
      
      const open = price;
      const close = price + change;
      const high = Math.max(open, close) * (1 + Math.random() * 0.005);
      const low = Math.min(open, close) * (1 - Math.random() * 0.005);
      const volume = Math.floor(1000000 + Math.random() * 2000000);
      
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
 * Try to get data from cache
 */
async function getFromCache(symbol: string, startDate: Date, endDate: Date): Promise<OHLCV[] | null> {
  try {
    const db = getDb();
    if (!db) return null;

    const cached = await db
      .select()
      .from(historicalData)
      .where(
        and(
          eq(historicalData.symbol, symbol),
          gte(historicalData.timestamp, startDate),
          lte(historicalData.timestamp, endDate)
        )
      )
      .orderBy(historicalData.timestamp);

    if (cached.length > 0) {
      console.log(`[DataService] Found ${cached.length} cached bars for ${symbol}`);
      return cached.map(row => ({
        timestamp: row.timestamp.getTime(),
        open: parseFloat(row.open),
        high: parseFloat(row.high),
        low: parseFloat(row.low),
        close: parseFloat(row.close),
        volume: row.volume,
      }));
    }

    return null;
  } catch (error) {
    console.error('[DataService] Cache read error:', error);
    return null;
  }
}

/**
 * Save data to cache
 */
async function saveToCache(symbol: string, data: OHLCV[]): Promise<void> {
  try {
    const db = getDb();
    if (!db || data.length === 0) return;

    // Insert data in batches
    const batchSize = 100;
    for (let i = 0; i < data.length; i += batchSize) {
      const batch = data.slice(i, i + batchSize);
      await db.insert(historicalData).values(
        batch.map(bar => ({
          symbol,
          timestamp: new Date(bar.timestamp),
          open: bar.open.toString(),
          high: bar.high.toString(),
          low: bar.low.toString(),
          close: bar.close.toString(),
          volume: bar.volume,
        }))
      ).onDuplicateKeyUpdate({
        set: {
          open: historicalData.open,
          high: historicalData.high,
          low: historicalData.low,
          close: historicalData.close,
          volume: historicalData.volume,
        },
      });
    }

    console.log(`[DataService] Cached ${data.length} bars for ${symbol}`);
  } catch (error) {
    console.error('[DataService] Cache write error:', error);
  }
}

/**
 * Main function to fetch historical data
 * Tries sources in order: Cache -> Tradovate -> Polygon -> Sample Data
 */
export async function fetchHistoricalData(
  symbol: string,
  startDate: Date,
  endDate: Date
): Promise<DataFetchResult> {
  console.log(`[DataService] Fetching ${symbol} from ${startDate.toISOString()} to ${endDate.toISOString()}`);

  // 1. Try cache first
  const cached = await getFromCache(symbol, startDate, endDate);
  if (cached && cached.length > 50) {
    return {
      success: true,
      data: cached,
      source: 'Cache',
    };
  }

  // 2. Try Tradovate API (primary source for futures)
  console.log(`[DataService] Attempting to fetch ${symbol} from Tradovate...`);
  const tradovateResult = await fetchFromTradovateAPI(symbol, startDate, endDate);
  
  if (tradovateResult.success && tradovateResult.data.length > 0) {
    // Cache the data
    await saveToCache(symbol, tradovateResult.data);
    return tradovateResult;
  }

  console.log(`[DataService] Tradovate failed, trying Polygon.io fallback...`);

  // 3. Try Polygon.io as fallback
  const polygonResult = await fetchFromPolygon(symbol, startDate, endDate);
  
  if (polygonResult.success && polygonResult.data.length > 0) {
    // Cache the data
    await saveToCache(symbol, polygonResult.data);
    return polygonResult;
  }

  console.log(`[DataService] Polygon.io failed, using sample data...`);

  // 4. Fall back to sample data
  const sampleData = generateSampleData(startDate, endDate);
  
  return {
    success: true,
    data: sampleData,
    source: 'Sample Data (Simulated - API unavailable)',
  };
}

/**
 * Get symbol information
 */
export function getSymbolInfo(symbol: string) {
  return TRADOVATE_SYMBOLS[symbol] || { name: symbol, pointValue: 1 };
}

/**
 * Get all supported symbols with their info
 */
export function getAllSymbols() {
  return Object.entries(TRADOVATE_SYMBOLS).map(([symbol, info]) => ({
    symbol,
    name: info.name,
    pointValue: info.pointValue,
  }));
}
