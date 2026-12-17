Ext.define('Tualo.DSPivotPanel.List', {
    extend: 'Ext.panel.Panel',
    requires: ['Ext.form.Panel', 'Ext.grid.Panel', 'Tualo.DSPivotPanel.Panel', 'Tualo.DSPivotPanel.locale.De'],

    layout: 'fit',

    initComponent: function () {
        this.plugins = [];
        this.stateful = false;
        if (this.store === 'ds_' + this.tablename && !Ext.data.StoreManager.lookup(this.store)) {
            const Store = Ext.ClassManager.getByAlias('store.' + this.store);
            if (!Store) throw new Error(Tualo.DSPivotPanel.locale.De.missingStore);
            this.store = new Store();
        }
        // Keep the DS store and selection API without rendering a second table.
        this.backingGrid = Ext.create('Ext.grid.Panel', { store: this.store, columns: [], selModel: this.selModel });
        this.relayEvents(this.backingGrid, ['selectionchange', 'select']);
        this.callParent(arguments);
    },

    getStore: function () {
        return this.backingGrid.getStore();
    },

    getSelectionModel: function () {
        return this.backingGrid.getSelectionModel();
    },

    getSelection: function () {
        return this.backingGrid.getSelection();
    },

    setSelection: function (record) {
        this.backingGrid.setSelection(record);
    },

    getColumns: function () {
        return this.backingGrid.getColumns();
    },

    onDestroy: function () {
        this.removePrefilters();
        Ext.destroy(this.backingGrid);
        this.callParent(arguments);
    },

    preparePrefilters: function (configuration, model) {
        const texts = Tualo.DSPivotPanel.locale.De;
        if (configuration == null || configuration === '') return [];
        const config = typeof configuration === 'string' ? Ext.decode(configuration, true) : configuration;
        if (!config || typeof config !== 'object' || Array.isArray(config) ||
            (config.items !== undefined && !Array.isArray(config.items))) {
            throw texts.error(texts.invalidPrefilterConfiguration);
        }
        if (!config.items?.length) return [];

        if (!this.prefilterForm) {
            const form = this.addDocked({
                bodyPadding: 8,
                ...config,
                xtype: 'form',
                dock: 'top',
                buttons: [{ text: texts.applyPrefilters, handler: () => this.applyPrefilters() }]
            })[0];
            const fields = form.getForm().getFields().getRange();
            if (!fields.length || fields.some(field =>
                typeof field.dataIndex !== 'string' || !model.getField(field.dataIndex))) {
                this.removeDocked(form, true);
                throw texts.error(texts.invalidPrefilterField);
            }
            this.prefilterForm = form;
        }

        // The current load's filter snapshot predates the form's initial values.
        if (this.prefilters) return [];
        if (!this.prefilterForm.getForm().isValid()) throw texts.error(texts.invalidPrefilterValues);
        return this.setPrefilters();
    },

    applyPrefilters: function () {
        if (!this.prefilterForm.getForm().isValid()) return;
        this.setPrefilters();
        this.getStore().load();
    },

    setPrefilters: function () {
        const store = this.getStore();
        const filters = this.prefilterForm.getForm().getFields().getRange().flatMap(field => {
            if (field.disabled) return [];
            const value = field.getValue();
            const property = field.dataIndex;
            if (field.isXType('tualo_daterange')) {
                if (value[0] == null) return [];
                return value.map((date, index) => ({
                    property,
                    operator: index === 0 ? '>=' : '<=',
                    value: Ext.Date.format(Ext.Date.parse(date, field.valueFormat, true), 'Y-m-d')
                }));
            }
            if (Ext.isEmpty(value)) return [];
            return [{
                property,
                operator: Array.isArray(value) ? 'in' : 'eq',
                value: Ext.isDate(value) ? Ext.Date.format(value, field.submitFormat || 'Y-m-d') : value
            }];
        });

        this.removePrefilters();
        this.prefilters = filters.map((filter, index) => ({
            ...filter, id: `${this.getId()}-prefilter-${index}`
        }));
        if (this.prefilters.length) store.addFilter(this.prefilters, true);
        return filters;
    },

    removePrefilters: function () {
        for (const { id } of this.prefilters ?? []) {
            this.getStore().removeFilter(id, true);
        }
    },

    clearListReplacement: function () {
        const panel = this.getComponent('pivotList');
        if (panel) this.remove(panel, true);
    },

    loadListReplacement: function ({ referencedList, reference, filters, extraParams, register }) {
        this.clearListReplacement();
        if (referencedList && reference === null) return;

        this.add({
            xtype: 'ds_pivot_panel',
            itemId: 'pivotList',
            presetId: this.pivotPresetId,
            ...(register ? { listeners: { added: { fn: register, single: true } } } : {}),
            listContext: {
                tablename: this.tablename,
                reference,
                filters,
                preparePrefilters: (configuration, model) => this.preparePrefilters(configuration, model),
                search: extraParams.search,
                filter_by_search: extraParams.filter_by_search,
                fulltext: extraParams.fulltext,
                searchfield: extraParams.searchfield
            }
        });
    }
});
