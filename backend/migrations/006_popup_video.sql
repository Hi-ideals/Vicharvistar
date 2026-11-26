ALTER TABLE popups ADD COLUMN media_type ENUM('image','youtube','video') NOT NULL DEFAULT 'image' AFTER title;
ALTER TABLE popups ADD COLUMN youtube_url VARCHAR(300) NULL AFTER image;
ALTER TABLE popups ADD COLUMN video_url VARCHAR(500) NULL AFTER youtube_url;
