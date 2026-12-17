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

    preparePrefilters: function (configuration, model, savedValues) {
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
                buttons: [{
                    itemId: 'applyPrefilters',
                    text: texts.applyPrefilters,
                    handler: () => this.applyPrefilters()
                }]
            })[0];
            const fields = form.getForm().getFields().getRange();
            if (!fields.length || fields.some(field =>
                typeof field.dataIndex !== 'string' || !model.getField(field.dataIndex))) {
                this.removeDocked(form, true);
                throw texts.error(texts.invalidPrefilterField);
            }
            this.prefilterForm = form;
            if (savedValues?.length) this.restorePrefilterValues(fields, savedValues);
        }

        // The current load's filter snapshot predates the form's initial values.
        if (this.prefilters) return [];
        if (!this.prefilterForm.getForm().isValid()) throw texts.error(texts.invalidPrefilterValues);
        return this.setPrefilters();
    },

    restorePrefilterValues: function (fields, savedValues) {
        const remaining = savedValues.slice();
        for (const field of fields) {
            if (field.disabled) continue;
            const index = remaining.findIndex(entry => entry.dataIndex === field.dataIndex);
            if (index === -1) continue;
            const [{ value }] = remaining.splice(index, 1);
            const original = field.getValue();
            try {
                const restored = field.isXType('datefield') && value !== null
                    ? Ext.Date.parse(value, 'c', true)
                    : value;
                if (restored === null && value !== null) throw new Error('Invalid saved date');
                field.setValue(restored);
                if (!field.isValid()) throw new Error('Saved value is not valid for the current field');
            } catch (error) {
                field.setValue(original);
                console.warn(Tualo.DSPivotPanel.locale.De.prefilterValueFallback, field.dataIndex, error);
            }
        }
    },

    applyPrefilters: function () {
        if (!this.prefilterForm.getForm().isValid()) return;
        this.setPrefilters();
        this.getStore().load();
    },

    setPrefilters: function () {
        const store = this.getStore();
        const texts = Tualo.DSPivotPanel.locale.De;
        const display = [];
        const entries = this.prefilterForm.getForm().getFields().getRange()
            .filter(field => !field.disabled)
            .map(field => ({ field, value: field.getValue() }));
        const filters = entries.flatMap(({ field, value }) => {
            const property = field.dataIndex;
            const label = Ext.String.htmlDecode(field.getFieldLabel?.() || property);
            if (field.isXType('tualo_daterange')) {
                if (value[0] == null) return [];
                const dates = value.map(date => Ext.Date.parse(date, field.valueFormat, true));
                display.push({ dataIndex: property, label, value: dates.map(date => Ext.util.Format.date(date)).join(' – ') });
                return dates.map((date, index) => ({
                    property,
                    operator: index === 0 ? '>=' : '<=',
                    value: Ext.Date.format(date, 'Y-m-d')
                }));
            }
            if (Ext.isEmpty(value)) return [];
            const shownValue = typeof value === 'boolean'
                ? (value ? texts.prefilterYes : texts.prefilterNo)
                : field.getRawValue?.() || (Ext.isDate(value) ? Ext.util.Format.date(value) : [].concat(value).join(', '));
            display.push({ dataIndex: property, label, value: String(shownValue) });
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
        this.prefilterDisplay = display;
        this.prefilterValues = entries.map(({ field, value }) => ({
            dataIndex: field.dataIndex,
            value: Ext.isDate(value) ? Ext.Date.format(value, 'c') : Array.isArray(value) ? value.slice() : value ?? null
        }));
        return filters;
    },

    removePrefilters: function () {
        for (const { id } of this.prefilters ?? []) {
            this.getStore().removeFilter(id, true);
        }
    },

    dockPrefilterForm: function (target) {
        const form = this.prefilterForm;
        if (!form || form.ownerCt === target) return;

        Ext.suspendLayouts();
        try {
            form.ownerCt.removeDocked(form, { destroy: false, detach: true });
            target.addDocked(form);
        } finally {
            Ext.resumeLayouts(true);
        }
    },

    clearListReplacement: function () {
        const panel = this.getComponent('pivotList');
        if (panel) {
            this.dockPrefilterForm(this);
            this.remove(panel, true);
        }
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
                preparePrefilters: (configuration, model, values) => this.preparePrefilters(configuration, model, values),
                dockPrefilterForm: grid => this.dockPrefilterForm(grid),
                getPrefilterValues: () => this.prefilterValues,
                getPrefilterDisplay: () => this.prefilterDisplay,
                getPrefilterButton: () => this.prefilterForm?.down('#applyPrefilters'),
                applyPrefilters: () => this.applyPrefilters(),
                search: extraParams.search,
                filter_by_search: extraParams.filter_by_search,
                fulltext: extraParams.fulltext,
                searchfield: extraParams.searchfield
            }
        });
    }
});
