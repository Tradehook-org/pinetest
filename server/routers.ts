import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { parsePineScript, validatePineScript, PINE_SCRIPT_BUILTINS, PINE_SCRIPT_KEYWORDS } from "./pineParser";
import { parseNinjaScript, validateNinjaScript } from "./backtesting/ninjascript-parser";
import { runNinjaScriptBacktest, NinjaBacktestConfig } from "./ninjaScriptEngine";
import { fetchHistoricalData, getAllSymbols, SUPPORTED_SYMBOLS } from "./dataService";
import { runBacktest, BacktestConfig } from "./backtestEngine";
import { calculateMetrics, getTradeDistribution, formatMetricsForDisplay } from "./metrics";
import { WalkForwardEngine, WalkForwardConfig, ParameterRange } from "./walkForwardEngine";
import { runMonteCarloSimulation, DEFAULT_MONTE_CARLO_CONFIG, MonteCarloConfig, Trade as MonteCarloTrade } from "./monteCarloEngine";
import { getDb } from "./db";
import { strategies, backtests, trades, deployments, users, scheduledBacktests } from "../drizzle/schema";
import { eq, desc } from "drizzle-orm";
import { nanoid } from "nanoid";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    
    register: publicProcedure
      .input(z.object({
        email: z.string().email(),
        password: z.string().min(8, 'Password must be at least 8 characters'),
        name: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const { registerUser, generateToken } = await import('./auth');
        const { userId } = await registerUser(input.email, input.password, input.name);
        
        // Generate token and set cookie
        const token = generateToken({ userId, email: input.email, role: 'user' });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
        
        return { success: true, userId };
      }),
    
    login: publicProcedure
      .input(z.object({
        email: z.string().email(),
        password: z.string(),
      }))
      .mutation(async ({ input, ctx }) => {
        const { loginUser } = await import('./auth');
        const { token, user } = await loginUser(input.email, input.password);
        
        // Set cookie
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
        
        return { success: true, user };
      }),
    
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // Pine Script validation
  pine: router({
    validate: publicProcedure
      .input(z.object({ code: z.string() }))
      .mutation(({ input }) => {
        return validatePineScript(input.code);
      }),

    parse: publicProcedure
      .input(z.object({ code: z.string() }))
      .mutation(({ input }) => {
        return parsePineScript(input.code);
      }),

    getBuiltins: publicProcedure.query(() => ({
      functions: PINE_SCRIPT_BUILTINS,
      keywords: PINE_SCRIPT_KEYWORDS,
    })),
  }),

  // NinjaScript validation and parsing
  ninjascript: router({
    validate: publicProcedure
      .input(z.object({ code: z.string() }))
      .mutation(({ input }) => {
        return validateNinjaScript(input.code);
      }),

    parse: publicProcedure
      .input(z.object({ code: z.string() }))
      .mutation(({ input }) => {
        return parseNinjaScript(input.code);
      }),

    backtest: publicProcedure
      .input(z.object({
        code: z.string(),
        symbol: z.string(),
        startDate: z.string(),
        endDate: z.string(),
        config: z.object({
          initialCapital: z.number(),
          positionSize: z.number(),
          positionSizeType: z.enum(['percent', 'fixed']),
          commission: z.number(),
          slippage: z.number(),
          tickSize: z.number().optional(),
        }),
        useSampleData: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        // Validate NinjaScript first
        const validation = validateNinjaScript(input.code);
        if (!validation.isValid) {
          return {
            success: false,
            error: 'Invalid NinjaScript',
            parseErrors: validation.errors,
          };
        }

        // Fetch historical data
        const dataResult = await fetchHistoricalData(
          input.symbol,
          new Date(input.startDate),
          new Date(input.endDate),
          { useSampleData: input.useSampleData }
        );

        if (!dataResult.success || dataResult.data.length === 0) {
          return {
            success: false,
            error: dataResult.error || 'No historical data available',
          };
        }

        // Run NinjaScript backtest
        const ninjaConfig: NinjaBacktestConfig = {
          initialCapital: input.config.initialCapital,
          positionSize: input.config.positionSize,
          positionSizeType: input.config.positionSizeType,
          commission: input.config.commission,
          slippage: input.config.slippage,
          tickSize: input.config.tickSize || 0.25, // Default tick size for ES
        };

        const backtestResult = runNinjaScriptBacktest(
          input.code,
          dataResult.data,
          input.symbol,
          ninjaConfig
        );

        // Calculate metrics using existing metrics calculator
        const metrics = calculateMetrics(
          {
            trades: backtestResult.trades.map(t => ({
              ...t,
              orderType: t.orderType as 'market' | 'limit' | 'stop' | 'stop_limit',
            })),
            equityCurve: backtestResult.equityCurve,
            finalEquity: backtestResult.finalEquity,
            totalTrades: backtestResult.totalTrades,
            winningTrades: backtestResult.winningTrades,
            losingTrades: backtestResult.losingTrades,
            totalPnl: backtestResult.totalPnl,
            totalCommission: backtestResult.totalCommission,
            totalSlippage: backtestResult.totalSlippage,
            maxDrawdown: backtestResult.maxDrawdown,
            maxDrawdownPercent: backtestResult.maxDrawdownPercent,
            startDate: backtestResult.startDate,
            endDate: backtestResult.endDate,
          },
          input.config.initialCapital
        );
        const distribution = getTradeDistribution(backtestResult.trades as any);
        const formattedMetrics = formatMetricsForDisplay(metrics);

        return {
          success: true,
          result: backtestResult,
          metrics,
          distribution,
          formattedMetrics,
          dataSource: dataResult.source,
          parseResult: backtestResult.parseResult,
        };
      }),
  }),

  // Historical data
  data: router({
    getSymbols: publicProcedure.query(() => getAllSymbols()),

    fetch: publicProcedure
      .input(z.object({
        symbol: z.string(),
        startDate: z.string(),
        endDate: z.string(),
        useSampleData: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        const result = await fetchHistoricalData(
          input.symbol,
          new Date(input.startDate),
          new Date(input.endDate),
          { useSampleData: input.useSampleData }
        );
        return result;
      }),
  }),

  // Backtesting
  backtest: router({
    run: publicProcedure
      .input(z.object({
        code: z.string(),
        symbol: z.string(),
        startDate: z.string(),
        endDate: z.string(),
        config: z.object({
          initialCapital: z.number(),
          positionSize: z.number(),
          positionSizeType: z.enum(['percent', 'fixed']),
          commission: z.number(),
          slippage: z.number(),
          pyramiding: z.number(),
        }),
        useSampleData: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        // Parse the Pine Script
        const parseResult = parsePineScript(input.code);
        if (!parseResult.isValid) {
          return {
            success: false,
            error: 'Invalid Pine Script',
            parseErrors: parseResult.errors,
          };
        }

        // Fetch historical data
        const dataResult = await fetchHistoricalData(
          input.symbol,
          new Date(input.startDate),
          new Date(input.endDate),
          { useSampleData: input.useSampleData }
        );

        if (!dataResult.success || dataResult.data.length === 0) {
          return {
            success: false,
            error: dataResult.error || 'No historical data available',
          };
        }

        // Run backtest
        const backtestResult = runBacktest(
          dataResult.data,
          parseResult,
          input.symbol,
          input.config as BacktestConfig
        );

        // Calculate metrics
        const metrics = calculateMetrics(backtestResult, input.config.initialCapital);
        const distribution = getTradeDistribution(backtestResult.trades);
        const formattedMetrics = formatMetricsForDisplay(metrics);

        return {
          success: true,
          result: backtestResult,
          metrics,
          distribution,
          formattedMetrics,
          dataSource: dataResult.source,
          parseResult,
        };
      }),

    // Walk-forward optimization
    walkForward: publicProcedure
      .input(z.object({
        code: z.string(),
        symbol: z.string(),
        startDate: z.string(),
        endDate: z.string(),
        config: z.object({
          initialCapital: z.number(),
          positionSize: z.number(),
          positionSizeType: z.enum(['percent', 'fixed']),
          commission: z.number(),
          slippage: z.number(),
          pyramiding: z.number(),
        }),
        walkForwardConfig: z.object({
          numWindows: z.number().min(2).max(10),
          inSampleRatio: z.number().min(0.5).max(0.9),
          parameterRanges: z.array(z.object({
            name: z.string(),
            min: z.number(),
            max: z.number(),
            step: z.number(),
          })),
        }),
        useSampleData: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        // Fetch historical data
        const dataResult = await fetchHistoricalData(
          input.symbol,
          new Date(input.startDate),
          new Date(input.endDate),
          { useSampleData: input.useSampleData }
        );

        if (!dataResult.success || dataResult.data.length === 0) {
          return {
            success: false,
            error: dataResult.error || 'No historical data available',
          };
        }

        // Run walk-forward optimization
        const engine = new WalkForwardEngine();
        const wfConfig: WalkForwardConfig = {
          numWindows: input.walkForwardConfig.numWindows,
          inSampleRatio: input.walkForwardConfig.inSampleRatio,
          parameterRanges: input.walkForwardConfig.parameterRanges as ParameterRange[],
          backtestConfig: input.config,
          symbol: input.symbol,
        };

        try {
          const result = await engine.run(dataResult.data, input.code, wfConfig);
          return {
            success: true,
            result,
            dataSource: dataResult.source,
          };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Walk-forward optimization failed',
          };
        }
      }),

    // Monte Carlo simulation
    monteCarlo: publicProcedure
      .input(z.object({
        trades: z.array(z.object({
          pnl: z.number(),
          entryTime: z.string(),
          exitTime: z.string(),
          side: z.enum(['long', 'short']),
        })),
        initialCapital: z.number(),
        config: z.object({
          numSimulations: z.number().min(100).max(10000).default(1000),
          confidenceLevel: z.number().min(0.9).max(0.99).default(0.95),
          ruinThreshold: z.number().min(0.1).max(0.9).default(0.5),
          method: z.enum(['shuffle', 'bootstrap', 'both']).default('shuffle'),
        }).optional(),
      }))
      .mutation(async ({ input }) => {
        const config: MonteCarloConfig = {
          ...DEFAULT_MONTE_CARLO_CONFIG,
          ...input.config,
        };

        const trades: MonteCarloTrade[] = input.trades.map(t => ({
          pnl: t.pnl,
          entryTime: new Date(t.entryTime),
          exitTime: new Date(t.exitTime),
          side: t.side,
        }));

        try {
          const result = runMonteCarloSimulation(trades, input.initialCapital, config);
          return {
            success: true,
            result,
          };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Monte Carlo simulation failed',
          };
        }
      }),

    // Save backtest to database
    save: protectedProcedure
      .input(z.object({
        strategyName: z.string(),
        code: z.string(),
        symbol: z.string(),
        startDate: z.string(),
        endDate: z.string(),
        config: z.object({
          initialCapital: z.number(),
          positionSize: z.number(),
          positionSizeType: z.enum(['percent', 'fixed']),
          commission: z.number(),
          slippage: z.number(),
          pyramiding: z.number(),
        }),
        result: z.any(),
        metrics: z.any(),
        scheduledBacktestId: z.number().optional(), // For scheduled backtest notifications
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        // Save or update strategy
        const existingStrategy = await db.select()
          .from(strategies)
          .where(eq(strategies.userId, ctx.user.id))
          .limit(1);

        let strategyId: number;
        
        if (existingStrategy.length > 0 && existingStrategy[0].name === input.strategyName) {
          strategyId = existingStrategy[0].id;
          await db.update(strategies)
            .set({ code: input.code, updatedAt: new Date() })
            .where(eq(strategies.id, strategyId));
        } else {
          const [newStrategy] = await db.insert(strategies)
            .values({
              userId: ctx.user.id,
              name: input.strategyName,
              code: input.code,
              description: `Backtest on ${input.symbol}`,
            })
            .$returningId();
          strategyId = newStrategy.id;
        }

        // Save backtest with equity curve and trade counts
        const [newBacktest] = await db.insert(backtests)
          .values({
            strategyId,
            userId: ctx.user.id,
            strategyCode: input.code,
            symbol: input.symbol,
            startDate: new Date(input.startDate),
            endDate: new Date(input.endDate),
            initialCapital: String(input.config.initialCapital),
            positionSize: String(input.config.positionSize),
            commission: String(input.config.commission),
            slippage: String(input.config.slippage),
            metrics: input.metrics,
            equityCurve: input.result.equityCurve || [],
            tradesCount: input.metrics.totalTrades || 0,
            winningTrades: input.metrics.winningTrades || 0,
            losingTrades: input.metrics.losingTrades || 0,
            status: 'completed',
            completedAt: new Date(),
          })
          .$returningId();

        // Save trades
        for (const trade of input.result.trades) {
          await db.insert(trades).values({
            backtestId: newBacktest.id,
            symbol: trade.symbol,
            side: trade.side,
            entryTime: new Date(trade.entryTime),
            exitTime: trade.exitTime ? new Date(trade.exitTime) : null,
            entryPrice: trade.entryPrice,
            exitPrice: trade.exitPrice || null,
            quantity: trade.quantity,
            pnl: trade.pnl || null,
            pnlPercent: trade.pnlPercent || null,
            commission: trade.commission,
            slippage: trade.slippage,
            orderType: trade.orderType,
            status: trade.status,
          });
        }

        // Check if this is a scheduled backtest and send notification
        if (input.scheduledBacktestId) {
          const { sendBacktestCompletionNotification } = await import('./backtestNotification');
          
          // Get the scheduled backtest details
          const [schedule] = await db.select()
            .from(scheduledBacktests)
            .where(eq(scheduledBacktests.id, input.scheduledBacktestId))
            .limit(1);
          
          if (schedule && schedule.notifyOnComplete === 1) {
            // Get strategy name
            const [strategy] = await db.select()
              .from(strategies)
              .where(eq(strategies.id, schedule.strategyId))
              .limit(1);
            
            const finalEquity = input.config.initialCapital + (input.metrics.totalPnL || 0);
            
            await sendBacktestCompletionNotification({
              scheduleName: schedule.name,
              strategyName: strategy?.name || input.strategyName,
              symbol: input.symbol,
              startDate: input.startDate,
              endDate: input.endDate,
              initialCapital: input.config.initialCapital,
              finalEquity,
              totalPnL: input.metrics.totalPnL || 0,
              roi: input.metrics.roi || 0,
              winRate: input.metrics.winRate || 0,
              totalTrades: input.metrics.totalTrades || 0,
              winningTrades: input.metrics.winningTrades || 0,
              losingTrades: input.metrics.losingTrades || 0,
              sharpeRatio: input.metrics.sharpeRatio,
              maxDrawdown: input.metrics.maxDrawdown,
              profitFactor: input.metrics.profitFactor,
            });
            
            // Update last notification sent timestamp
            await db.update(scheduledBacktests)
              .set({ lastNotificationSentAt: new Date() })
              .where(eq(scheduledBacktests.id, input.scheduledBacktestId));
          }
        }

        return { success: true, backtestId: newBacktest.id, strategyId };
      }),

    // Get user's backtests
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];

      return db.select()
        .from(backtests)
        .where(eq(backtests.userId, ctx.user.id))
        .orderBy(desc(backtests.createdAt))
        .limit(50);
    }),

    // Get single backtest with trades
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) return null;

        const [backtest] = await db.select()
          .from(backtests)
          .where(eq(backtests.id, input.id))
          .limit(1);

        if (!backtest || backtest.userId !== ctx.user.id) return null;

        // Get trades for this backtest
        const backtestTrades = await db.select()
          .from(trades)
          .where(eq(trades.backtestId, input.id))
          .orderBy(desc(trades.entryTime));

        return {
          ...backtest,
          trades: backtestTrades,
        };
      }),

    // Delete a backtest
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        // Verify ownership
        const [backtest] = await db.select()
          .from(backtests)
          .where(eq(backtests.id, input.id))
          .limit(1);

        if (!backtest || backtest.userId !== ctx.user.id) {
          throw new Error('Backtest not found');
        }

        // Delete trades first
        await db.delete(trades).where(eq(trades.backtestId, input.id));
        
        // Delete backtest
        await db.delete(backtests).where(eq(backtests.id, input.id));

        return { success: true };
      }),
  }),

  // Strategy management
  strategy: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];

      return db.select()
        .from(strategies)
        .where(eq(strategies.userId, ctx.user.id))
        .orderBy(strategies.sortOrder, desc(strategies.updatedAt));
    }),

    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) return null;

        const [strategy] = await db.select()
          .from(strategies)
          .where(eq(strategies.id, input.id))
          .limit(1);

        if (strategy?.userId !== ctx.user.id) return null;
        return strategy;
      }),

    save: protectedProcedure
      .input(z.object({
        id: z.number().optional(),
        name: z.string(),
        code: z.string(),
        description: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        if (input.id) {
          await db.update(strategies)
            .set({
              name: input.name,
              code: input.code,
              description: input.description,
              updatedAt: new Date(),
            })
            .where(eq(strategies.id, input.id));
          return { id: input.id };
        } else {
          const [newStrategy] = await db.insert(strategies)
            .values({
              userId: ctx.user.id,
              name: input.name,
              code: input.code,
              description: input.description,
            })
            .$returningId();
          return { id: newStrategy.id };
        }
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        await db.delete(strategies)
          .where(eq(strategies.id, input.id));
        return { success: true };
      }),

    // Share a strategy (generate share link)
    share: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        // Verify ownership
        const [strategy] = await db.select()
          .from(strategies)
          .where(eq(strategies.id, input.id))
          .limit(1);

        if (!strategy || strategy.userId !== ctx.user.id) {
          throw new Error('Strategy not found');
        }

        // Generate share ID if not exists
        const shareId = strategy.shareId || nanoid(12);

        await db.update(strategies)
          .set({ 
            isPublic: 1, 
            shareId,
            updatedAt: new Date() 
          })
          .where(eq(strategies.id, input.id));

        return { shareId, isPublic: true };
      }),

    // Unshare a strategy
    unshare: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        // Verify ownership
        const [strategy] = await db.select()
          .from(strategies)
          .where(eq(strategies.id, input.id))
          .limit(1);

        if (!strategy || strategy.userId !== ctx.user.id) {
          throw new Error('Strategy not found');
        }

        await db.update(strategies)
          .set({ 
            isPublic: 0,
            updatedAt: new Date() 
          })
          .where(eq(strategies.id, input.id));

        return { isPublic: false };
      }),

    // Get public strategy by share ID (no auth required)
    getPublic: publicProcedure
      .input(z.object({ shareId: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return null;

        const [strategy] = await db.select()
          .from(strategies)
          .where(eq(strategies.shareId, input.shareId))
          .limit(1);

        if (!strategy || strategy.isPublic !== 1) return null;

        // Increment view count
        await db.update(strategies)
          .set({ viewCount: (strategy.viewCount || 0) + 1 })
          .where(eq(strategies.id, strategy.id));

        // Get author info
        const [author] = await db.select({ name: users.name })
          .from(users)
          .where(eq(users.id, strategy.userId))
          .limit(1);

        return {
          id: strategy.id,
          name: strategy.name,
          description: strategy.description,
          code: strategy.code,
          shareId: strategy.shareId,
          viewCount: (strategy.viewCount || 0) + 1,
          cloneCount: strategy.cloneCount || 0,
          authorName: author?.name || 'Anonymous',
          createdAt: strategy.createdAt,
          updatedAt: strategy.updatedAt,
        };
      }),

    // Clone a public strategy
    clone: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        // Get the public strategy
        const [sourceStrategy] = await db.select()
          .from(strategies)
          .where(eq(strategies.shareId, input.shareId))
          .limit(1);

        if (!sourceStrategy || sourceStrategy.isPublic !== 1) {
          throw new Error('Strategy not found or not public');
        }

        // Create a copy for the current user
        const [newStrategy] = await db.insert(strategies)
          .values({
            userId: ctx.user.id,
            name: `${sourceStrategy.name} (Copy)`,
            description: sourceStrategy.description,
            code: sourceStrategy.code,
            isPublic: 0,
          })
          .$returningId();

        // Increment clone count on source
        await db.update(strategies)
          .set({ cloneCount: (sourceStrategy.cloneCount || 0) + 1 })
          .where(eq(strategies.id, sourceStrategy.id));

        return { id: newStrategy.id };
      }),

    // Reorder strategies (drag-and-drop)
    reorder: protectedProcedure
      .input(z.object({ 
        orderedIds: z.array(z.number()) 
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        // Update sortOrder for each strategy
        for (let i = 0; i < input.orderedIds.length; i++) {
          await db.update(strategies)
            .set({ sortOrder: i })
            .where(eq(strategies.id, input.orderedIds[i]));
        }

        return { success: true };
      }),

    // Update strategy tags
    updateTags: protectedProcedure
      .input(z.object({ 
        id: z.number(),
        tags: z.array(z.string())
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        // Verify ownership
        const [strategy] = await db.select()
          .from(strategies)
          .where(eq(strategies.id, input.id))
          .limit(1);

        if (!strategy || strategy.userId !== ctx.user.id) {
          throw new Error('Strategy not found');
        }

        await db.update(strategies)
          .set({ 
            tags: input.tags,
            updatedAt: new Date() 
          })
          .where(eq(strategies.id, input.id));

        return { success: true, tags: input.tags };
      }),

    // List public strategies (discover page)
    listPublic: publicProcedure
      .input(z.object({ 
        limit: z.number().optional().default(20),
        offset: z.number().optional().default(0),
      }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];

        const publicStrategies = await db.select({
          id: strategies.id,
          name: strategies.name,
          description: strategies.description,
          shareId: strategies.shareId,
          viewCount: strategies.viewCount,
          cloneCount: strategies.cloneCount,
          createdAt: strategies.createdAt,
          userId: strategies.userId,
          scriptType: strategies.scriptType,
        })
          .from(strategies)
          .where(eq(strategies.isPublic, 1))
          .orderBy(desc(strategies.viewCount))
          .limit(input.limit)
          .offset(input.offset);

        // Get author names
        const userIds = Array.from(new Set(publicStrategies.map(s => s.userId)));
        const userList = userIds.length > 0 
          ? await db.select({ id: users.id, name: users.name })
              .from(users)
              .where(eq(users.id, userIds[0])) // Simplified for now
          : [];
        
        const userMap = new Map(userList.map(u => [u.id, u.name]));

        return publicStrategies.map(s => ({
          ...s,
          authorName: userMap.get(s.userId) || 'Anonymous',
        }));
      }),
  }),

  // TradeHook deployment
  deploy: router({
    create: protectedProcedure
      .input(z.object({
        strategyId: z.number(),
        name: z.string(),
        tradehookUrl: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        const webhookToken = nanoid(32);
        const webhookUrl = `https://tradehook.org/webhook/${webhookToken}`;

        const [deployment] = await db.insert(deployments)
          .values({
            strategyId: input.strategyId,
            userId: ctx.user.id,
            webhookUrl,
            webhookToken,
            alertMessage: JSON.stringify({ name: input.name, tradehookUrl: input.tradehookUrl }),
            isActive: 1,
          })
          .$returningId();

        return {
          id: deployment.id,
          webhookUrl,
          webhookToken,
        };
      }),

    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];

      return db.select()
        .from(deployments)
        .where(eq(deployments.userId, ctx.user.id))
        .orderBy(desc(deployments.createdAt));
    }),

    deactivate: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        await db.update(deployments)
          .set({ isActive: 0 })
          .where(eq(deployments.id, input.id));

        return { success: true };
      }),

    generateAlertMessage: publicProcedure
      .input(z.object({
        webhookToken: z.string(),
        action: z.enum(['buy', 'sell', 'close']),
        symbol: z.string(),
        quantity: z.number().optional(),
      }))
      .mutation(({ input }) => {
        // Generate TradingView alert message format
        const message = JSON.stringify({
          token: input.webhookToken,
          action: input.action,
          symbol: input.symbol,
          quantity: input.quantity || '{{strategy.order.contracts}}',
          price: '{{close}}',
          timestamp: '{{timenow}}',
        });

        return { message };
      }),
  }),

  // Scheduled backtests
  scheduledBacktest: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];

      return db.select()
        .from(scheduledBacktests)
        .where(eq(scheduledBacktests.userId, ctx.user.id))
        .orderBy(desc(scheduledBacktests.createdAt));
    }),

    create: protectedProcedure
      .input(z.object({
        strategyId: z.number(),
        name: z.string(),
        symbol: z.string(),
        initialCapital: z.number(),
        positionSize: z.number(),
        commission: z.number().optional().default(0),
        slippage: z.number().optional().default(0),
        scheduleType: z.enum(['daily', 'weekly', 'monthly']),
        scheduleTime: z.string(),
        scheduleDayOfWeek: z.number().optional(),
        scheduleDayOfMonth: z.number().optional(),
        lookbackDays: z.number().optional().default(30),
        notifyOnComplete: z.boolean().optional().default(false),
        notifyEmail: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        // Calculate next run time
        const now = new Date();
        const [hours, minutes] = input.scheduleTime.split(':').map(Number);
        let nextRun = new Date(now);
        nextRun.setHours(hours, minutes, 0, 0);

        if (nextRun <= now) {
          // Schedule for next occurrence
          if (input.scheduleType === 'daily') {
            nextRun.setDate(nextRun.getDate() + 1);
          } else if (input.scheduleType === 'weekly') {
            const daysUntil = ((input.scheduleDayOfWeek || 0) - now.getDay() + 7) % 7 || 7;
            nextRun.setDate(nextRun.getDate() + daysUntil);
          } else if (input.scheduleType === 'monthly') {
            nextRun.setMonth(nextRun.getMonth() + 1);
            nextRun.setDate(input.scheduleDayOfMonth || 1);
          }
        }

        const [scheduled] = await db.insert(scheduledBacktests)
          .values({
            userId: ctx.user.id,
            strategyId: input.strategyId,
            name: input.name,
            symbol: input.symbol,
            initialCapital: String(input.initialCapital),
            positionSize: String(input.positionSize),
            commission: String(input.commission),
            slippage: String(input.slippage),
            scheduleType: input.scheduleType,
            scheduleTime: input.scheduleTime,
            scheduleDayOfWeek: input.scheduleDayOfWeek,
            scheduleDayOfMonth: input.scheduleDayOfMonth,
            lookbackDays: input.lookbackDays,
            nextRunAt: nextRun,
            notifyOnComplete: input.notifyOnComplete ? 1 : 0,
            notifyEmail: input.notifyEmail,
          })
          .$returningId();

        return { id: scheduled.id };
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().optional(),
        symbol: z.string().optional(),
        initialCapital: z.number().optional(),
        positionSize: z.number().optional(),
        scheduleType: z.enum(['daily', 'weekly', 'monthly']).optional(),
        scheduleTime: z.string().optional(),
        scheduleDayOfWeek: z.number().optional(),
        scheduleDayOfMonth: z.number().optional(),
        lookbackDays: z.number().optional(),
        isEnabled: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        const updateData: Record<string, unknown> = {};
        if (input.name !== undefined) updateData.name = input.name;
        if (input.symbol !== undefined) updateData.symbol = input.symbol;
        if (input.initialCapital !== undefined) updateData.initialCapital = String(input.initialCapital);
        if (input.positionSize !== undefined) updateData.positionSize = String(input.positionSize);
        if (input.scheduleType !== undefined) updateData.scheduleType = input.scheduleType;
        if (input.scheduleTime !== undefined) updateData.scheduleTime = input.scheduleTime;
        if (input.scheduleDayOfWeek !== undefined) updateData.scheduleDayOfWeek = input.scheduleDayOfWeek;
        if (input.scheduleDayOfMonth !== undefined) updateData.scheduleDayOfMonth = input.scheduleDayOfMonth;
        if (input.lookbackDays !== undefined) updateData.lookbackDays = input.lookbackDays;
        if (input.isEnabled !== undefined) updateData.isEnabled = input.isEnabled ? 1 : 0;

        await db.update(scheduledBacktests)
          .set(updateData)
          .where(eq(scheduledBacktests.id, input.id));

        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        await db.delete(scheduledBacktests)
          .where(eq(scheduledBacktests.id, input.id));

        return { success: true };
      }),

    toggle: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database not available');

        const [schedule] = await db.select()
          .from(scheduledBacktests)
          .where(eq(scheduledBacktests.id, input.id))
          .limit(1);

        if (!schedule || schedule.userId !== ctx.user.id) {
          throw new Error('Schedule not found');
        }

        await db.update(scheduledBacktests)
          .set({ isEnabled: schedule.isEnabled === 1 ? 0 : 1 })
          .where(eq(scheduledBacktests.id, input.id));

        return { success: true, isEnabled: schedule.isEnabled !== 1 };
      }),
  }),

  // Sample strategies
  samples: router({
    list: publicProcedure.query(() => SAMPLE_STRATEGIES),
    
    get: publicProcedure
      .input(z.object({ id: z.string() }))
      .query(({ input }) => {
        return SAMPLE_STRATEGIES.find(s => s.id === input.id) || null;
      }),
  }),
});

