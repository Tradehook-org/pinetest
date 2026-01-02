import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, decimal, json, bigint, double } from "drizzle-orm/mysql-core";

// Core user table backing auth flow
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).unique(), // Optional for OAuth
  name: text("name"),
  email: varchar("email", { length: 320 }).notNull().unique(),
  password: varchar("password", { length: 255 }), // Hashed password for email/password auth
  loginMethod: varchar("loginMethod", { length: 64 }).default("email").notNull(),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  emailVerified: int("emailVerified").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// Script type enum for Pine Script and NinjaScript support
export const scriptTypeEnum = mysqlEnum("scriptType", ["pine", "ninjascript"]);

// Strategies table - stores Pine Script and NinjaScript strategy code
export const strategies = mysqlTable("strategies", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  code: text("code").notNull(),
  scriptType: mysqlEnum("scriptType", ["pine", "ninjascript"]).default("pine").notNull(),
  isPublic: int("isPublic").default(0).notNull(),
  shareId: varchar("shareId", { length: 32 }).unique(),  // Unique share ID for public links
  viewCount: int("viewCount").default(0).notNull(),       // Track how many times strategy was viewed
  cloneCount: int("cloneCount").default(0).notNull(),     // Track how many times strategy was cloned
  sortOrder: int("sortOrder").default(0).notNull(),       // For drag-and-drop reordering
  tags: json("tags").$type<string[]>(),                   // Tags for categorization
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Strategy = typeof strategies.$inferSelect;
export type InsertStrategy = typeof strategies.$inferInsert;

// Backtests table - stores backtest configurations and results
export const backtests = mysqlTable("backtests", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  strategyId: int("strategyId"),
  strategyCode: text("strategyCode").notNull(),
  scriptType: mysqlEnum("scriptType", ["pine", "ninjascript"]).default("pine").notNull(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  startDate: timestamp("startDate").notNull(),
  endDate: timestamp("endDate").notNull(),
  initialCapital: decimal("initialCapital", { precision: 15, scale: 2 }).notNull(),
  positionSize: decimal("positionSize", { precision: 10, scale: 4 }).notNull(),
  commission: decimal("commission", { precision: 10, scale: 4 }).default("0").notNull(),
  slippage: decimal("slippage", { precision: 10, scale: 4 }).default("0").notNull(),
  // Performance metrics stored as JSON
  metrics: json("metrics"),
  // Equity curve data for charting
  equityCurve: json("equityCurve"),
  // Trade summary for quick display
  tradesCount: int("tradesCount").default(0),
  winningTrades: int("winningTrades").default(0),
  losingTrades: int("losingTrades").default(0),
  status: mysqlEnum("status", ["pending", "running", "completed", "failed"]).default("pending").notNull(),
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
});

export type Backtest = typeof backtests.$inferSelect;
export type InsertBacktest = typeof backtests.$inferInsert;

// Trades table - stores individual trades from backtests
export const trades = mysqlTable("trades", {
  id: int("id").autoincrement().primaryKey(),
  backtestId: int("backtestId").notNull(),
  entryTime: timestamp("entryTime").notNull(),
  exitTime: timestamp("exitTime"),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  side: mysqlEnum("side", ["long", "short"]).notNull(),
  entryPrice: decimal("entryPrice", { precision: 15, scale: 6 }).notNull(),
  exitPrice: decimal("exitPrice", { precision: 15, scale: 6 }),
  quantity: decimal("quantity", { precision: 15, scale: 6 }).notNull(),
  pnl: decimal("pnl", { precision: 15, scale: 2 }),
  pnlPercent: decimal("pnlPercent", { precision: 10, scale: 4 }),
  commission: decimal("commission", { precision: 10, scale: 4 }).default("0"),
  slippage: decimal("slippage", { precision: 10, scale: 4 }).default("0"),
  orderType: mysqlEnum("orderType", ["market", "limit", "stop"]).default("market").notNull(),
  status: mysqlEnum("status", ["open", "closed"]).default("open").notNull(),
});

export type Trade = typeof trades.$inferSelect;
export type InsertTrade = typeof trades.$inferInsert;

// Historical data cache table
export const historicalData = mysqlTable("historical_data", {
  id: int("id").autoincrement().primaryKey(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  timestamp: bigint("timestamp", { mode: "number" }).notNull(),
  open: double("open").notNull(),
  high: double("high").notNull(),
  low: double("low").notNull(),
  close: double("close").notNull(),
  volume: bigint("volume", { mode: "number" }).notNull(),
  timeframe: varchar("timeframe", { length: 10 }).default("1D").notNull(),
});

export type HistoricalData = typeof historicalData.$inferSelect;
export type InsertHistoricalData = typeof historicalData.$inferInsert;

// TradeHook deployments table
export const deployments = mysqlTable("deployments", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  strategyId: int("strategyId"),
  backtestId: int("backtestId"),
  webhookUrl: varchar("webhookUrl", { length: 512 }).notNull(),
  webhookToken: varchar("webhookToken", { length: 128 }).notNull().unique(),
  alertMessage: text("alertMessage").notNull(),
  isActive: int("isActive").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Deployment = typeof deployments.$inferSelect;
export type InsertDeployment = typeof deployments.$inferInsert;

// Scheduled backtests table
export const scheduledBacktests = mysqlTable("scheduled_backtests", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  strategyId: int("strategyId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  initialCapital: decimal("initialCapital", { precision: 15, scale: 2 }).notNull(),
  positionSize: decimal("positionSize", { precision: 10, scale: 4 }).notNull(),
  commission: decimal("commission", { precision: 10, scale: 4 }).default("0").notNull(),
  slippage: decimal("slippage", { precision: 10, scale: 4 }).default("0").notNull(),
  // Schedule configuration
  scheduleType: mysqlEnum("scheduleType", ["daily", "weekly", "monthly"]).default("daily").notNull(),
  scheduleTime: varchar("scheduleTime", { length: 10 }).default("09:00").notNull(), // HH:MM format
  scheduleDayOfWeek: int("scheduleDayOfWeek"), // 0-6 for weekly (0 = Sunday)
  scheduleDayOfMonth: int("scheduleDayOfMonth"), // 1-31 for monthly
  lookbackDays: int("lookbackDays").default(30).notNull(), // How many days of data to backtest
  isEnabled: int("isEnabled").default(1).notNull(),
  lastRunAt: timestamp("lastRunAt"),
  nextRunAt: timestamp("nextRunAt"),
  lastBacktestId: int("lastBacktestId"), // Reference to the last backtest run
  // Notification settings
  notifyOnComplete: int("notifyOnComplete").default(0).notNull(), // 0 = disabled, 1 = enabled
  notifyEmail: varchar("notifyEmail", { length: 320 }), // Email to send notifications to
  lastNotificationSentAt: timestamp("lastNotificationSentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ScheduledBacktest = typeof scheduledBacktests.$inferSelect;
export type InsertScheduledBacktest = typeof scheduledBacktests.$inferInsert;
