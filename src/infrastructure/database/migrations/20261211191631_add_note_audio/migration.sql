CREATE TABLE `note_audio` (
	`id` text PRIMARY KEY,
	`note_id` text NOT NULL,
	`file_name` text NOT NULL,
	`duration_ms` integer NOT NULL,
	`file_size` integer NOT NULL,
	`mime_type` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	CONSTRAINT `fk_note_audio_note_id_notes_id_fk` FOREIGN KEY (`note_id`) REFERENCES `notes`(`id`) ON DELETE CASCADE,
	CONSTRAINT "note_audio_duration_check" CHECK("duration_ms" >= 0),
	CONSTRAINT "note_audio_file_size_check" CHECK("file_size" >= 0),
	CONSTRAINT "note_audio_position_check" CHECK("position" >= 0)
);
--> statement-breakpoint
CREATE INDEX `note_audio_note_id_idx` ON `note_audio` (`note_id`);