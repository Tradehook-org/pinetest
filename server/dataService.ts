/**
 * Historical Data Service
 * Fetches OHLCV data using Polygon.io API with ETF proxies for futures
 */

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

// Futures symbol mapping with ETF proxies for Polygon.io
const SYMBOL_CONFIG: Record<string, { name: string; polygonProxy: string; pointValue: number }> = {
  'ES': { name: 'E-mini S&P 500', polygonProxy: 'SPY', pointValue: 50 },
  'NQ': { name: 'E-mini NASDAQ 100', polygonProxy: 'QQQ', pointValue: 20 },
  'CL': { name: 'Crude Oil', polygonProxy: 'USO', pointValue: 1000 },
  'GC': { name: 'Gold', polygonProxy: 'GLD', pointValue: 100 },
  'MES': { name: 'Micro E-mini S&P 500', polygonProxy: 'SPY', pointValue: 5 },
  'MNQ': { name: 'Micro E-mini NASDAQ 100', polygonProxy: 'QQQ', pointValue: 2 },
  'SI': { name: 'Silver', polygonProxy: 'SLV', pointValue: 5000 },
  'NG': { name: 'Natural Gas', polygonProxy: 'UNG', pointValue: 10000 },
  'ZB': { name: '30-Year T-Bond', polygonProxy: 'TLT', pointValue: 1000 },
  'ZN': { name: '10-Year T-Note', polygonProxy: 'IEF', pointValue: 1000 },
  'YM': { name: 'E-mini Dow', polygonProxy: 'DIA', pointValue: 5 },
  'RTY': { name: 'E-mini Russell 2000', polygonProxy: 'IWM', pointValue: 50 },
  '6E': { name: 'Euro FX', polygonProxy: 'FXE', pointValue: 125000 },
  '6J': { name: 'Japanese Yen', polygonProxy: 'FXY', pointValue: 12500000 },
  'HG': { name: 'Copper', polygonProxy: 'CPER', pointValue: 25000 },
};

export const SUPPORTED_SYMBOLS = Object.keys(SYMBOL_CONFIG);

/**
 * Get all supported symbols with their metadata
 */
export function getAllSymbols() {
  return Object.entries(SYMBOL_CONFIG).map(([symbol, config]) => ({
    symbol,
    name: config.name,
    pointValue: config.pointValue,
  }));
}

/**
 * Fetch historical data from Polygon.io
 */
async function fetchFromPolygon(symbol: string, startDate: Date, endDate: Date): Promise<DataFetchResult> {
  const apiKey = process.env.POLYGON_API_KEY;
  
  if (!apiKey) {
    console.log('[DataService] Polygon.io API key not configured');
    return {
      success: false,
      data: [],
      error: 'Polygon.io API key not configured',
    };
  }

  const config = SYMBOL_CONFIG[symbol];
  const polygonSymbol = config?.polygonProxy || symbol;
  
  const fromDate = startDate.toISOString().split('T')[0];
  const toDate = endDate.toISOString().split('T')[0];
  
  console.log(`[DataService] Fetching ${symbol} (${polygonSymbol}) via Polygon.io API, from: ${fromDate}, to: ${toDate}`);

  try {
    const url = `https://api.polygon.io/v2/aggs/ticker/${polygonSymbol}/range/1/day/${fromDate}/${toDate}?adjusted=true&sort=asc&limit=50000&apiKey=${apiKey}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[DataService] Polygon.io API error: ${response.status} - ${errorText}`);
      return {
        success: false,
        data: [],
        error: `Polygon.io API error: ${response.status}`,
      };
    }

    const json = await response.json();

    if (json.status === 'ERROR' || json.error) {
      console.error(`[DataService] Polygon.io error: ${json.error || json.message}`);
      return {
        success: false,
        data: [],
        error: json.error || json.message,
      };
    }

    if (!json.results || json.results.length === 0) {
      console.log('[DataService] No data returned from Polygon.io');
      return {
        success: false,
        data: [],
        error: 'No data available for the specified date range',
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
    console.error('[DataService] Polygon.io fetch error:', error);
    return {
      success: false,
      data: [],
      error: `Polygon.io fetch error: ${error instanceof Error ? error.message : 'Unknown error'}`,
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
  let price = 4500; // Starting price
  
  while (currentDate <= endDate) {
    // Skip weekends
    const dayOfWeek = currentDate.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      // Generate random price movement
      const change = (Math.random() - 0.5) * 50;
      const open = price;
      const close = price + change;
      const high = Math.max(open, close) + Math.random() * 20;
      const low = Math.min(open, close) - Math.random() * 20;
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
    
    currentDate = new Date(currentDate.getTime() + msPerDay);
  }
  
  return data;
}

/**
 * Main function to fetch historical data
 * Tries Polygon.io first, falls back to sample data
 */
export async function fetchHistoricalData(
  symbol: string,
  startDate: Date,
  endDate: Date
): Promise<DataFetchResult> {
  console.log(`[DataService] Fetching ${symbol} from ${startDate.toISOString()} to ${endDate.toISOString()}`);

  // Try Polygon.io first
  const polygonResult = await fetchFromPolygon(symbol, startDate, endDate);
  
  if (polygonResult.success && polygonResult.data.length > 0) {
    return polygonResult;
  }

  // Fall back to sample data
  console.log('[DataService] Using sample data as fallback');
  const sampleData = generateSampleData(startDate, endDate);
  
  return {
    success: true,
    data: sampleData,
    source: 'Sample Data (Simulated - API unavailable)',
  };
}
