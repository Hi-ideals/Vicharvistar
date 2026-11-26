ALTER TABLE navigation_items ADD COLUMN parent_id INT UNSIGNED NULL AFTER id;
ALTER TABLE navigation_items ADD INDEX idx_nav_parent (parent_id);
ALTER TABLE navigation_items ADD CONSTRAINT fk_nav_parent FOREIGN KEY (parent_id) REFERENCES navigation_items(id) ON DELETE CASCADE;
