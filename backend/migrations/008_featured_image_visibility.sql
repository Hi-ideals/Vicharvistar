-- Featured image visibility per blog: on home page / lists, and on the blog's own page (both on by default)
ALTER TABLE news ADD COLUMN show_image_home TINYINT(1) NOT NULL DEFAULT 1 AFTER featured_image, ADD COLUMN show_image_single TINYINT(1) NOT NULL DEFAULT 1 AFTER show_image_home;
