CREATE TABLE IF NOT EXISTS `ds_pivot_panel_preset` (
    `id` varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `title` varchar(255) NOT NULL,
    `dataset` varchar(128) NOT NULL,
    `configuration` JSON NOT NULL,
    PRIMARY KEY (`id`),
    CHECK (JSON_TYPE(`configuration`) = 'OBJECT')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `ds`
    (`table_name`, `title`, `class_name`, `existsreal`, `allowform`, `showactionbtn`, `displayfield`, `searchfield`, `sortfield`)
VALUES
    ('ds_pivot_panel_preset', 'Pivot-Vorlagen', 'Pivot', 1, 1, 1, 'title', 'title', 'title');

INSERT IGNORE INTO `ds_column`
    (`table_name`, `column_name`, `data_type`, `column_type`, `character_maximum_length`, `column_key`, `is_primary`,
     `is_nullable`, `is_generated`, `existsreal`, `writeable`, `fieldtype`)
VALUES
    ('ds_pivot_panel_preset', 'id', 'varchar', 'varchar(64)', 64, 'PRI', 1, 'NO', 'NEVER', 1, 1, 'string'),
    ('ds_pivot_panel_preset', 'title', 'varchar', 'varchar(255)', 255, '', 0, 'NO', 'NEVER', 1, 1, 'string'),
    ('ds_pivot_panel_preset', 'dataset', 'varchar', 'varchar(128)', 128, '', 0, 'NO', 'NEVER', 1, 1, 'string'),
    ('ds_pivot_panel_preset', 'configuration', 'longtext', 'longtext', 0, '', 0, 'NO', 'NEVER', 1, 1, 'string');

INSERT IGNORE INTO `ds_column_list_label`
    (`table_name`, `column_name`, `language`, `label`, `active`, `hidden`, `position`, `xtype`)
VALUES
    ('ds_pivot_panel_preset', 'id', 'DE', 'Vorlagen-ID', 1, 0, 0, 'gridcolumn'),
    ('ds_pivot_panel_preset', 'title', 'DE', 'Titel', 1, 0, 1, 'gridcolumn'),
    ('ds_pivot_panel_preset', 'dataset', 'DE', 'Datenstamm', 1, 0, 2, 'gridcolumn');

INSERT IGNORE INTO `ds_column_form_label`
    (`table_name`, `column_name`, `language`, `label`, `active`, `allowempty`, `hidden`, `position`, `field_path`, `xtype`)
VALUES
    ('ds_pivot_panel_preset', 'id', 'DE', 'Vorlagen-ID', 1, 0, 0, 0, 'Allgemein', 'textfield'),
    ('ds_pivot_panel_preset', 'title', 'DE', 'Titel', 1, 0, 0, 1, 'Allgemein', 'textfield'),
    ('ds_pivot_panel_preset', 'dataset', 'DE', 'Datenstamm', 1, 0, 0, 2, 'Allgemein', 'textfield'),
    ('ds_pivot_panel_preset', 'configuration', 'DE', 'Pivot-Konfiguration (JSON)', 1, 0, 0, 3, 'Allgemein', 'textarea');

INSERT IGNORE INTO `ds_access`
    (`table_name`, `role`, `read`, `append`, `write`, `delete`)
VALUES
    ('ds_pivot_panel_preset', 'administration', 1, 1, 1, 1);
