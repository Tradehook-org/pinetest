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
 * Get contract ID for a futures symbol from Tradovate
 */
async function getContractId(symbol: string, accessToken: string): Promise<number | null> {
  try {
    const baseUrl = process.env.TRADOVATE_ENV === 'live' 
      ? 'https://live.tradovateapi.com' 
      : 'https://demo.tradovateapi.com';

    // Get the front month contract
    const response = await fetch(`${baseUrl}/v1/contract/find?name=${symbol}`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      console.error(`[DataService] Failed to find contract for ${symbol}`);
      return null;
    }

    const contract = await response.json();
    
    if (contract && contract.id) {
      console.log(`[DataService] Found contract ${symbol}: ID=${contract.id}, name=${contract.name}`);
      return contract.id;
    }

    return null;
  } catch (error) {
    console.error(`[DataService] Error finding contract for ${symbol}:`, error);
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

    // Get product info to find available contracts
    const tradovateSymbol = TRADOVATE_SYMBOLS[symbol]?.tradovate || symbol;
    
    // First, get the product to find contract maturity
    const productResponse = await fetch(`${baseUrl}/v1/product/find?name=${tradovateSymbol}`, {
      headers: {
        'Authorization': `Bearer ${tokens.accessToken}`,
        'Accept': 'application/json',
      },
    });

    if (!productResponse.ok) {
      console.error(`[DataService] Failed to find Tradovate product for ${symbol}`);
      return {
        success: false,
        data: [],
        error: `Product not found: ${symbol}`,
      };
    }

    const product = await productResponse.json();
    console.log(`[DataService] Found Tradovate product: ${product.name}, ID: ${product.id}`);

    // Get contract maturities for this product
    const maturityResponse = await fetch(`${baseUrl}/v1/contractMaturity/deps?masterid=${product.id}`, {
      headers: {
        'Authorization': `Bearer ${tokens.accessToken}`,
        'Accept': 'application/json',
      },
    });

    if (!maturityResponse.ok) {
      console.error(`[DataService] Failed to get contract maturities`);
      return {
        success: false,
        data: [],
        error: 'Failed to get contract maturities',
      };
    }

    const maturities = await maturityResponse.json();
    
    // Find the front month contract (first active maturity)
    const now = new Date();
    const activeMaturity = maturities.find((m: any) => new Date(m.expirationDate) > now);
    
    if (!activeMaturity) {
      console.error(`[DataService] No active contract found for ${symbol}`);
      return {
        success: false,
        data: [],
        error: 'No active contract found',
      };
    }

    // Get the contract for this maturity
    const contractResponse = await fetch(`${baseUrl}/v1/contract/deps?masterid=${activeMaturity.id}`, {
      headers: {
        'Authorization': `Bearer ${tokens.accessToken}`,
        'Accept': 'application/json',
      },
    });

    if (!contractResponse.ok) {
      return {
        success: false,
        data: [],
        error: 'Failed to get contract details',
      };
    }

    const contracts = await contractResponse.json();
    const contract = contracts[0];

    if (!contract) {
      return {
        success: false,
        data: [],
        error: 'No contract found for maturity',
      };
    }

    console.log(`[DataService] Using contract: ${contract.name}, ID: ${contract.id}`);

    // Fetch historical bars using the market data endpoint
    // Note: Tradovate historical data requires WebSocket for real-time, but we can use the bars endpoint
    const mdBaseUrl = 'https://md.tradovateapi.com';
    
    // Format dates for Tradovate API
    const startStr = startDate.toISOString();
    const endStr = endDate.toISOString();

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
      
      // Fall back to Polygon if Tradovate fails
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
      volume: bar.upVolume + bar.downVolume || 0,
    }));

    console.log(`[DataService] Fetched ${data.length} bars from Tradovate for ${symbol}`);

    return {
      success: true,
      data,
      source: 'Tradovate',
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
 * Fetch historical data using Polygon.io API (fallback)
 */
async function fetchFromPolygonAPI(symbol: string, startDate: Date, endDate: Date): Promise<DataFetchResult> {
  try {
    const polygonApiKey = process.env.POLYGON_API_KEY;
    
    if (!polygonApiKey) {
      console.log('[DataService] POLYGON_API_KEY not configured');
      return {
        success: false,
        data: [],
        error: 'POLYGON_API_KEY is not configured',
      };
    }

    const polygonSymbol = POLYGON_PROXIES[symbol] || symbol;
    const from = formatDate(startDate);
    const to = formatDate(endDate);
    
    console.log(`[DataService] Fetching ${symbol} (${polygonSymbol}) via Polygon.io API, from: ${from}, to: ${to}`);
    
    const url = `https://api.polygon.io/v2/aggs/ticker/${polygonSymbol}/range/1/day/${from}/${to}?adjusted=true&sort=asc&limit=50000&apiKey=${polygonApiKey}`;
    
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
    
    if (!json.results || json.results.length === 0) {
      return {
        success: false,
        data: [],
        error: `No data available for ${symbol}`,
      };
    }
    
    const data: OHLCV[] = json.results.map((bar: any) => ({
      timestamp: bar.t,
      open: bar.o,
      high: bar.h,
      low: bar.l,
      close: bar.c,
      volume: bar.v || 0,
    }));
    
    console.log(`[DataService] Fetched ${data.length} bars from Polygon.io for ${symbol} (using ${polygonSymbol} as proxy)`);
    
    return {
      success: true,
      data,
      source: `Polygon.io (${polygonSymbol} proxy)`,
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
function generateSampleData(symbol: string, startDate: Date, endDate: Date): OHLCV[] {
  console.log(`[DataService] Generating sample data for ${symbol}`);
  
  const data: OHLCV[] = [];
  const msPerDay = 24 * 60 * 60 * 1000;
  
  const basePrices: Record<string, number> = {
    'ES': 5000, 'NQ': 17500, 'CL': 75, 'GC': 2000,
    'MES': 5000, 'MNQ': 17500, 'SI': 25, 'NG': 3,
    'ZB': 120, 'ZN': 110, 'YM': 38000, 'RTY': 2000,
    '6E': 1.08, '6J': 0.0067, 'HG': 4.0,
  };
  
  let price = basePrices[symbol] || 100;
  let currentDate = new Date(startDate);
  
  while (currentDate <= endDate) {
    const dayOfWeek = currentDate.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      const volatility = 0.015;
      const change = (Math.random() - 0.5) * volatility * price;
      const open = price;
      const close = price + change;
      const high = Math.max(open, close) * (1 + Math.random() * 0.008);
      const low = Math.min(open, close) * (1 - Math.random() * 0.008);
      const volume = Math.floor(500000 + Math.random() * 2000000);
      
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
    
    const expectedDays = Math.ceil((endTs - startTs) / (1000 * 60 * 60 * 24)) * 0.7;
    if (cached.length < expectedDays * 0.8) {
      console.log(`[DataService] Cache has insufficient data (${cached.length} bars)`);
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
 * Priority: 1. Cache, 2. Tradovate API, 3. Polygon.io API, 4. Sample Data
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
  
  // If sample data explicitly requested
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
  
  // Try Tradovate API first (real futures data)
  console.log(`[DataService] Attempting to fetch ${symbol} from Tradovate...`);
  let result = await fetchFromTradovateAPI(symbol, startDate, endDate);
  
  // If Tradovate fails, try Polygon.io as fallback
  if (!result.success || result.data.length < 10) {
    console.log(`[DataService] Tradovate failed, trying Polygon.io fallback...`);
    result = await fetchFromPolygonAPI(symbol, startDate, endDate);
  }
  
  // If both APIs fail, use sample data
  if (!result.success || result.data.length < 10) {
    console.log(`[DataService] All APIs failed, falling back to sample data`);
    const sampleData = generateSampleData(symbol, startDate, endDate);
    result = { success: true, data: sampleData, source: 'Sample Data (APIs unavailable)' };
  }
  
  // Cache successful API results
  if (result.success && result.data.length > 0 && useCache && !result.source?.includes('Sample')) {
    await saveToCache(symbol, result.data);
  }
  
  return result;
}

/**
 * Get symbol information
 */
export function getSymbolInfo(symbol: string): { name: string; supported: boolean; isFutures: boolean } {
  const info = TRADOVATE_SYMBOLS[symbol];
  return {
    name: info?.name || symbol,
    supported: !!info,
    isFutures: !!info,
  };
}

/**
 * Get all supported symbols with their names
 */
export function getAllSymbols(): Array<{ symbol: string; name: string; pointValue: number }> {
  return Object.entries(TRADOVATE_SYMBOLS).map(([symbol, info]) => ({
    symbol,
    name: info.name,
    pointValue: info.pointValue,
  }));
}
