Ext.define('Tualo.DSPivotPanel.Panel', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.ds_pivot_panel',
    requires: [
        'Ext.Ajax',
        'Ext.data.Store',
        'Ext.pivot.Grid',
        'Ext.pivot.Aggregators',
        'Ext.pivot.matrix.Local'
    ],

    layout: 'fit',

    config: {
        tablename: null,
        language: null,
        maxRows: null,
        pageSize: 1000,
        pivotFilters: null,
        leftAxis: null,
        topAxis: null,
        aggregate: null
    },

    afterRender: function () {
        this.callParent(arguments);
        this.loadPivot();
    },

    loadPivot: async function () {
        this.setLoading('Pivot-Daten werden geladen …');
        try {
            const tablename = this.getTablename();
            const maxRows = this.getMaxRows();
            const pageSize = this.getPageSize();
            const language = this.getLanguage();
            const axes = {
                leftAxis: this.getLeftAxis() ?? [],
                topAxis: this.getTopAxis() ?? [],
                aggregate: this.getAggregate()
            };
            if (typeof tablename !== 'string' || !/^\w+$/.test(tablename) ||
                typeof language !== 'string' || !language.trim() ||
                !Number.isSafeInteger(maxRows) || maxRows < 1 ||
                !Number.isSafeInteger(pageSize) || pageSize < 1 ||
                !Object.values(axes).every(Array.isArray) || !axes.aggregate.length) {
                throw new Error('Die Pivot-Konfiguration ist unvollständig oder ungültig.');
            }

            const modelName = 'Tualo.DataSets.model.' +
                tablename.charAt(0).toUpperCase() + tablename.slice(1).toLowerCase();
            const model = Ext.ClassManager.get(modelName);
            if (!model) {
                throw new Error('Das DS-Modell für den Datenstamm ist nicht geladen.');
            }

            const fields = [...new Set(Object.values(axes).flat().map(item => item?.dataIndex))];
            if (fields.some(field => typeof field !== 'string' || !model.getField(field))) {
                throw new Error('Die Pivot-Konfiguration enthält unbekannte DS-Felder.');
            }

            const params = {
                count: 1,
                language,
                limit: Math.min(pageSize, maxRows),
                returnfields: Ext.encode(fields),
                sort: Ext.encode([{ property: '__id', direction: 'ASC' }])
            };
            const filters = this.getPivotFilters();
            if (filters !== null) {
                if (!Array.isArray(filters)) {
                    throw new Error('Die Pivot-Filter müssen als Liste angegeben werden.');
                }
                params.filter = Ext.encode(filters);
            }

            const rows = [];
            const ids = new Set();
            let total, dimensions;
            do {
                const first = total === undefined;
                this.pivotRequest = Ext.Ajax.request({
                    url: './ds/' + tablename + '/read',
                    method: 'GET',
                    params: { ...params, start: rows.length, labels: Number(first) }
                });
                const response = await this.pivotRequest;
                this.pivotRequest = null;
                if (this.destroyed || this.destroying) return;

                const page = Ext.decode(response.responseText);
                if (page?.success !== true || !Number.isSafeInteger(page.total) || page.total < 0 ||
                    !Array.isArray(page.data)) {
                    throw new Error('Der Datenstamm hat keine gültige Pivot-Datenseite geliefert.');
                }
                if (page.total > maxRows) {
                    throw new Error(`Der Datenstamm liefert ${page.total} Zeilen. Erlaubt sind höchstens ${maxRows}.`);
                }
                if (first) {
                    total = page.total;
                    dimensions = this.createDimensions(axes, page.labels?.list);
                }
                if (page.total !== total || page.data.length !== Math.min(params.limit, total - rows.length)) {
                    throw new Error('Die Pivot-Daten sind unvollständig oder haben sich beim Laden geändert.');
                }
                for (const row of page.data) {
                    if (row == null || row.__id == null || row.__id === '' || ids.has(String(row.__id)) ||
                        fields.some(field => !Object.prototype.hasOwnProperty.call(row, field))) {
                        throw new Error('Die Pivot-Daten enthalten fehlende Felder oder nicht eindeutige DS-IDs.');
                    }
                    ids.add(String(row.__id));
                    rows.push(row);
                }
            } while (rows.length < total);

            this.add({
                xtype: 'pivotgrid',
                matrix: {
                    type: 'local',
                    viewLayoutType: 'outline',
                    rowSubTotalsPosition: 'last',
                    store: { type: 'store', model, data: rows, autoDestroy: true },
                    ...dimensions
                }
            });
        } catch (error) {
            if (this.destroyed || this.destroying) return;
            console.error('Pivot-Daten konnten nicht geladen werden', error);
            this.add({
                xtype: 'component',
                padding: 16,
                html: Ext.String.htmlEncode(error instanceof Error
                    ? error.message
                    : 'Die Pivot-Daten konnten nicht geladen werden.')
            });
        } finally {
            this.pivotRequest = null;
            if (!this.destroyed && !this.destroying) this.setLoading(false);
        }
    },

    createDimensions: function (axes, labels) {
        if (!Array.isArray(labels)) {
            throw new Error('DS-Listenbeschriftungen konnten nicht geladen werden.');
        }
        const columns = new Map(labels.map(label => [label.dataIndex, label]));
        const dimensions = {};
        for (const [axis, items] of Object.entries(axes)) {
            dimensions[axis] = items.map(({ dataIndex, aggregator }) => {
                const column = columns.get(dataIndex);
                if (!column) {
                    throw new Error(`Für „${dataIndex}“ fehlt eine aktive DS-Listenbeschriftung.`);
                }
                const dimension = {
                    dataIndex,
                    header: Ext.String.htmlEncode(column.label || dataIndex)
                };
                const width = Number(column.width);
                if (Number.isSafeInteger(width) && width > 0) dimension.width = width;
                if (column.align) dimension.align = column.align;
                if (axis === 'aggregate') {
                    if (typeof aggregator !== 'string' ||
                        typeof Ext.pivot.Aggregators[aggregator + 'Text'] !== 'string' ||
                        typeof Ext.pivot.Aggregators[aggregator] !== 'function') {
                        throw new Error(`Für „${dataIndex}“ ist keine gültige Aggregation angegeben.`);
                    }
                    dimension.aggregator = aggregator;
                }
                return dimension;
            });
        }
        return dimensions;
    },

    onDestroy: function () {
        if (this.pivotRequest) Ext.Ajax.abort(this.pivotRequest);
        this.callParent(arguments);
    }
});
