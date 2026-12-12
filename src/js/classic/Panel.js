Ext.define('Tualo.DSPivotPanel.Panel', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.ds_pivot_panel',
    requires: [
        'Tualo.DSPivotPanel.locale.De',
        'Ext.Ajax',
        'Ext.data.Store',
        'Ext.data.proxy.Memory',
        'Ext.pivot.Grid',
        'Ext.pivot.Aggregators',
        'Ext.pivot.matrix.Local',
        'Ext.pivot.plugin.Configurator',
        'Ext.pivot.plugin.Exporter',
        'Ext.window.Toast'
    ],

    layout: 'fit',

    config: {
        presetId: null,
        tablename: null,
        language: null,
        maxRows: null,
        pageSize: 1000,
        pivotFilters: null,
        listContext: null,
        leftAxis: null,
        topAxis: null,
        aggregate: null
    },

    afterRender: function () {
        this.callParent(arguments);
        this.loadPivot();
    },

    loadPivot: async function () {
        const texts = Tualo.DSPivotPanel.locale.De;
        this.setLoading(texts.loading);
        try {
            const presetId = this.getPresetId();
            const settings = presetId === null ? {
                tablename: this.getTablename(),
                maxRows: this.getMaxRows(),
                pageSize: this.getPageSize(),
                language: this.getLanguage(),
                leftAxis: this.getLeftAxis(),
                topAxis: this.getTopAxis(),
                aggregate: this.getAggregate(),
                pivotFilters: this.getPivotFilters()
            } : await this.loadPreset(presetId);
            if (this.destroyed || this.destroying) return;

            const { tablename, language, maxRows, pageSize = 1000, pivotFilters: filters = null } = settings;
            const listContext = this.getListContext();
            if (listContext !== null && listContext.tablename !== tablename) {
                throw texts.error(texts.wrongDataset);
            }
            const axes = {
                leftAxis: settings.leftAxis ?? [],
                topAxis: settings.topAxis ?? [],
                aggregate: settings.aggregate
            };
            if (typeof tablename !== 'string' || !/^\w+$/.test(tablename) ||
                typeof language !== 'string' || !language.trim() ||
                !Number.isSafeInteger(maxRows) || maxRows < 1 ||
                !Number.isSafeInteger(pageSize) || pageSize < 1 ||
                !Object.values(axes).every(Array.isArray) || !axes.aggregate.length) {
                throw texts.error(texts.invalidConfiguration);
            }

            const modelName = 'Tualo.DataSets.model.' +
                tablename.charAt(0).toUpperCase() + tablename.slice(1).toLowerCase();
            const model = Ext.ClassManager.get(modelName);
            if (!model) {
                throw texts.error(texts.missingModel);
            }

            const fields = [...new Set(Object.values(axes).flat().map(item => item?.dataIndex))];
            if (fields.some(field => typeof field !== 'string' || !model.getField(field))) {
                throw texts.error(texts.unknownFields);
            }

            const url = './ds/' + tablename + '/read';
            const scope = {};
            if (listContext?.reference != null) {
                const entries = Object.entries(listContext.reference);
                if (!entries.length || entries.some(([field, value]) => !/^\w+$/.test(field) ||
                    (!['string', 'boolean', 'number'].includes(typeof value) && !Ext.isDate(value)) ||
                    (typeof value === 'number' && !Number.isFinite(value)))) {
                    throw texts.error(texts.invalidReference);
                }
                scope.reference = Ext.encode(listContext.reference);
                scope.strictreference = 1;
            }
            let configuratorFields, labels;
            if (settings.configurator) {
                this.pivotRequest = Ext.Ajax.request({
                    url, method: 'GET', params: { ...scope, labels: 1, nodata: 1, language }
                });
                const metadata = Ext.decode((await this.pivotRequest).responseText);
                this.pivotRequest = null;
                if (this.destroyed || this.destroying) return;
                labels = metadata?.labels?.list;
                if (metadata?.success !== true || !Array.isArray(labels)) {
                    throw texts.error(texts.missingConfiguratorLabels);
                }
                configuratorFields = labels
                    .filter(column => typeof column?.dataIndex === 'string' && model.getField(column.dataIndex))
                    .map(column => this.createColumnDimension(column));
            }
            const params = {
                ...scope,
                count: 1,
                language,
                limit: Math.min(pageSize, maxRows),
                returnfields: Ext.encode([...new Set([...fields, ...(configuratorFields ?? []).map(field => field.dataIndex)])]),
                syntheticid: 1,
                sort: Ext.encode([{ property: '__id', direction: 'ASC' }])
            };
            if (filters !== null && !Array.isArray(filters)) {
                throw texts.error(texts.invalidFilters);
            }
            if (filters !== null || listContext?.filters.length) {
                params.filter = Ext.encode([...(filters ?? []), ...(listContext?.filters ?? [])]);
            }
            if (listContext !== null) {
                for (const key of ['search', 'filter_by_search', 'fulltext', 'searchfield']) {
                    if (listContext[key] != null) params[key] = listContext[key];
                }
            }

            const rows = [];
            const ids = new Set();
            let total, dimensions;
            do {
                const first = total === undefined;
                this.pivotRequest = Ext.Ajax.request({
                    url,
                    method: 'GET',
                    params: { ...params, start: rows.length, labels: Number(first && !configuratorFields) }
                });
                const response = await this.pivotRequest;
                this.pivotRequest = null;
                if (this.destroyed || this.destroying) return;

                const page = Ext.decode(response.responseText);
                if (page?.success !== true || !Number.isSafeInteger(page.total) || page.total < 0 ||
                    !Array.isArray(page.data)) {
                    throw texts.error(texts.invalidPage);
                }
                if (page.total > maxRows) {
                    throw texts.error(texts.rowLimit(page.total, maxRows));
                }
                if (first) {
                    total = page.total;
                    dimensions = this.createDimensions(axes, labels ?? page.labels?.list);
                }
                if (page.total !== total || page.data.length !== Math.min(params.limit, total - rows.length)) {
                    throw texts.error(texts.incompleteData);
                }
                for (const row of page.data) {
                    if (row == null || row.__id == null || row.__id === '' || ids.has(String(row.__id)) ||
                        fields.some(field => !Object.prototype.hasOwnProperty.call(row, field))) {
                        throw texts.error(texts.invalidRows);
                    }
                    ids.add(String(row.__id));
                    rows.push(row);
                }
            } while (rows.length < total);

            const features = configuratorFields ? this.createConfiguratorConfig(
                configuratorFields.filter(field => rows.length === 0 || Object.prototype.hasOwnProperty.call(rows[0], field.dataIndex)),
                presetId, settings.personalFilters
            ) : {};
            if (settings.exporter) this.addExporterConfig(features, presetId);

            this.add({
                xtype: 'pivotgrid',
                emptyText: texts.emptyText,
                ...(presetId !== null ? { title: Ext.String.htmlEncode(settings.title) } : {}),
                ...features,
                matrix: {
                    type: 'local',
                    viewLayoutType: 'outline',
                    rowSubTotalsPosition: 'last',
                    store: { type: 'store', model, data: rows, proxy: { type: 'memory' }, autoDestroy: true },
                    ...dimensions
                }
            });
        } catch (error) {
            if (this.destroyed || this.destroying) return;
            console.error(texts.loadFailed, error);
            this.add({
                xtype: 'component',
                padding: 16,
                html: Ext.String.htmlEncode(error?.name === 'DSPivotPanelError'
                    ? error.message
                    : texts.loadFailed)
            });
        } finally {
            this.pivotRequest = null;
            if (!this.destroyed && !this.destroying) this.setLoading(false);
        }
    },

    loadPreset: async function (presetId) {
        const texts = Tualo.DSPivotPanel.locale.De;
        if (typeof presetId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(presetId)) {
            throw texts.error(texts.invalidPresetId);
        }
        this.pivotRequest = Ext.Ajax.request({
            url: './ds/ds_pivot_panel_preset/read/' + presetId,
            method: 'GET'
        });
        const response = Ext.decode((await this.pivotRequest).responseText);
        this.pivotRequest = null;
        if (response?.success !== true || !Array.isArray(response.data) ||
            response.data.length !== 1 || response.data[0]?.id !== presetId) {
            throw texts.error(texts.missingPreset);
        }

        const { title, dataset, configuration } = response.data[0];
        const config = typeof configuration === 'string' ? Ext.decode(configuration, true) : null;
        if (typeof title !== 'string' || !title.trim() || !config ||
            typeof config !== 'object' || Array.isArray(config)) {
            throw texts.error(texts.invalidPreset);
        }
        if (this.destroyed || this.destroying) return;
        let options = {};
        try {
            this.pivotRequest = Ext.Ajax.request({
                url: './ds-pivot-panel/user-view/' + presetId,
                method: 'GET'
            });
            const personal = Ext.decode((await this.pivotRequest).responseText);
            if (personal?.success !== true || (personal.configuration !== null &&
                (!personal.configuration || typeof personal.configuration !== 'object' || Array.isArray(personal.configuration)))) {
                throw texts.error(texts.invalidPersonalView);
            }
            options = personal.configuration ?? {};
        } catch (error) {
            if (this.destroyed || this.destroying) return;
            console.warn(texts.personalViewFallback, error);
        } finally {
            this.pivotRequest = null;
        }
        return {
            title,
            tablename: dataset,
            configurator: config.configurator === true,
            exporter: config.exporter === true,
            personalFilters: options.pivotFilters,
            language: config.language,
            maxRows: config.maxRows,
            pageSize: config.pageSize,
            pivotFilters: options.pivotFilters ?? config.pivotFilters,
            leftAxis: options.leftAxis ?? config.leftAxis,
            topAxis: options.topAxis ?? config.topAxis,
            aggregate: options.aggregate ?? config.aggregate
        };
    },

    createColumnDimension: function (column) {
        const dimension = {
            dataIndex: column.dataIndex,
            header: Ext.String.htmlEncode(column.label || column.dataIndex)
        };
        const width = Number(column.width);
        if (Number.isSafeInteger(width) && width > 0) dimension.width = width;
        if (column.align) dimension.align = column.align;
        return dimension;
    },

    createDimensions: function (axes, labels) {
        const texts = Tualo.DSPivotPanel.locale.De;
        if (!Array.isArray(labels)) {
            throw texts.error(texts.missingLabels);
        }
        const columns = new Map(labels.map(label => [label.dataIndex, label]));
        const dimensions = {};
        for (const [axis, items] of Object.entries(axes)) {
            dimensions[axis] = items.map(item => {
                const { dataIndex, aggregator } = item;
                const column = columns.get(dataIndex);
                if (!column) {
                    throw texts.error(texts.missingFieldLabel(dataIndex));
                }
                const dimension = { ...this.createColumnDimension(column), ...this.getPersonalDimension(item, axis) };
                if (axis === 'aggregate') {
                    if (typeof aggregator !== 'string' ||
                        typeof Ext.pivot.Aggregators[aggregator + 'Text'] !== 'string' ||
                        typeof Ext.pivot.Aggregators[aggregator] !== 'function') {
                        throw texts.error(texts.invalidAggregator(dataIndex));
                    }
                }
                return dimension;
            });
        }
        return dimensions;
    },

    getPersonalDimension: function (item, axis) {
        const dimension = { dataIndex: item.dataIndex };
        if (typeof item.id === 'string' && item.id) dimension.id = item.id;
        if (item.direction === 'ASC' || item.direction === 'DESC') dimension.direction = item.direction;
        if (axis === 'aggregate') dimension.aggregator = item.aggregator;
        else if (item.filter?.type === 'label' || item.filter?.type === 'value') {
            const { type, operator, value, caseSensitive, dimensionId, topType, topOrder, topSort } = item.filter;
            dimension.filter = { type, operator, value, caseSensitive };
            if (type === 'value') Object.assign(dimension.filter, { dimensionId, topType, topOrder, topSort });
        }
        return dimension;
    },

    createConfiguratorConfig: function (fields, presetId, personalFilters) {
        const texts = Tualo.DSPivotPanel.locale.De;
        return {
            plugins: [{ ptype: 'pivotconfigurator', fields, refreshDelay: 0 }],
            listeners: {
                showconfigpanel: {
                    fn: panel => panel.collapse(panel.dock, false),
                    single: true
                },
                beforeshowpivotsettings: () => false,
                beforeshowconfigfieldsettings: (_panel, { container }) => {
                    ['header', 'align', 'formatter'].forEach(name => container.down('[name=' + name + ']')?.hide());
                },
                beforeapplyconfigfieldsettings: (_panel, { settings }) => {
                    delete settings.header;
                    delete settings.align;
                    delete settings.formatter;
                    delete settings.renderer;
                },
                beforeconfigchange: (_panel, config) => {
                    const ids = new Set(config.aggregate.map(item => item.id));
                    for (const item of [...config.leftAxis, ...config.topAxis]) {
                        if (item.filter?.type === 'value' && !ids.has(item.filter.dimensionId)) {
                            Ext.toast(texts.removeValueFilterFirst);
                            return false;
                        }
                    }
                }
            },
            tbar: [{
                text: texts.savePersonalView,
                handler: button => this.savePersonalView(button, presetId, personalFilters)
            }]
        };
    },

    addExporterConfig: function (features, presetId) {
        const texts = Tualo.DSPivotPanel.locale.De;
        const updateState = (grid, ready) => {
            grid.pivotExportReady = ready;
            const button = grid.down('#pivotExport');
            if (button) button.setDisabled(!ready || button.pivotExportPending === true);
        };
        (features.plugins ??= []).push({ ptype: 'pivotexporter' });
        Object.assign(features.listeners ??= {}, {
            pivotstart: function () { updateState(this, false); },
            pivotdone: function () { updateState(this, true); },
            dataready: (grid, { exporter }) => {
                const matrix = grid.getMatrix();
                if (matrix.leftAxis.dimensions.getCount()) return;

                // Sencha writes the total label into the first cell even without a row-label column.
                const firstDataIndex = columns => {
                    for (const column of columns) {
                        if (column.group && !column.group.expanded && !column.subTotal) continue;
                        const index = column.dataIndex || (column.columns && firstDataIndex(column.columns));
                        if (index) return index;
                    }
                };
                const index = firstDataIndex(matrix.getColumnHeaders());
                if (!index) return;
                exporter.getData().getSummaries()?.each((row, i) => {
                    const value = matrix.totals[i].record.get(index);
                    row.getCells().getAt(0).setValue(matrix.showZeroAsBlank && (value == null || value === 0) ? '' : value);
                });
            }
        });
        (features.tbar ??= []).push({
            itemId: 'pivotExport',
            text: texts.exportXlsx,
            disabled: true,
            handler: async button => {
                const grid = button.up('pivotgrid');
                if (!grid.pivotExportReady || button.pivotExportPending) return;
                if (Ext.exporter.File.requiresPopup() || !Ext.exporter.File.saveBlobAs) {
                    Ext.toast(texts.exportBrowserUnsupported);
                    return;
                }
                button.pivotExportPending = true;
                button.disable();
                try {
                    await grid.saveDocumentAs({ type: 'xlsx', fileName: `${presetId}.xlsx`, onlyExpandedNodes: true });
                } catch (error) {
                    console.error(texts.exportFailed, error);
                    if (!grid.destroyed && !grid.destroying) Ext.toast(texts.exportFailed);
                } finally {
                    if (!button.destroyed && !button.destroying) {
                        button.pivotExportPending = false;
                        button.setDisabled(!grid.pivotExportReady);
                    }
                }
            }
        });
    },

    savePersonalView: async function (button, presetId, personalFilters) {
        const texts = Tualo.DSPivotPanel.locale.De;
        button.disable();
        try {
            const matrix = button.up('pivotgrid').getMatrix().serialize();
            if (matrix.aggregate.length === 0) {
                Ext.toast(texts.aggregateRequired);
                return;
            }
            const configuration = {};
            for (const axis of ['leftAxis', 'topAxis', 'aggregate']) {
                configuration[axis] = matrix[axis].map(item => this.getPersonalDimension(item, axis));
            }
            if (personalFilters != null) configuration.pivotFilters = personalFilters;
            const response = await Ext.Ajax.request({
                url: './ds-pivot-panel/user-view/' + presetId,
                method: 'PUT',
                jsonData: configuration
            });
            if (Ext.decode(response.responseText)?.success !== true) {
                throw texts.error(texts.saveNotConfirmed);
            }
            if (!this.destroyed && !this.destroying) Ext.toast(texts.saved);
        } catch (error) {
            console.error(texts.saveFailed, error);
            if (!this.destroyed && !this.destroying) Ext.toast(texts.saveFailed);
        } finally {
            if (!button.destroyed && !button.destroying) button.enable();
        }
    },

    onDestroy: function () {
        if (this.pivotRequest) Ext.Ajax.abort(this.pivotRequest);
        this.callParent(arguments);
    }
});