// Sample strategies
const SAMPLE_STRATEGIES = [
  {
    id: 'sma-crossover',
    name: 'SMA Crossover',
    description: 'Simple Moving Average crossover strategy. Goes long when fast SMA crosses above slow SMA, exits when it crosses below.',
    code: `//@version=5
strategy("SMA Crossover", overlay=true, default_qty_type=strategy.percent_of_equity, default_qty_value=100)

// Inputs
fastLength = input.int(10, "Fast SMA Length", minval=1)
slowLength = input.int(20, "Slow SMA Length", minval=1)

// Calculate SMAs
fastSMA = ta.sma(close, fastLength)
slowSMA = ta.sma(close, slowLength)

// Plot SMAs
plot(fastSMA, "Fast SMA", color=color.blue)
plot(slowSMA, "Slow SMA", color=color.red)

// Entry conditions
longCondition = ta.crossover(fastSMA, slowSMA)
shortCondition = ta.crossunder(fastSMA, slowSMA)

// Execute trades
if (longCondition)
    strategy.entry("Long", strategy.long)

if (shortCondition)
    strategy.close("Long")
`,
  },
  {
    id: 'rsi-overbought-oversold',
    name: 'RSI Overbought/Oversold',
    description: 'RSI mean reversion strategy. Goes long when RSI is oversold (<30), exits when overbought (>70).',
    code: `//@version=5
strategy("RSI Strategy", overlay=false, default_qty_type=strategy.percent_of_equity, default_qty_value=100)

// Inputs
rsiLength = input.int(14, "RSI Length", minval=1)
overbought = input.int(70, "Overbought Level")
oversold = input.int(30, "Oversold Level")

// Calculate RSI
rsiValue = ta.rsi(close, rsiLength)

// Plot RSI
plot(rsiValue, "RSI", color=color.purple)
hline(overbought, "Overbought", color=color.red)
hline(oversold, "Oversold", color=color.green)

// Entry conditions
longCondition = rsiValue < oversold
exitCondition = rsiValue > overbought

// Execute trades
if (longCondition)
    strategy.entry("Long", strategy.long)

if (exitCondition)
    strategy.close("Long")
`,
  },
  {
    id: 'macd-signal-cross',
    name: 'MACD Signal Cross',
    description: 'MACD crossover strategy. Goes long when MACD crosses above signal line, exits when it crosses below.',
    code: `//@version=5
strategy("MACD Strategy", overlay=false, default_qty_type=strategy.percent_of_equity, default_qty_value=100)

// Inputs
fastLength = input.int(12, "Fast Length")
slowLength = input.int(26, "Slow Length")
signalLength = input.int(9, "Signal Length")

// Calculate MACD
[macdLine, signalLine, histLine] = ta.macd(close, fastLength, slowLength, signalLength)

// Plot MACD
plot(macdLine, "MACD", color=color.blue)
plot(signalLine, "Signal", color=color.orange)
plot(histLine, "Histogram", style=plot.style_histogram, color=histLine >= 0 ? color.green : color.red)

// Entry conditions
longCondition = ta.crossover(macdLine, signalLine)
shortCondition = ta.crossunder(macdLine, signalLine)

// Execute trades
if (longCondition)
    strategy.entry("Long", strategy.long)

if (shortCondition)
    strategy.close("Long")
`,
  },
  {
    id: 'bollinger-breakout',
    name: 'Bollinger Band Breakout',
    description: 'Bollinger Band breakout strategy. Goes long when price closes above upper band, exits when it closes below middle band.',
    code: `//@version=5
strategy("Bollinger Breakout", overlay=true, default_qty_type=strategy.percent_of_equity, default_qty_value=100)

// Inputs
length = input.int(20, "BB Length", minval=1)
mult = input.float(2.0, "BB Multiplier", minval=0.1)

// Calculate Bollinger Bands
[middle, upper, lower] = ta.bb(close, length, mult)

// Plot Bollinger Bands
plot(middle, "Middle", color=color.yellow)
plot(upper, "Upper", color=color.blue)
plot(lower, "Lower", color=color.blue)

// Entry conditions
longCondition = close > upper
exitCondition = close < middle

// Execute trades
if (longCondition)
    strategy.entry("Long", strategy.long)

if (exitCondition)
    strategy.close("Long")
`,
  },
];

export type AppRouter = typeof appRouter;
