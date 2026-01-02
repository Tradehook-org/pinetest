CREATE TABLE `backtests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`strategyId` int,
	`strategyCode` text NOT NULL,
	`symbol` varchar(20) NOT NULL,
	`startDate` timestamp NOT NULL,
	`endDate` timestamp NOT NULL,
	`initialCapital` decimal(15,2) NOT NULL,
	`positionSize` decimal(10,4) NOT NULL,
	`commission` decimal(10,4) NOT NULL DEFAULT '0',
	`slippage` decimal(10,4) NOT NULL DEFAULT '0',
	`metrics` json,
	`status` enum('pending','running','completed','failed') NOT NULL DEFAULT 'pending',
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `backtests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deployments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`strategyId` int,
	`backtestId` int,
	`webhookUrl` varchar(512) NOT NULL,
	`webhookToken` varchar(128) NOT NULL,
	`alertMessage` text NOT NULL,
	`isActive` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deployments_id` PRIMARY KEY(`id`),
	CONSTRAINT `deployments_webhookToken_unique` UNIQUE(`webhookToken`)
);
--> statement-breakpoint
CREATE TABLE `historical_data` (
	`id` int AUTO_INCREMENT NOT NULL,
	`symbol` varchar(20) NOT NULL,
	`timestamp` bigint NOT NULL,
	`open` double NOT NULL,
	`high` double NOT NULL,
	`low` double NOT NULL,
	`close` double NOT NULL,
	`volume` bigint NOT NULL,
	`timeframe` varchar(10) NOT NULL DEFAULT '1D',
	CONSTRAINT `historical_data_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `strategies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`code` text NOT NULL,
	`isPublic` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `strategies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `trades` (
	`id` int AUTO_INCREMENT NOT NULL,
	`backtestId` int NOT NULL,
	`entryTime` timestamp NOT NULL,
	`exitTime` timestamp,
	`symbol` varchar(20) NOT NULL,
	`side` enum('long','short') NOT NULL,
	`entryPrice` decimal(15,6) NOT NULL,
	`exitPrice` decimal(15,6),
	`quantity` decimal(15,6) NOT NULL,
	`pnl` decimal(15,2),
	`pnlPercent` decimal(10,4),
	`commission` decimal(10,4) DEFAULT '0',
	`slippage` decimal(10,4) DEFAULT '0',
	`orderType` enum('market','limit','stop') NOT NULL DEFAULT 'market',
	`status` enum('open','closed') NOT NULL DEFAULT 'open',
	CONSTRAINT `trades_id` PRIMARY KEY(`id`)
);
