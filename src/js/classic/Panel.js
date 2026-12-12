Ext.define('Tualo.DSPivotPanel.Panel', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.ds_pivot_panel',
    requires: [
        'Ext.Ajax',
        'Ext.data.Store',
        'Ext.data.proxy.Memory',
        'Ext.pivot.Grid',
        'Ext.pivot.Aggregators',
        'Ext.pivot.matrix.Local',
        'Ext.pivot.plugin.Configurator',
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
        this.setLoading('Pivot-Daten werden geladen …');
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
                throw new Error('Die Pivot-Vorlage muss den Datenstamm dieses Listenreiters verwenden.');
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

            const url = './ds/' + tablename + '/read';
            const scope = {};
            if (listContext?.reference != null) {
                const entries = Object.entries(listContext.reference);
                if (!entries.length || entries.some(([field, value]) => !/^\w+$/.test(field) ||
                    (!['string', 'boolean', 'number'].includes(typeof value) && !Ext.isDate(value)) ||
                    (typeof value === 'number' && !Number.isFinite(value)))) {
                    throw new Error('Die Datenstamm-Referenz ist unvollständig oder ungültig.');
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
                    throw new Error('DS-Listenbeschriftungen für den Konfigurator konnten nicht geladen werden.');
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
                throw new Error('Die Pivot-Filter müssen als Liste angegeben werden.');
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
                    throw new Error('Der Datenstamm hat keine gültige Pivot-Datenseite geliefert.');
                }
                if (page.total > maxRows) {
                    throw new Error(`Der Datenstamm liefert ${page.total} Zeilen. Erlaubt sind höchstens ${maxRows}.`);
                }
                if (first) {
                    total = page.total;
                    dimensions = this.createDimensions(axes, labels ?? page.labels?.list);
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
                ...(presetId !== null ? { title: Ext.String.htmlEncode(settings.title) } : {}),
                ...(configuratorFields ? this.createConfiguratorConfig(
                    configuratorFields.filter(field => rows.length === 0 || Object.prototype.hasOwnProperty.call(rows[0], field.dataIndex)),
                    presetId, settings.personalFilters
                ) : {}),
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

    loadPreset: async function (presetId) {
        if (typeof presetId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(presetId)) {
            throw new Error('Die Pivot-Vorlagen-ID ist ungültig.');
        }
        this.pivotRequest = Ext.Ajax.request({
            url: './ds/ds_pivot_panel_preset/read/' + presetId,
            method: 'GET'
        });
        const response = Ext.decode((await this.pivotRequest).responseText);
        this.pivotRequest = null;
        if (response?.success !== true || !Array.isArray(response.data) ||
            response.data.length !== 1 || response.data[0]?.id !== presetId) {
            throw new Error('Die Pivot-Vorlage wurde nicht gefunden oder ist nicht lesbar.');
        }

        const { title, dataset, configuration } = response.data[0];
        const config = typeof configuration === 'string' ? Ext.decode(configuration, true) : null;
        if (typeof title !== 'string' || !title.trim() || !config ||
            typeof config !== 'object' || Array.isArray(config)) {
            throw new Error('Die gespeicherte Pivot-Vorlage ist ungültig.');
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
                throw new Error('Ungültige Antwort für die persönliche Pivot-Ansicht.');
            }
            options = personal.configuration ?? {};
        } catch (error) {
            if (this.destroyed || this.destroying) return;
            console.warn('Persönliche Pivot-Ansicht konnte nicht geladen werden; zentrale Vorlage wird verwendet.', error);
        } finally {
            this.pivotRequest = null;
        }
        return {
            title,
            tablename: dataset,
            configurator: config.configurator === true,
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
        if (!Array.isArray(labels)) {
            throw new Error('DS-Listenbeschriftungen konnten nicht geladen werden.');
        }
        const columns = new Map(labels.map(label => [label.dataIndex, label]));
        const dimensions = {};
        for (const [axis, items] of Object.entries(axes)) {
            dimensions[axis] = items.map(item => {
                const { dataIndex, aggregator } = item;
                const column = columns.get(dataIndex);
                if (!column) {
                    throw new Error(`Für „${dataIndex}“ fehlt eine aktive DS-Listenbeschriftung.`);
                }
                const dimension = { ...this.createColumnDimension(column), ...this.getPersonalDimension(item, axis) };
                if (axis === 'aggregate') {
                    if (typeof aggregator !== 'string' ||
                        typeof Ext.pivot.Aggregators[aggregator + 'Text'] !== 'string' ||
                        typeof Ext.pivot.Aggregators[aggregator] !== 'function') {
                        throw new Error(`Für „${dataIndex}“ ist keine gültige Aggregation angegeben.`);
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
        return {
            plugins: [{ ptype: 'pivotconfigurator', fields, refreshDelay: 0 }],
            listeners: {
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
                            Ext.toast('Entferne zuerst den Wertfilter, der diese Kennzahl verwendet.');
                            return false;
                        }
                    }
                }
            },
            tbar: [{
                text: 'Persönliche Ansicht speichern',
                handler: button => this.savePersonalView(button, presetId, personalFilters)
            }]
        };
    },

    savePersonalView: async function (button, presetId, personalFilters) {
        button.disable();
        try {
            const matrix = button.up('pivotgrid').getMatrix().serialize();
            if (matrix.aggregate.length === 0) {
                Ext.toast('Zum Speichern ist mindestens eine Kennzahl erforderlich.');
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
                throw new Error('Die Speicherung wurde nicht bestätigt.');
            }
            if (!this.destroyed && !this.destroying) Ext.toast('Persönliche Ansicht gespeichert.');
        } catch (error) {
            console.error('Persönliche Pivot-Ansicht konnte nicht gespeichert werden.', error);
            if (!this.destroyed && !this.destroying) Ext.toast('Die persönliche Ansicht konnte nicht gespeichert werden.');
        } finally {
            if (!button.destroyed && !button.destroying) button.enable();
        }
    },

    onDestroy: function () {
        if (this.pivotRequest) Ext.Ajax.abort(this.pivotRequest);
        this.callParent(arguments);
    }
});
