-- Video visibility per blog: on home page / lists, and on the blog's own page (existing blogs: both on)
ALTER TABLE news ADD COLUMN show_video_home TINYINT(1) NOT NULL DEFAULT 1 AFTER video_url, ADD COLUMN show_video_single TINYINT(1) NOT NULL DEFAULT 1 AFTER show_video_home;
