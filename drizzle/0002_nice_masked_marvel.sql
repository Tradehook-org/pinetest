ALTER TABLE `backtests` ADD `equityCurve` json;--> statement-breakpoint
ALTER TABLE `backtests` ADD `tradesCount` int DEFAULT 0;--> statement-breakpoint
ALTER TABLE `backtests` ADD `winningTrades` int DEFAULT 0;--> statement-breakpoint
ALTER TABLE `backtests` ADD `losingTrades` int DEFAULT 0;