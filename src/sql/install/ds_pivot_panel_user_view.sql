CREATE TABLE IF NOT EXISTS `ds_pivot_panel_user_view` (
    `preset_id` varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `username` varbinary(1020) NOT NULL,
    `configuration` JSON NOT NULL,
    PRIMARY KEY (`preset_id`, `username`),
    CONSTRAINT `fk_ds_pivot_panel_user_view_preset`
        FOREIGN KEY (`preset_id`) REFERENCES `ds_pivot_panel_preset` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CHECK (JSON_TYPE(`configuration`) = 'OBJECT')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
