/**
 * Market Data Cache Module for Pinetest
 * 
 * Caches historical market data to reduce API calls to Polygon.io
 * Historical data doesn't change, so we can cache it indefinitely.
 */

import { db } from '../db';
import { sql } from 'drizzle-orm';

interface CachedData {
  symbol: string;
  startDate: string;
  endDate: string;
  data: unknown;
  cachedAt: Date;
}

// In-memory LRU cache for frequently accessed data
const memoryCache = new Map<string, { data: unknown; accessedAt: number }>();
const MAX_MEMORY_CACHE_SIZE = 100; // Max entries in memory
const MEMORY_CACHE_TTL = 30 * 60 * 1000; // 30 minutes

/**
 * Generate cache key for market data
 */
function getCacheKey(symbol: string, startDate: string, endDate: string): string {
  return `${symbol}:${startDate}:${endDate}`;
}

/**
 * Clean up old entries from memory cache
 */
function cleanupMemoryCache(): void {
  const now = Date.now();
  const entries = Array.from(memoryCache.entries());
  
  // Remove expired entries
  for (const [key, value] of entries) {
    if (now - value.accessedAt > MEMORY_CACHE_TTL) {
      memoryCache.delete(key);
    }
  }
  
  // If still over limit, remove oldest entries
  if (memoryCache.size > MAX_MEMORY_CACHE_SIZE) {
    const sortedEntries = entries.sort((a, b) => a[1].accessedAt - b[1].accessedAt);
    const toRemove = sortedEntries.slice(0, memoryCache.size - MAX_MEMORY_CACHE_SIZE);
    for (const [key] of toRemove) {
      memoryCache.delete(key);
    }
  }
}

/**
 * Get cached market data
 * First checks memory cache, then database
 */
export async function getCachedMarketData(
  symbol: string,
  startDate: string,
  endDate: string
): Promise<unknown | null> {
  const cacheKey = getCacheKey(symbol, startDate, endDate);
  
  // Check memory cache first
  const memCached = memoryCache.get(cacheKey);
  if (memCached) {
    memCached.accessedAt = Date.now();
    console.log(`[DataCache] Memory cache hit for ${cacheKey}`);
    return memCached.data;
  }
  
  // Check database cache
  try {
    const result = await db.execute(sql`
      SELECT data FROM market_data_cache 
      WHERE symbol = ${symbol} 
        AND start_date = ${startDate} 
        AND end_date = ${endDate}
      LIMIT 1
    `);
    
    if (result.rows && result.rows.length > 0) {
      const data = JSON.parse((result.rows[0] as any).data);
      
      // Store in memory cache for faster subsequent access
      memoryCache.set(cacheKey, { data, accessedAt: Date.now() });
      cleanupMemoryCache();
      
      console.log(`[DataCache] Database cache hit for ${cacheKey}`);
      return data;
    }
  } catch (error) {
    // Table might not exist yet, that's okay
    console.log(`[DataCache] Cache lookup failed: ${error}`);
  }
  
  return null;
}

/**
 * Store market data in cache
 */
export async function cacheMarketData(
  symbol: string,
  startDate: string,
  endDate: string,
  data: unknown
): Promise<void> {
  const cacheKey = getCacheKey(symbol, startDate, endDate);
  
  // Store in memory cache
  memoryCache.set(cacheKey, { data, accessedAt: Date.now() });
  cleanupMemoryCache();
  
  // Store in database for persistence
  try {
    await db.execute(sql`
      INSERT INTO market_data_cache (symbol, start_date, end_date, data, created_at)
      VALUES (${symbol}, ${startDate}, ${endDate}, ${JSON.stringify(data)}, NOW())
      ON DUPLICATE KEY UPDATE data = ${JSON.stringify(data)}, created_at = NOW()
    `);
    console.log(`[DataCache] Cached data for ${cacheKey}`);
  } catch (error) {
    // If table doesn't exist, create it
    console.log(`[DataCache] Creating cache table...`);
    try {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS market_data_cache (
          id INT AUTO_INCREMENT PRIMARY KEY,
          symbol VARCHAR(20) NOT NULL,
          start_date VARCHAR(10) NOT NULL,
          end_date VARCHAR(10) NOT NULL,
          data LONGTEXT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY unique_range (symbol, start_date, end_date),
          INDEX idx_symbol (symbol)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
      
      // Retry insert
      await db.execute(sql`
        INSERT INTO market_data_cache (symbol, start_date, end_date, data, created_at)
        VALUES (${symbol}, ${startDate}, ${endDate}, ${JSON.stringify(data)}, NOW())
      `);
      console.log(`[DataCache] Created table and cached data for ${cacheKey}`);
    } catch (createError) {
      console.error(`[DataCache] Failed to create cache table: ${createError}`);
    }
  }
}

/**
 * Clear cache for a specific symbol (useful for testing)
 */
export async function clearCache(symbol?: string): Promise<void> {
  if (symbol) {
    // Clear specific symbol from memory
    for (const key of memoryCache.keys()) {
      if (key.startsWith(`${symbol}:`)) {
        memoryCache.delete(key);
      }
    }
    
    // Clear from database
    await db.execute(sql`DELETE FROM market_data_cache WHERE symbol = ${symbol}`);
  } else {
    // Clear all
    memoryCache.clear();
    await db.execute(sql`TRUNCATE TABLE market_data_cache`);
  }
}

/**
 * Get cache statistics
 */
export function getCacheStats(): { memoryEntries: number; memorySizeMB: number } {
  let totalSize = 0;
  for (const [, value] of memoryCache.entries()) {
    totalSize += JSON.stringify(value.data).length;
  }
  
  return {
    memoryEntries: memoryCache.size,
    memorySizeMB: Math.round(totalSize / 1024 / 1024 * 100) / 100,
  };
}
