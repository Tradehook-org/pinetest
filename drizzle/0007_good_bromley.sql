ALTER TABLE `scheduled_backtests` ADD `notifyOnComplete` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `scheduled_backtests` ADD `notifyEmail` varchar(320);--> statement-breakpoint
ALTER TABLE `scheduled_backtests` ADD `lastNotificationSentAt` timestamp;