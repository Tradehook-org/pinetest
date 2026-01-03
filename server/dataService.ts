/**
 * Historical Data Service
 * Fetches OHLCV data for futures contracts using Tradovate WebSocket API (primary) and Polygon.io (fallback)
 */
import { getDb } from './db';
import { historicalData } from '../drizzle/schema';
import { eq, and, gte, lte } from 'drizzle-orm';
import WebSocket from 'ws';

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
 */
function getCurrentContractSymbol(baseSymbol: string): string {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  
  const quarterlyMonths = ['H', 'M', 'U', 'Z'];
  const quarterlyMonthNums = [2, 5, 8, 11];
  
  let contractYear = currentYear;
  let nextMonthIndex = quarterlyMonthNums.findIndex(m => m > currentMonth);
  
  if (nextMonthIndex === -1) {
    nextMonthIndex = 0;
    contractYear = currentYear + 1;
  }
  
  const contractMonth = quarterlyMonths[nextMonthIndex];
  const yearDigit = contractYear % 10;
  
  return `${baseSymbol}${contractMonth}${yearDigit}`;
}

/**
 * Get Tradovate access token
 */
async function getTradovateToken(): Promise<{ accessToken: string; mdAccessToken: string } | null> {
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
 * Fetch historical data from Tradovate using WebSocket API
 */
async function fetchFromTradovateWebSocket(symbol: string, startDate: Date, endDate: Date): Promise<DataFetchResult> {
  return new Promise(async (resolve) => {
    try {
      const tokens = await getTradovateToken();
      
      if (!tokens) {
        resolve({
          success: false,
          data: [],
          error: 'Tradovate authentication failed',
        });
        return;
      }

      const tradovateSymbol = TRADOVATE_SYMBOLS[symbol]?.tradovate || symbol;
      const contractSymbol = getCurrentContractSymbol(tradovateSymbol);
      
      console.log(`[DataService] WebSocket: Looking for contract: ${contractSymbol}`);

      // WebSocket URL for market data
      const wsUrl = process.env.TRADOVATE_ENV === 'live'
        ? 'wss://md.tradovateapi.com/v1/websocket'
        : 'wss://md-demo.tradovateapi.com/v1/websocket';

      console.log(`[DataService] Connecting to WebSocket: ${wsUrl}`);

      const ws = new WebSocket(wsUrl);
      let requestId = 1;
      let chartData: OHLCV[] = [];
      let authorized = false;
      let timeout: NodeJS.Timeout;

      // Set a timeout for the entire operation
      timeout = setTimeout(() => {
        console.log('[DataService] WebSocket timeout - closing connection');
        ws.close();
        resolve({
          success: false,
          data: [],
          error: 'Tradovate WebSocket timeout',
        });
      }, 30000); // 30 second timeout

      ws.on('open', () => {
        console.log('[DataService] WebSocket connected, authorizing...');
        
        // Send authorization message
        const authMsg = `authorize\n${requestId++}\n\n${tokens.mdAccessToken}`;
        ws.send(authMsg);
      });

      ws.on('message', (data: Buffer) => {
        const message = data.toString();
        
        // Parse the message (format: frame_type\nid\n\nbody or just body)
        const lines = message.split('\n');
        
        // Handle different message types
        if (message.startsWith('o')) {
          // Connection opened (SockJS)
          console.log('[DataService] WebSocket SockJS connection opened');
          return;
        }

        if (message.startsWith('a')) {
          // Array message from SockJS - extract the JSON
          try {
            const jsonStr = message.slice(1); // Remove 'a' prefix
            const parsed = JSON.parse(jsonStr);
            
            if (Array.isArray(parsed) && parsed.length > 0) {
              const innerMsg = parsed[0];
              
              // Check if it's an authorization response
              if (innerMsg.includes('"s":200') || innerMsg.includes('"authorized"')) {
                console.log('[DataService] WebSocket authorized successfully');
                authorized = true;
                
                // Now request chart data
                const chartRequest = {
                  symbol: contractSymbol,
                  chartDescription: {
                    underlyingType: 'MinuteBar',
                    elementSize: 1440, // Daily bars
                    elementSizeUnit: 'UnderlyingUnits',
                    withHistogram: false,
                  },
                  timeRange: {
                    asFarAsTimestamp: startDate.toISOString(),
                    closestTimestamp: endDate.toISOString(),
                  },
                };
                
                const chartMsg = `md/getChart\n${requestId++}\n\n${JSON.stringify(chartRequest)}`;
                console.log(`[DataService] Requesting chart data for ${contractSymbol}`);
                ws.send(chartMsg);
                return;
              }

              // Try to parse as chart data response
              try {
                const chartResponse = JSON.parse(innerMsg);
                
                // Check for chart data in the response
                if (chartResponse.d && chartResponse.d.charts) {
                  const charts = chartResponse.d.charts;
                  
                  for (const chart of charts) {
                    if (chart.bars && Array.isArray(chart.bars)) {
                      const baseTimestamp = chart.bt || 0;
                      const basePrice = chart.bp || 0;
                      
                      for (const bar of chart.bars) {
                        // Tradovate uses relative timestamps and prices
                        const timestamp = baseTimestamp + (bar.t || 0);
                        const open = basePrice + (bar.o || 0);
                        const high = basePrice + (bar.h || 0);
                        const low = basePrice + (bar.l || 0);
                        const close = basePrice + (bar.c || 0);
                        const volume = (bar.v || 0);
                        
                        chartData.push({
                          timestamp: timestamp * 1000, // Convert to milliseconds
                          open,
                          high,
                          low,
                          close,
                          volume,
                        });
                      }
                    }
                  }
                  
                  // Check if we have all the data (eoh = end of history)
                  if (chartResponse.d.eoh || charts.some((c: any) => c.eoh)) {
                    console.log(`[DataService] Received ${chartData.length} bars from Tradovate WebSocket`);
                    clearTimeout(timeout);
                    ws.close();
                    
                    if (chartData.length > 0) {
                      // Sort by timestamp
                      chartData.sort((a, b) => a.timestamp - b.timestamp);
                      
                      resolve({
                        success: true,
                        data: chartData,
                        source: `Tradovate WebSocket (${contractSymbol})`,
                      });
                    } else {
                      resolve({
                        success: false,
                        data: [],
                        error: 'No historical data available from Tradovate',
                      });
                    }
                    return;
                  }
                }
                
                // Check for error responses
                if (chartResponse.s && chartResponse.s !== 200) {
                  console.error(`[DataService] Tradovate WebSocket error: ${JSON.stringify(chartResponse)}`);
                }
              } catch (parseError) {
                // Not JSON, might be a different message type
              }
            }
          } catch (e) {
            // Not a SockJS array message
          }
        }

        // Handle raw JSON messages
        try {
          const jsonData = JSON.parse(message);
          
          if (jsonData.charts) {
            // Direct chart data response
            for (const chart of jsonData.charts) {
              if (chart.bars && Array.isArray(chart.bars)) {
                const baseTimestamp = chart.bt || Date.now() / 1000;
                const basePrice = chart.bp || 0;
                
                for (const bar of chart.bars) {
                  chartData.push({
                    timestamp: (baseTimestamp + (bar.t || 0)) * 1000,
                    open: basePrice + (bar.o || 0),
                    high: basePrice + (bar.h || 0),
                    low: basePrice + (bar.l || 0),
                    close: basePrice + (bar.c || 0),
                    volume: bar.v || 0,
                  });
                }
              }
            }
          }
        } catch (e) {
          // Not JSON
        }
      });

      ws.on('error', (error) => {
        console.error('[DataService] WebSocket error:', error);
        clearTimeout(timeout);
        resolve({
          success: false,
          data: [],
          error: `WebSocket error: ${error.message}`,
        });
      });

      ws.on('close', () => {
        console.log('[DataService] WebSocket closed');
        clearTimeout(timeout);
        
        if (chartData.length > 0) {
          chartData.sort((a, b) => a.timestamp - b.timestamp);
          resolve({
            success: true,
            data: chartData,
            source: `Tradovate WebSocket (${contractSymbol})`,
          });
        }
      });

    } catch (error) {
      console.error('[DataService] Tradovate WebSocket error:', error);
      resolve({
        success: false,
        data: [],
        error: error instanceof Error ? error.message : 'Unknown Tradovate WebSocket error',
      });
    }
  });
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
  let price = 4500 + Math.random() * 500;
  
  while (currentDate <= endDate) {
    const dayOfWeek = currentDate.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      const volatility = 0.015;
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
 * Tries sources in order: Cache -> Tradovate WebSocket -> Polygon -> Sample Data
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

  // 2. Try Tradovate WebSocket API (primary source for futures)
  console.log(`[DataService] Attempting to fetch ${symbol} from Tradovate WebSocket...`);
  const tradovateResult = await fetchFromTradovateWebSocket(symbol, startDate, endDate);
  
  if (tradovateResult.success && tradovateResult.data.length > 0) {
    await saveToCache(symbol, tradovateResult.data);
    return tradovateResult;
  }

  console.log(`[DataService] Tradovate WebSocket failed, trying Polygon.io fallback...`);

  // 3. Try Polygon.io as fallback
  const polygonResult = await fetchFromPolygon(symbol, startDate, endDate);
  
  if (polygonResult.success && polygonResult.data.length > 0) {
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
