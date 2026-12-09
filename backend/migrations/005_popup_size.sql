ALTER TABLE popups ADD COLUMN popup_width INT NOT NULL DEFAULT 520 AFTER delay_seconds;
ALTER TABLE popups ADD COLUMN image_height INT NOT NULL DEFAULT 0 AFTER popup_width;
ALTER TABLE popups ADD COLUMN image_fit ENUM('cover','contain') NOT NULL DEFAULT 'cover' AFTER image_height;
