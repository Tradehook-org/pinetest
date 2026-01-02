ALTER TABLE `strategies` ADD `shareId` varchar(32);--> statement-breakpoint
ALTER TABLE `strategies` ADD `viewCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `strategies` ADD `cloneCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `strategies` ADD CONSTRAINT `strategies_shareId_unique` UNIQUE(`shareId`);