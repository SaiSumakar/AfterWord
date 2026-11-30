CREATE TABLE `books` (
	`id` text PRIMARY KEY,
	`title` text NOT NULL,
	`authors` text DEFAULT '[]' NOT NULL,
	`isbn` text,
	`language` text,
	`total_pages` integer,
	`current_page` integer DEFAULT 0 NOT NULL,
	`cover_image_uri` text,
	`status` text DEFAULT 'WANT_TO_READ' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	CONSTRAINT "books_isbn_length_check" CHECK("isbn" IS NULL OR (
        length("isbn") IN (10, 13)
        AND "isbn" NOT GLOB '*[^0-9]*'
      )),
	CONSTRAINT "books_status_check" CHECK("status" IN ('WANT_TO_READ', 'CURRENTLY_READING', 'FINISHED')),
	CONSTRAINT "books_total_pages_check" CHECK("total_pages" IS NULL OR "total_pages" >= 0),
	CONSTRAINT "books_current_page_check" CHECK("current_page" >= 0),
	CONSTRAINT "books_page_progress_check" CHECK("total_pages" IS NULL OR "current_page" <= "total_pages")
);
--> statement-breakpoint
CREATE TABLE `note_images` (
	`id` text PRIMARY KEY,
	`note_id` text NOT NULL,
	`file_name` text NOT NULL,
	`width` integer,
	`height` integer,
	`file_size` integer NOT NULL,
	`mime_type` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	CONSTRAINT `fk_note_images_note_id_notes_id_fk` FOREIGN KEY (`note_id`) REFERENCES `notes`(`id`) ON DELETE CASCADE,
	CONSTRAINT "note_images_width_check" CHECK("width" IS NULL OR "width" > 0),
	CONSTRAINT "note_images_height_check" CHECK("height" IS NULL OR "height" > 0),
	CONSTRAINT "note_images_file_size_check" CHECK("file_size" >= 0),
	CONSTRAINT "note_images_position_check" CHECK("position" >= 0)
);
--> statement-breakpoint
CREATE TABLE `note_tags` (
	`note_id` text NOT NULL,
	`tag_id` text NOT NULL,
	CONSTRAINT `note_tags_pk` PRIMARY KEY(`note_id`, `tag_id`),
	CONSTRAINT `fk_note_tags_note_id_notes_id_fk` FOREIGN KEY (`note_id`) REFERENCES `notes`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_note_tags_tag_id_tags_id_fk` FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text PRIMARY KEY,
	`book_id` text NOT NULL,
	`title` text,
	`content` text,
	`page_number` integer,
	`reference_text` text,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	CONSTRAINT `fk_notes_book_id_books_id_fk` FOREIGN KEY (`book_id`) REFERENCES `books`(`id`) ON DELETE CASCADE,
	CONSTRAINT "notes_page_number_check" CHECK("page_number" IS NULL OR "page_number" > 0),
	CONSTRAINT "notes_position_check" CHECK("position" >= 0)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY,
	`value` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tags` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`color` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	CONSTRAINT "tags_color_check" CHECK("color" IS NULL OR "color" GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]' OR "color" GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'),
	CONSTRAINT "tags_name_check" CHECK(length(trim("name")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `books_isbn_unique` ON `books` (`isbn`) WHERE "books"."isbn" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `note_images_note_id_idx` ON `note_images` (`note_id`);--> statement-breakpoint
CREATE INDEX `note_tags_tag_id_idx` ON `note_tags` (`tag_id`);--> statement-breakpoint
CREATE INDEX `notes_book_id_idx` ON `notes` (`book_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `tags_name_unique` ON `tags` (`name`);