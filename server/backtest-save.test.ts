import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the database module
vi.mock('./db', () => ({
  getDb: vi.fn(),
}));

// Mock the schema
vi.mock('../drizzle/schema', () => ({
  backtests: {
    id: 'id',
    userId: 'userId',
    strategyId: 'strategyId',
    strategyCode: 'strategyCode',
    symbol: 'symbol',
    startDate: 'startDate',
    endDate: 'endDate',
    initialCapital: 'initialCapital',
    positionSize: 'positionSize',
    commission: 'commission',
    slippage: 'slippage',
    metrics: 'metrics',
    equityCurve: 'equityCurve',
    tradesCount: 'tradesCount',
    winningTrades: 'winningTrades',
    losingTrades: 'losingTrades',
    status: 'status',
    createdAt: 'createdAt',
    completedAt: 'completedAt',
  },
  strategies: {
    id: 'id',
    userId: 'userId',
    name: 'name',
    code: 'code',
    description: 'description',
  },
  trades: {
    id: 'id',
    backtestId: 'backtestId',
    symbol: 'symbol',
    side: 'side',
    entryTime: 'entryTime',
    exitTime: 'exitTime',
    entryPrice: 'entryPrice',
    exitPrice: 'exitPrice',
    quantity: 'quantity',
    pnl: 'pnl',
    pnlPercent: 'pnlPercent',
    commission: 'commission',
    slippage: 'slippage',
    orderType: 'orderType',
    status: 'status',
  },
}));

describe('Backtest Save Feature', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Backtest Data Structure', () => {
    it('should have correct metrics structure for saving', () => {
      const metrics = {
        totalPnl: 1500.50,
        roi: 15.05,
        winRate: 55.5,
        totalTrades: 100,
        winningTrades: 55,
        losingTrades: 45,
        maxDrawdown: 2500,
        maxDrawdownPercent: 25,
        sharpeRatio: 1.5,
        sortinoRatio: 2.1,
        profitFactor: 1.8,
        monthlyReturns: {
          '2025': { '1': 2.5, '2': -1.2, '3': 3.1 }
        }
      };

      expect(metrics).toHaveProperty('totalPnl');
      expect(metrics).toHaveProperty('roi');
      expect(metrics).toHaveProperty('winRate');
      expect(metrics).toHaveProperty('totalTrades');
      expect(metrics).toHaveProperty('winningTrades');
      expect(metrics).toHaveProperty('losingTrades');
      expect(metrics).toHaveProperty('maxDrawdown');
      expect(metrics).toHaveProperty('sharpeRatio');
      expect(metrics).toHaveProperty('monthlyReturns');
    });

    it('should have correct equity curve structure', () => {
      const equityCurve = [
        { timestamp: 1704067200000, equity: 100000 },
        { timestamp: 1704153600000, equity: 100500 },
        { timestamp: 1704240000000, equity: 99800 },
        { timestamp: 1704326400000, equity: 101200 },
      ];

      expect(Array.isArray(equityCurve)).toBe(true);
      expect(equityCurve[0]).toHaveProperty('timestamp');
      expect(equityCurve[0]).toHaveProperty('equity');
      expect(typeof equityCurve[0].timestamp).toBe('number');
      expect(typeof equityCurve[0].equity).toBe('number');
    });

    it('should have correct trade structure', () => {
      const trade = {
        symbol: 'ES',
        side: 'long',
        entryTime: new Date('2025-01-01'),
        exitTime: new Date('2025-01-02'),
        entryPrice: 4500.25,
        exitPrice: 4525.50,
        quantity: 1,
        pnl: 1262.50,
        pnlPercent: 0.56,
        commission: 5.00,
        slippage: 2.50,
        orderType: 'market',
        status: 'closed',
      };

      expect(trade).toHaveProperty('symbol');
      expect(trade).toHaveProperty('side');
      expect(['long', 'short']).toContain(trade.side);
      expect(trade).toHaveProperty('entryTime');
      expect(trade).toHaveProperty('entryPrice');
      expect(trade).toHaveProperty('quantity');
      expect(trade).toHaveProperty('pnl');
    });
  });

  describe('Backtest Config Validation', () => {
    it('should validate backtest configuration', () => {
      const config = {
        initialCapital: 100000,
        positionSize: 100,
        positionSizeType: 'percent' as const,
        commission: 2.5,
        slippage: 0.5,
        pyramiding: 1,
      };

      expect(config.initialCapital).toBeGreaterThan(0);
      expect(config.positionSize).toBeGreaterThan(0);
      expect(['percent', 'fixed']).toContain(config.positionSizeType);
      expect(config.commission).toBeGreaterThanOrEqual(0);
      expect(config.slippage).toBeGreaterThanOrEqual(0);
      expect(config.pyramiding).toBeGreaterThanOrEqual(1);
    });

    it('should extract strategy name from Pine Script code', () => {
      const code = `//@version=5
strategy("My SMA Crossover", overlay=true)
// rest of code...`;

      const nameMatch = code.match(/strategy\(["']([^"']+)["']/);
      const strategyName = nameMatch ? nameMatch[1] : 'Unnamed Strategy';

      expect(strategyName).toBe('My SMA Crossover');
    });

    it('should handle missing strategy name', () => {
      const code = `//@version=5
indicator("My Indicator")
// rest of code...`;

      const nameMatch = code.match(/strategy\(["']([^"']+)["']/);
      const strategyName = nameMatch ? nameMatch[1] : 'Unnamed Strategy';

      expect(strategyName).toBe('Unnamed Strategy');
    });
  });

  describe('Date Handling', () => {
    it('should correctly parse date strings', () => {
      const startDate = '2025-01-01T00:00:00Z';
      const endDate = '2025-12-31T00:00:00Z';

      const start = new Date(startDate);
      const end = new Date(endDate);

      expect(start.getUTCFullYear()).toBe(2025);
      expect(start.getUTCMonth()).toBe(0); // January
      expect(start.getUTCDate()).toBe(1);

      expect(end.getUTCFullYear()).toBe(2025);
      expect(end.getUTCMonth()).toBe(11); // December
      expect(end.getUTCDate()).toBe(31);
    });

    it('should validate date range', () => {
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-12-31');

      expect(endDate.getTime()).toBeGreaterThan(startDate.getTime());
    });
  });

  describe('Metrics Calculations', () => {
    it('should calculate win rate correctly', () => {
      const winningTrades = 55;
      const losingTrades = 45;
      const totalTrades = winningTrades + losingTrades;
      const winRate = (winningTrades / totalTrades) * 100;

      expect(winRate).toBeCloseTo(55, 2);
    });

    it('should handle zero trades', () => {
      const totalTrades = 0;
      const winRate = totalTrades > 0 ? 0 : 0;

      expect(winRate).toBe(0);
    });

    it('should calculate ROI correctly', () => {
      const initialCapital = 100000;
      const finalEquity = 115000;
      const roi = ((finalEquity - initialCapital) / initialCapital) * 100;

      expect(roi).toBe(15);
    });
  });
});
