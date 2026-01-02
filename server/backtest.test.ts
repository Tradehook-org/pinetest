import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

describe("backtest.run", () => {
  it("validates Pine Script code before running backtest", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.backtest.run({
      code: "invalid code without version",
      symbol: "ES",
      startDate: "2025-01-01",
      endDate: "2025-12-31",
      config: {
        initialCapital: 100000,
        positionSize: 100,
        positionSizeType: "percent",
        commission: 2.5,
        slippage: 0.5,
        pyramiding: 1,
      },
      useSampleData: true,
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe("Invalid Pine Script");
  });

  it("runs backtest successfully with valid Pine Script", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const validCode = `//@version=5
strategy("Test Strategy", overlay=true)

fastLength = input.int(10, "Fast SMA Length")
slowLength = input.int(20, "Slow SMA Length")

fastSMA = ta.sma(close, fastLength)
slowSMA = ta.sma(close, slowLength)

longCondition = ta.crossover(fastSMA, slowSMA)
shortCondition = ta.crossunder(fastSMA, slowSMA)

if (longCondition)
    strategy.entry("Long", strategy.long)

if (shortCondition)
    strategy.close("Long")`;

    const result = await caller.backtest.run({
      code: validCode,
      symbol: "ES",
      startDate: "2025-01-01",
      endDate: "2025-12-31",
      config: {
        initialCapital: 100000,
        positionSize: 100,
        positionSizeType: "percent",
        commission: 2.5,
        slippage: 0.5,
        pyramiding: 1,
      },
      useSampleData: true,
    });

    expect(result.success).toBe(true);
    expect(result.metrics).toBeDefined();
    expect(result.result).toBeDefined();
    expect(result.result?.trades).toBeDefined();
    expect(Array.isArray(result.result?.trades)).toBe(true);
  });

  it("returns metrics with expected fields", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const validCode = `//@version=5
strategy("Test Strategy", overlay=true)
if (bar_index % 10 == 0)
    strategy.entry("Long", strategy.long)
if (bar_index % 10 == 5)
    strategy.close("Long")`;

    const result = await caller.backtest.run({
      code: validCode,
      symbol: "ES",
      startDate: "2025-01-01",
      endDate: "2025-06-30",
      config: {
        initialCapital: 100000,
        positionSize: 100,
        positionSizeType: "percent",
        commission: 2.5,
        slippage: 0.5,
        pyramiding: 1,
      },
      useSampleData: true,
    });

    expect(result.success).toBe(true);
    expect(result.metrics).toHaveProperty("totalPnl");
    expect(result.metrics).toHaveProperty("roi");
    expect(result.metrics).toHaveProperty("winRate");
    expect(result.metrics).toHaveProperty("maxDrawdown");
    expect(result.metrics).toHaveProperty("sharpeRatio");
    expect(result.metrics).toHaveProperty("totalTrades");
  });
});

describe("pine.validate", () => {
  it("validates correct Pine Script syntax", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.pine.validate({
      code: `//@version=5
strategy("Test", overlay=true)
plot(close)`,
    });

    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("validates code without version directive as valid (lenient parser)", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // The parser is lenient and accepts code without version directive
    const result = await caller.pine.validate({
      code: `strategy("Test", overlay=true)
plot(close)`,
    });

    // Parser is lenient - it accepts code without version
    expect(result.isValid).toBe(true);
  });
});

describe("data.getSymbols", () => {
  it("returns list of supported symbols", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const symbols = await caller.data.getSymbols();

    expect(Array.isArray(symbols)).toBe(true);
    expect(symbols.length).toBeGreaterThan(0);
    expect(symbols[0]).toHaveProperty("symbol");
    expect(symbols[0]).toHaveProperty("name");
  });
});
