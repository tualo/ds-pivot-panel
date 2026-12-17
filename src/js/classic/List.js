Ext.define('Tualo.DSPivotPanel.List', {
    extend: 'Ext.panel.Panel',
    requires: ['Ext.grid.Panel', 'Tualo.DSPivotPanel.Panel', 'Tualo.DSPivotPanel.locale.De'],

    layout: {
        type: 'hbox',
        align: 'stretch'
    },

    items: [{
        xtype: 'panel',
        html: 'Pivot List'
    }],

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
        Ext.destroy(this.backingGrid);
        this.callParent(arguments);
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
                search: extraParams.search,
                filter_by_search: extraParams.filter_by_search,
                fulltext: extraParams.fulltext,
                searchfield: extraParams.searchfield
            }
        });
    }
});
