delimiter ;

INSERT INTO extjs_base_types (id, classname, baseclass, name, vendor)
SELECT class_name, class_name, 'Tualo.DSPivotPanel.List', CONCAT('Pivot: ', id), 'Tualo'
FROM (
    SELECT id, CONVERT(CONCAT('Tualo.DSPivotPanel.preset.P', SHA2(id, 256))  )
         AS class_name
    FROM ds_pivot_panel_preset
    UNION
    SELECT id, CONVERT(CONCAT('Tualo.DSPivotPanel.preset.P', toCamelCase(id))  )
         AS class_name
    FROM ds_pivot_panel_preset
) AS presets
ON DUPLICATE KEY UPDATE classname = VALUES(classname), baseclass = VALUES(baseclass),
    name = VALUES(name), vendor = VALUES(vendor);

delimiter //

CREATE OR REPLACE TRIGGER ds_pivot_panel_preset_list_ai
AFTER INSERT ON ds_pivot_panel_preset FOR EACH ROW
BEGIN
    DECLARE class_name varchar(100) DEFAULT CONCAT('Tualo.DSPivotPanel.preset.P', SHA2(NEW.id, 256));
    DECLARE class_name_camel varchar(100) DEFAULT CONCAT('Tualo.DSPivotPanel.preset.P', toCamelCase(NEW.id));
    INSERT INTO extjs_base_types (id, classname, baseclass, name, vendor)
    VALUES (class_name, class_name, 'Tualo.DSPivotPanel.List', CONCAT('Pivot: ', NEW.id), 'Tualo');
    INSERT INTO extjs_base_types (id, classname, baseclass, name, vendor)
    VALUES (class_name_camel, class_name_camel, 'Tualo.DSPivotPanel.List', CONCAT('Pivot: ', NEW.id), 'Tualo');
END //

CREATE OR REPLACE TRIGGER ds_pivot_panel_preset_list_au
AFTER UPDATE ON ds_pivot_panel_preset FOR EACH ROW
BEGIN
    DECLARE old_class varchar(100) DEFAULT CONCAT('Tualo.DSPivotPanel.preset.P', SHA2(OLD.id, 256));
    DECLARE new_class varchar(100) DEFAULT CONCAT('Tualo.DSPivotPanel.preset.P', SHA2(NEW.id, 256));
    DECLARE old_class_camel varchar(100) DEFAULT CONCAT('Tualo.DSPivotPanel.preset.P', toCamelCase(OLD.id));
    DECLARE new_class_camel varchar(100) DEFAULT CONCAT('Tualo.DSPivotPanel.preset.P', toCamelCase(NEW.id));
    IF OLD.id <> NEW.id THEN
        IF EXISTS (SELECT 1 FROM ds WHERE listviewbaseclass = old_class) THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Die Pivot-Vorlage ist als Listen-Basis-Klasse eingetragen.';
        END IF;
        UPDATE extjs_base_types SET id = new_class, classname = new_class, name = CONCAT('Pivot: ', NEW.id)
        WHERE id = old_class;
        UPDATE extjs_base_types SET id = new_class_camel, classname = new_class_camel, name = CONCAT('Pivot: ', NEW.id)
        WHERE id = old_class_camel;
    END IF;
END //

CREATE OR REPLACE TRIGGER ds_pivot_panel_preset_list_ad
AFTER DELETE ON ds_pivot_panel_preset FOR EACH ROW
BEGIN
    DECLARE class_name varchar(100) DEFAULT CONCAT('Tualo.DSPivotPanel.preset.P', SHA2(OLD.id, 256));
    DECLARE class_name_camel varchar(100) DEFAULT CONCAT('Tualo.DSPivotPanel.preset.P', toCamelCase(OLD.id));
    IF EXISTS (SELECT 1 FROM ds WHERE listviewbaseclass = class_name) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Die Pivot-Vorlage ist als Listen-Basis-Klasse eingetragen.';
    END IF;
    DELETE FROM extjs_base_types WHERE id = class_name;
    DELETE FROM extjs_base_types WHERE id = class_name_camel;
END //

delimiter ;
