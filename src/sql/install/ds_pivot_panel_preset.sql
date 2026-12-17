delimiter ;
CREATE TABLE IF NOT EXISTS `ds_pivot_panel_preset` (
    `id` varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `title` varchar(255) NOT NULL,
    `dataset` varchar(128) NOT NULL,
    `configuration` JSON NOT NULL,
    PRIMARY KEY (`id`),
    CHECK (`id` REGEXP '^[A-Za-z0-9_-]{1,64}$'),
    CHECK (JSON_TYPE(`configuration`) = 'OBJECT')
);

/*
{
    "items": [
        {
            "fieldLabel": "Zeitraum",
            "xtype": "tualo_daterange",
            "dataIndex": "datum",
            "value": ["2000-01-01", "2099-12-31"]
        },
        {
            "fieldLabel": "Etat",
            "xtype": "combobox_etat_name",
            "dataIndex": "etat",
            "value": "Etat 2026"
        }
    ]
}
*/

alter table ds_pivot_panel_preset add column if not exists prefilter_configuration JSON NOT NULL DEFAULT '{}';
call fill_ds('ds_pivot_panel_preset');
call fill_ds_column('ds_pivot_panel_preset');

SET FOREIGN_KEY_CHECKS=0;
INSERT INTO `ds` (`allowform`,`alternativeformxtype`,`autosave`,`base_store_class`,`cachable`,`character_set_name`,`class_name`,`combined`,`default_pagesize`,`displayfield`,`existsreal`,`form_on_double_click`,`form_on_double_click_firsttab`,`form_to_panel`,`globalsearch`,`icon`,`listselectionmodel`,`listviewbaseclass`,`listxtypeprefix`,`list_on_append`,`modelbaseclass`,`phpexporter`,`phpexporterfilename`,`searchany`,`searchfield`,`showactionbtn`,`sortdirection`,`sortfield`,`syncable`,`table_name`,`title`,`use_history`,`use_insert_for_update`) VALUES ('1','','0','Tualo.DataSets.data.Store','0','','Datenstamm','0','100','title','1','1','1','0','0','fa-solid fa-tags','cellmodel','Tualo.DataSets.ListView','listview','0','Tualo.DataSets.model.Basic','XlsxWriter','','1','title','1','ASC','title','0','ds_pivot_panel_preset','Pivot-Vorlagen','0','0') ON DUPLICATE KEY UPDATE `allowform`=values(`allowform`),`alternativeformxtype`=values(`alternativeformxtype`),`autosave`=values(`autosave`),`base_store_class`=values(`base_store_class`),`cachable`=values(`cachable`),`character_set_name`=values(`character_set_name`),`class_name`=values(`class_name`),`combined`=values(`combined`),`default_pagesize`=values(`default_pagesize`),`displayfield`=values(`displayfield`),`existsreal`=values(`existsreal`),`form_on_double_click`=values(`form_on_double_click`),`form_on_double_click_firsttab`=values(`form_on_double_click_firsttab`),`form_to_panel`=values(`form_to_panel`),`globalsearch`=values(`globalsearch`),`icon`=values(`icon`),`listselectionmodel`=values(`listselectionmodel`),`listviewbaseclass`=values(`listviewbaseclass`),`listxtypeprefix`=values(`listxtypeprefix`),`list_on_append`=values(`list_on_append`),`modelbaseclass`=values(`modelbaseclass`),`phpexporter`=values(`phpexporter`),`phpexporterfilename`=values(`phpexporterfilename`),`searchany`=values(`searchany`),`searchfield`=values(`searchfield`),`showactionbtn`=values(`showactionbtn`),`sortdirection`=values(`sortdirection`),`sortfield`=values(`sortfield`),`syncable`=values(`syncable`),`table_name`=values(`table_name`),`title`=values(`title`),`use_history`=values(`use_history`),`use_insert_for_update`=values(`use_insert_for_update`); 
INSERT IGNORE INTO `ds_column` (`character_maximum_length`,`character_set_name`,`column_key`,`column_name`,`column_type`,`data_type`,`default_max_value`,`default_min_value`,`deferedload`,`existsreal`,`fieldtype`,`is_generated`,`is_nullable`,`is_primary`,`note`,`numeric_precision`,`numeric_scale`,`privileges`,`syncable`,`table_name`,`writeable`) VALUES ('0','','','configuration','longtext','longtext','10000000','0','0','1','string','NEVER','NO','0','','0','0','','0','ds_pivot_panel_preset','1') ; 
INSERT IGNORE INTO `ds_column` (`character_maximum_length`,`character_set_name`,`column_key`,`column_name`,`column_type`,`data_type`,`default_max_value`,`default_min_value`,`deferedload`,`existsreal`,`fieldtype`,`is_generated`,`is_nullable`,`is_primary`,`note`,`numeric_precision`,`numeric_scale`,`privileges`,`syncable`,`table_name`,`writeable`) VALUES ('128','','','dataset','varchar(128)','varchar','10000000','0','0','1','string','NEVER','NO','0','','0','0','','0','ds_pivot_panel_preset','1') ; 
INSERT IGNORE INTO `ds_column` (`character_maximum_length`,`character_set_name`,`column_key`,`column_name`,`column_type`,`data_type`,`default_max_value`,`default_min_value`,`deferedload`,`existsreal`,`fieldtype`,`is_generated`,`is_nullable`,`is_primary`,`note`,`numeric_precision`,`numeric_scale`,`privileges`,`syncable`,`table_name`,`writeable`) VALUES ('64','','PRI','id','varchar(64)','varchar','10000000','0','0','1','string','NEVER','NO','1','','0','0','','0','ds_pivot_panel_preset','1') ; 
INSERT IGNORE INTO `ds_column` (`character_maximum_length`,`character_set_name`,`column_key`,`column_name`,`column_type`,`data_type`,`default_max_value`,`default_min_value`,`deferedload`,`existsreal`,`fieldtype`,`is_generated`,`is_nullable`,`is_primary`,`note`,`numeric_precision`,`numeric_scale`,`privileges`,`syncable`,`table_name`,`writeable`) VALUES ('255','','','title','varchar(255)','varchar','10000000','0','0','1','string','NEVER','NO','0','','0','0','','0','ds_pivot_panel_preset','1') ; 
INSERT IGNORE INTO `ds_column_list_label` (`active`,`align`,`column_name`,`config`,`editor`,`filterstore`,`flex`,`formatter`,`grouped`,`hidden`,`label`,`language`,`listfiltertype`,`position`,`renderer`,`summaryrenderer`,`summarytype`,`table_name`,`xtype`) VALUES ('0','start','configuration','{}','','','1','','0','1','configuration','DE','','999','','','','ds_pivot_panel_preset','gridcolumn') ; 
INSERT IGNORE INTO `ds_column_list_label` (`active`,`align`,`column_name`,`config`,`editor`,`filterstore`,`flex`,`formatter`,`grouped`,`hidden`,`label`,`language`,`listfiltertype`,`position`,`renderer`,`summaryrenderer`,`summarytype`,`table_name`,`xtype`) VALUES ('1','left','dataset','{}','','','1','','0','0','Datenstamm','DE','','2','','','','ds_pivot_panel_preset','gridcolumn') ; 
INSERT IGNORE INTO `ds_column_list_label` (`active`,`align`,`column_name`,`config`,`editor`,`filterstore`,`flex`,`formatter`,`grouped`,`hidden`,`label`,`language`,`listfiltertype`,`position`,`renderer`,`summaryrenderer`,`summarytype`,`table_name`,`xtype`) VALUES ('1','left','id','{}','','','1','','0','0','Vorlagen-ID','DE','','0','','','','ds_pivot_panel_preset','gridcolumn') ; 
INSERT IGNORE INTO `ds_column_list_label` (`active`,`align`,`column_name`,`config`,`editor`,`filterstore`,`flex`,`formatter`,`grouped`,`hidden`,`label`,`language`,`listfiltertype`,`position`,`renderer`,`summaryrenderer`,`summarytype`,`table_name`,`xtype`) VALUES ('1','left','title','{}','','','1','','0','0','Titel','DE','','1','','','','ds_pivot_panel_preset','gridcolumn') ; 
INSERT IGNORE INTO `ds_column_form_label` (`active`,`allowempty`,`column_name`,`fieldgroup`,`field_path`,`flex`,`hidden`,`label`,`language`,`position`,`table_name`,`xtype`) VALUES ('1','0','configuration','','Allgemein/Pivot-Konfiguration','1','0','JSON','DE','3','ds_pivot_panel_preset','tualocodejson') ; 
INSERT IGNORE INTO `ds_column_form_label` (`active`,`allowempty`,`column_name`,`fieldgroup`,`field_path`,`flex`,`hidden`,`label`,`language`,`position`,`table_name`,`xtype`) VALUES ('1','0','prefilter_configuration','','Allgemein/Vorfilter-Konfiguration','1','0','JSON','DE','3','ds_pivot_panel_preset','tualocodejson') ;
INSERT IGNORE INTO `ds_column_form_label` (`active`,`allowempty`,`column_name`,`fieldgroup`,`field_path`,`flex`,`hidden`,`label`,`language`,`position`,`table_name`,`xtype`) VALUES ('1','0','dataset','','Allgemein/Angaben','1','0','Datenstamm','DE','2','ds_pivot_panel_preset','combobox_ds_table_name') ; 
INSERT IGNORE INTO `ds_column_form_label` (`active`,`allowempty`,`column_name`,`fieldgroup`,`field_path`,`flex`,`hidden`,`label`,`language`,`position`,`table_name`,`xtype`) VALUES ('1','0','id','','Allgemein/Angaben','1','0','Vorlagen-ID','DE','0','ds_pivot_panel_preset','textfield') ; 
INSERT IGNORE INTO `ds_column_form_label` (`active`,`allowempty`,`column_name`,`fieldgroup`,`field_path`,`flex`,`hidden`,`label`,`language`,`position`,`table_name`,`xtype`) VALUES ('1','0','title','','Allgemein/Angaben','1','0','Titel','DE','1','ds_pivot_panel_preset','textfield') ; 
INSERT IGNORE INTO `ds_access` (`append`,`delete`,`read`,`role`,`table_name`,`write`) VALUES ('0','0','0','_default_','ds_pivot_panel_preset','0') ; 
INSERT IGNORE INTO `ds_access` (`append`,`delete`,`read`,`role`,`table_name`,`write`) VALUES ('1','1','1','administration','ds_pivot_panel_preset','1') ; 
REPLACE INTO `docsystem_ds` (`table_name`) VALUES ('ds_pivot_panel_preset') ; 
SET FOREIGN_KEY_CHECKS=1;


call fill_ds('ds_pivot_panel_preset');
call fill_ds_column('ds_pivot_panel_preset');
