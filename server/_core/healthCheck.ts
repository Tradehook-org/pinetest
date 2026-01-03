/**
 * Health Check Module for Pinetest
 * Provides endpoints for monitoring and Kubernetes probes
 */

import { db } from '../db';
import { sql } from 'drizzle-orm';
import type { Express, Request, Response } from 'express';

interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  uptime: number;
  checks: {
    database: {
      status: 'healthy' | 'unhealthy';
      latency_ms: number;
      details: { connected: boolean };
    };
    memory: {
      status: 'healthy' | 'unhealthy';
      details: {
        heapUsedMB: number;
        heapTotalMB: number;
        heapPercentage: number;
        rssMB: number;
      };
    };
    eventLoop: {
      status: 'healthy' | 'unhealthy';
      latency_ms: number;
      details: { threshold_ms: number };
    };
  };
}

const startTime = Date.now();
const MEMORY_THRESHOLD = 0.95; // 95% heap usage
const EVENT_LOOP_THRESHOLD = 100; // 100ms

async function checkDatabase(): Promise<HealthCheckResult['checks']['database']> {
  const start = Date.now();
  try {
    await db.execute(sql`SELECT 1`);
    return {
      status: 'healthy',
      latency_ms: Date.now() - start,
      details: { connected: true },
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      latency_ms: Date.now() - start,
      details: { connected: false },
    };
  }
}

function checkMemory(): HealthCheckResult['checks']['memory'] {
  const memUsage = process.memoryUsage();
  const heapPercentage = memUsage.heapUsed / memUsage.heapTotal;
  
  return {
    status: heapPercentage < MEMORY_THRESHOLD ? 'healthy' : 'unhealthy',
    details: {
      heapUsedMB: Math.round(memUsage.heapUsed / 1024 / 1024),
      heapTotalMB: Math.round(memUsage.heapTotal / 1024 / 1024),
      heapPercentage: Math.round(heapPercentage * 100),
      rssMB: Math.round(memUsage.rss / 1024 / 1024),
    },
  };
}

async function checkEventLoop(): Promise<HealthCheckResult['checks']['eventLoop']> {
  return new Promise((resolve) => {
    const start = Date.now();
    setImmediate(() => {
      const latency = Date.now() - start;
      resolve({
        status: latency < EVENT_LOOP_THRESHOLD ? 'healthy' : 'unhealthy',
        latency_ms: latency,
        details: { threshold_ms: EVENT_LOOP_THRESHOLD },
      });
    });
  });
}

export async function healthCheck(): Promise<HealthCheckResult> {
  const [database, eventLoop] = await Promise.all([
    checkDatabase(),
    checkEventLoop(),
  ]);
  const memory = checkMemory();

  const checks = { database, memory, eventLoop };
  
  const allHealthy = Object.values(checks).every(c => c.status === 'healthy');
  const anyUnhealthy = Object.values(checks).some(c => c.status === 'unhealthy');

  return {
    status: allHealthy ? 'healthy' : anyUnhealthy ? 'unhealthy' : 'degraded',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    uptime: Math.floor((Date.now() - startTime) / 1000),
    checks,
  };
}

// Express route handlers
export async function healthCheckHandler(_req: Request, res: Response): Promise<void> {
  const health = await healthCheck();
  const statusCode = health.status === 'healthy' ? 200 : 
                     health.status === 'degraded' ? 200 : 503;
  res.status(statusCode).json(health);
}

export function livenessHandler(_req: Request, res: Response): void {
  res.json({ status: 'alive', timestamp: new Date().toISOString() });
}

export async function readinessHandler(_req: Request, res: Response): Promise<void> {
  const health = await healthCheck();
  if (health.checks.database.status === 'healthy') {
    res.json({ status: 'ready', timestamp: new Date().toISOString() });
  } else {
    res.status(503).json({ status: 'not ready', reason: 'database unavailable' });
  }
}

// Register health routes
export function registerHealthRoutes(app: Express): void {
  app.get('/api/health', healthCheckHandler);
  app.get('/api/health/live', livenessHandler);
  app.get('/api/health/ready', readinessHandler);
  console.log('[HealthCheck] Routes registered');
}
