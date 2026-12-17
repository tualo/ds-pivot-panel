const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../src/js/classic/Panel.js'), 'utf8');
const localeSource = fs.readFileSync(path.join(__dirname, '../src/js/classic/locale/De.js'), 'utf8');
const labels = [
    { dataIndex: 'company', label: 'Firma <DE>', width: '140' },
    { dataIndex: 'value', label: 'Betrag', align: 'right' }
];
const row = id => ({ __id: String(id), company: 'A', value: id });

function setup(pages) {
    const requests = [];
    const rendered = [];
    const errors = [];
    const warnings = [];
    const toasts = [];
    const model = { getField: name => ['company', 'value', 'region', 'booked_on'].includes(name) };
    const context = vm.createContext({
        Tualo: { DSPivotPanel: { locale: {} } },
        Ext: {
            define: (_name, definition) => { context.Tualo.DSPivotPanel.locale.De = definition; }
        }
    });
    vm.runInContext(localeSource, context);
    let panel;
    Object.assign(context, {
        Ext: {
            define: (_name, definition) => { panel = definition; },
            destroy: handles => handles?.forEach(handle => handle.destroy()),
            ClassManager: { get: name => name === 'Tualo.DataSets.model.Sales' ? model : null },
            isDate: value => value instanceof Date,
            encode: JSON.stringify,
            toast: message => toasts.push(message),
            decode(value, safe) {
                if (!safe) return JSON.parse(value);
                try { return JSON.parse(value); } catch { return null; }
            },
            String: {
                htmlEncode: value => value.replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
                htmlDecode: value => value.replaceAll('&lt;', '<').replaceAll('&gt;', '>')
            },
            pivot: { Aggregators: { sumText: 'Sum', sum() {} } },
            exporter: { File: { requiresPopup: () => false, saveBlobAs() {} } },
            Ajax: {
                async request(options) {
                    if (options.method === 'GET') assert.equal(rendered.length, 0, 'never render a partially loaded pivot');
                    assert.ok(pages.length, 'unexpected page request');
                    requests.push(options);
                    const page = pages.shift();
                    if (page instanceof Error) throw page;
                    return { responseText: JSON.stringify({ success: true, ...page }) };
                }
            }
        },
        console: { error: (...args) => errors.push(args), warn: (...args) => warnings.push(args) }
    });
    vm.runInContext(source, context);
    Object.assign(panel, {
        getPresetId: () => null,
        getListContext: () => null,
        getTablename: () => 'sales',
        getLanguage: () => 'DE',
        getMaxRows: () => 3,
        getPageSize: () => 2,
        getPivotFilters: () => [{ property: 'company', operator: 'eq', value: 'A' }],
        getLeftAxis: () => [{ dataIndex: 'company' }],
        getTopAxis: () => null,
        getAggregate: () => [{ dataIndex: 'value', aggregator: 'sum' }],
        add: item => rendered.push(item),
        setLoading: loading => { panel.loading = loading; }
    });
    return { panel, model, requests, rendered, errors, warnings, toasts };
}

test('shows a German fallback without exposing technical error text', async () => {
    const error = new Error('Unexpected server response');
    const { panel, rendered, errors } = setup([error]);
    await panel.loadPivot();
    assert.equal(rendered[0].html, 'Die Pivot-Daten konnten nicht geladen werden.');
    assert.equal(errors[0][1], error);
});

test('moves the filter and preview actions into the DS toolbar only for the active pivot', () => {
    const { panel } = setup([]);
    const actions = [];
    const localToolbar = { setHidden: value => { localToolbar.hidden = value; } };
    const localSave = { setHidden: value => { localSave.hidden = value; }, up: () => localToolbar };
    const localExport = { setHidden: value => { localExport.hidden = value; }, up: () => localToolbar };
    const hideable = () => ({
        hide() { this.hidden = true; },
        show() { this.hidden = false; }
    });
    const filterBar = hideable();
    const preview = { ...hideable(), disabled: true, callback: grid => actions.push(['preview', grid]) };
    const grid = {
        pivotSave: {},
        pivotExport: {},
        pivotExportReady: false,
        down: id => ({ '#pivotSave': localSave, '#pivotExport': localExport, '#pivotPreview': preview })[id]
    };
    const handles = [];
    const on = listeners => {
        const handle = { listeners, destroy() { this.destroyed = true; } };
        handles.push(handle);
        return handle;
    };
    let state;
    const host = { on, getViewModel: () => ({ set: (_key, value) => { state = value; } }) };
    const list = { on, ownerCt: host };
    const tools = new Map();
    const toolbar = {
        getComponent: () => ({}),
        add(config) {
            assert.equal(tools.has(config.glyph), false, 'one tool per action');
            const tool = {
                ...config,
                setDisabled(disabled) { this.disabled = disabled; },
                destroy() { tools.delete(config.glyph); }
            };
            tools.set(config.glyph, tool);
            return tool;
        }
    };
    Object.assign(panel, {
        on, ownerCt: list, rendered: true, getComponent: () => grid,
        getListContext: () => ({
            getPrefilterButton: () => ({ up: () => filterBar }),
            applyPrefilters: () => actions.push(['filter'])
        }),
        savePersonalView: value => actions.push(['save', value]),
        exportPivot: value => actions.push(['export', value]),
        callParent() {}
    });
    assert.equal(localSave.hidden, undefined);
    panel.setDsPanel(host, toolbar);
    assert.equal(state.save, 'ready');
    assert.equal(state.export, 'disabled');
    assert.equal(localSave.hidden, true);
    assert.equal(localExport.hidden, true);
    assert.equal(localToolbar.hidden, true);
    assert.equal(filterBar.hidden, true);
    assert.equal(preview.hidden, true);
    assert.equal(tools.get('print').disabled, true);
    tools.get('print').handler();
    tools.get('filter').handler();
    assert.deepEqual(actions, [['filter']]);
    preview.disabled = false;
    grid.pivotExportReady = true;
    panel.syncDsActions();
    assert.equal(state.export, 'ready');
    assert.equal(tools.get('print').disabled, false);
    tools.get('print').handler();
    const { beforesave, beforeexport } = handles[0].listeners;
    assert.equal(beforesave.call(panel), false);
    assert.equal(beforeexport.call(panel), false);
    assert.deepEqual(actions, [['filter'], ['preview', grid], ['save', grid], ['export', grid]]);
    list.collapsed = 'top';
    panel.syncDsActions();
    assert.equal(state, null);
    assert.equal(beforeexport.call(panel), undefined);
    assert.equal(actions.length, 4);
    assert.equal(tools.size, 0);
    assert.equal(filterBar.hidden, false);
    assert.equal(preview.hidden, false);
    list.collapsed = false;
    delete grid.pivotExport;
    panel.syncDsActions();
    assert.equal(state.export, 'hidden');
    assert.equal(beforeexport.call(panel), false);
    assert.equal(actions.length, 4);
    assert.equal(tools.size, 2);
    panel.onDestroy();
    assert.equal(state, null);
    assert.equal(tools.size, 0);
    assert.ok(handles.every(handle => handle.destroyed));
});

test('uses the complete DS result at the row limit and creates a local matrix with DS labels', async () => {
    const { panel, model, requests, rendered, errors } = setup([
        { total: 3, data: [row(1), row(2)], labels: { list: labels } },
        { total: 3, data: [row(3)] }
    ]);
    await panel.loadPivot();

    assert.deepEqual(requests.map(({ url, params }) => [
        url, params.start, params.limit, params.count, params.language, params.labels
    ]), [
        ['./ds/sales/read', 0, 2, 1, 'DE', 1],
        ['./ds/sales/read', 2, 2, 1, 'DE', 0]
    ]);
    assert.deepEqual(JSON.parse(requests[0].params.returnfields), ['company', 'value']);
    assert.ok(requests.every(({ params }) => params.syntheticid === 1));
    assert.ok(requests.every(({ params }) => params.reference === undefined));
    assert.equal(requests[1].params.filter, JSON.stringify(panel.getPivotFilters()));
    assert.equal(requests[1].params.sort, '[{"property":"__id","direction":"ASC"}]');
    assert.equal(rendered.length, 1);
    assert.equal(rendered[0].xtype, 'pivotgrid');
    const { matrix } = rendered[0];
    assert.equal(matrix.type, 'local');
    assert.equal(matrix.store.model, model);
    assert.equal(matrix.store.proxy.type, 'memory');
    assert.deepEqual(JSON.parse(JSON.stringify(matrix.store.data)), [row(1), row(2), row(3)]);
    assert.deepEqual(JSON.parse(JSON.stringify(matrix.leftAxis)), [
        { dataIndex: 'company', header: 'Firma &lt;DE&gt;', width: 140 }
    ]);
    assert.deepEqual(JSON.parse(JSON.stringify(matrix.aggregate)), [
        { dataIndex: 'value', header: 'Betrag', align: 'right', aggregator: 'sum' }
    ]);
    assert.equal(panel.loading, false);
    assert.deepEqual(errors, []);
});

test('keeps the inherited reference separate from filters on every page and count', async () => {
    const { panel, requests, rendered } = setup([
        { total: 3, data: [row(1), row(2)], labels: { list: labels } },
        { total: 3, data: [row(3)] }
    ]);
    const reference = { company: 'A', region: 0 };
    const filters = [{ property: 'value', operator: '>=', value: 1 }];
    panel.getListContext = () => ({ tablename: 'sales', reference, filters });
    await panel.loadPivot();

    assert.equal(requests.length, 2);
    for (const { params } of requests) {
        assert.equal(params.strictreference, 1);
        assert.equal(params.count, 1);
        assert.deepEqual(JSON.parse(params.reference), reference);
        assert.deepEqual(JSON.parse(params.filter), [...panel.getPivotFilters(), ...filters]);
    }
    assert.equal(rendered[0].xtype, 'pivotgrid');
});

test('does not read any rows when a replacement has the wrong source or an incomplete reference', async () => {
    for (const [tablename, reference, message] of [
        ['other', { company: 'A' }, /muss den Datenstamm/],
        ['sales', {}, /Referenz ist unvollständig/],
        ['sales', { company: 'A', region: undefined }, /Referenz ist unvollständig/]
    ]) {
        const { panel, requests, rendered } = setup([]);
        panel.getListContext = () => ({ tablename, reference, filters: [] });
        await panel.loadPivot();
        assert.equal(requests.length, 0);
        assert.match(rendered[0].html, message);
    }
});

test('keeps the docked prefilter form when replacing the pivot instance', () => {
    const source = fs.readFileSync(path.join(__dirname, '../src/js/classic/List.js'), 'utf8');
    let list, current;
    const destroyed = [];
    vm.runInNewContext(source, { Ext: {
        define: (_name, definition) => { list = definition; },
        suspendLayouts() {},
        resumeLayouts() {}
    } });
    Object.assign(list, {
        tablename: 'sales', pivotPresetId: 'sales-de',
        getComponent: () => current,
        add: item => { current = item; },
        remove: (item, destroy) => {
            assert.equal(destroy, true);
            assert.equal(list.prefilterForm.ownerCt, list, 'the form survives removal of the old pivot');
            destroyed.push(item);
            current = null;
        }
    });
    let registered;
    const load = reference => list.loadListReplacement({
        referencedList: true, reference, filters: [], extraParams: {}, register: panel => { registered = panel; }
    });
    load(null);
    assert.equal(current, undefined);
    load({ company: 'A' });
    const first = current;
    first.listeners.added.fn(first);
    assert.equal(registered, first);
    const form = list.prefilterForm = { ownerCt: list };
    const removeDocked = function (item, options) {
        assert.equal(item.ownerCt, this);
        assert.equal(options.destroy, false);
    };
    const addDocked = function (item) { item.ownerCt = this; };
    const grid = { addDocked, removeDocked };
    Object.assign(list, { addDocked, removeDocked });
    first.listContext.dockPrefilterForm(grid);
    assert.equal(form.ownerCt, grid);
    load({ company: 'B' });
    assert.deepEqual(destroyed, [first]);
    assert.equal(current.presetId, 'sales-de');
    assert.equal(current.listContext.reference.company, 'B');
    const second = current;
    load(null);
    assert.deepEqual(destroyed, [first, second]);
    assert.equal(current, null);
});

test('stops after the first response if total exceeds the explicit limit', async () => {
    const { panel, requests, rendered } = setup([{ total: 4, data: [row(1), row(2)] }]);
    await panel.loadPivot();

    assert.equal(requests.length, 1);
    assert.equal(rendered.length, 1);
    assert.equal(rendered[0].xtype, 'component');
    assert.match(rendered[0].html, /4 Zeilen.*höchstens 3/);
});

test('does not render a pivot when the second page is incomplete', async () => {
    const { panel, requests, rendered } = setup([
        { total: 3, data: [row(1), row(2)], labels: { list: labels } },
        { total: 3, data: [] }
    ]);
    await panel.loadPivot();

    assert.equal(requests.length, 2);
    assert.equal(rendered.length, 1);
    assert.equal(rendered[0].xtype, 'component');
    assert.match(rendered[0].html, /unvollständig/);
});

test('rejects a pivot dimension without an active DS label in the chosen language', async () => {
    const { panel, rendered } = setup([
        { total: 0, data: [], labels: { list: [labels[0]] } }
    ]);
    await panel.loadPivot();

    assert.equal(rendered.length, 1);
    assert.equal(rendered[0].xtype, 'component');
    assert.match(rendered[0].html, /value.*fehlt eine aktive DS-Listenbeschriftung/);
});

test('uses the named preset for the data source, filters and matrix instead of inline options', async () => {
    const { panel, requests, rendered } = setup([
        {
            data: [{
                id: 'sales-de',
                title: 'Verkäufe <DE>',
                dataset: 'sales',
                configuration: JSON.stringify({
                    language: 'DE',
                    maxRows: 2,
                    topAxis: [{ dataIndex: 'company' }],
                    aggregate: [{ dataIndex: 'value', aggregator: 'sum' }],
                    pivotFilters: [{ property: 'value', operator: '>=', value: 1 }],
                    tablename: 'ignored'
                })
            }]
        },
        { configuration: null },
        { total: 1, data: [row(1)], labels: { list: labels } }
    ]);
    panel.getPresetId = () => 'sales-de';
    panel.getTablename = () => 'inline-dataset';
    await panel.loadPivot();

    assert.deepEqual(requests.map(({ url }) => url), [
        './ds/ds_pivot_panel_preset/read/sales-de',
        './ds-pivot-panel/user-view/sales-de',
        './ds/sales/read'
    ]);
    assert.equal(requests[2].params.limit, 2);
    assert.deepEqual(JSON.parse(requests[2].params.filter), [{ property: 'value', operator: '>=', value: 1 }]);
    assert.equal(rendered[0].title, 'Verkäufe &lt;DE&gt;');
    assert.equal(rendered[0].matrix.leftAxis.length, 0);
    assert.equal(rendered[0].matrix.topAxis[0].dataIndex, 'company');
    assert.equal(rendered[0].plugins, undefined);
});

test('restores personal prefilters for every remote page and saves only applied values', async () => {
    const config = {
        items: [
            { xtype: 'tualo_daterange', dataIndex: 'booked_on' },
            { xtype: 'textfield', dataIndex: 'company' }
        ]
    };
    const { panel, requests, errors } = setup([
        {
            data: [{
                id: 'sales-de', title: 'Sales', dataset: 'sales',
                configuration: JSON.stringify({
                    language: 'DE', pageSize: 1, maxRows: 2,
                    aggregate: [{ dataIndex: 'value', aggregator: 'sum' }]
                }),
                prefilter_configuration: JSON.stringify(config)
            }]
        },
        { configuration: { prefilterValues: [
            { dataIndex: 'company', value: '' },
            { dataIndex: 'booked_on', value: ['2026-11-01', '2026-11-30'] }
        ] } },
        { total: 2, data: [row(1)], labels: { list: labels } },
        { total: 2, data: [row(2)] },
        {}
    ]);
    const base = { property: 'company', operator: 'eq', value: 'A', id: 'external' };
    const active = new Map([[base.id, base]]);
    let list, docked, loads = 0, valid = true;
    let values = [['2026-12-01', '2026-12-31'], 'A'];
    const store = {
        addFilter(filters, suppress) {
            assert.equal(suppress, true);
            filters.forEach(filter => active.set(filter.id, filter));
        },
        removeFilter(id, suppress) {
            assert.equal(suppress, true);
            active.delete(id);
        },
        load() { loads++; }
    };
    const context = {
        Tualo: { DSPivotPanel: { locale: { De: { applyPrefilters: 'Filter anwenden' } } } },
        Ext: {
            define: (_name, definition) => { list = definition; },
            decode: JSON.parse,
            isEmpty: value => value == null || value === '' || Array.isArray(value) && !value.length,
            isDate: value => value instanceof Date,
            String: { htmlDecode: value => value },
            util: { Format: { date: value => value.split('-').reverse().join('.') } },
            Date: { parse: value => value, format: value => value }
        }
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/js/classic/List.js'), 'utf8'), context);
    Object.assign(list, {
        getStore: () => store,
        getId: () => 'test',
        addDocked(form) {
            assert.equal(docked, undefined, 'the form is mounted only once');
            docked = form;
            return [{
                getForm: () => ({
                    isValid: () => valid,
                    getFields: () => ({
                        getRange: () => form.items.map(({ dataIndex, xtype }, index) => ({
                            dataIndex, isXType: name => name === xtype, getValue: () => values[index],
                            getFieldLabel: () => index === 0 ? 'Zeitraum' : 'Firma',
                            setValue: value => { values[index] = value; }, isValid: () => valid, valueFormat: 'Y-m-d'
                        }))
                    })
                })
            }];
        }
    });
    const preparePrefilters = list.preparePrefilters.bind(list);
    panel.getPresetId = () => 'sales-de';
    let dockedGrid;
    panel.add = item => item;
    panel.getListContext = () => ({
        tablename: 'sales', filters: [base], preparePrefilters, getPrefilterValues: () => list.prefilterValues,
        dockPrefilterForm: grid => { dockedGrid = grid; }
    });
    await panel.loadPivot();

    assert.deepEqual(errors, []);
    assert.equal(docked.dock, 'top');
    assert.equal(dockedGrid.xtype, 'pivotgrid');
    assert.deepEqual(docked.items, config.items);
    assert.deepEqual(values, [['2026-11-01', '2026-11-30'], '']);
    for (const { params } of requests.slice(2)) {
        assert.deepEqual(JSON.parse(params.filter), [
            base,
            { property: 'booked_on', operator: '>=', value: '2026-11-01' },
            { property: 'booked_on', operator: '<=', value: '2026-11-30' }
        ]);
    }
    assert.equal(active.size, 3);
    assert.equal(loads, 0);

    values = [[null, null], 0];
    valid = false;
    docked.buttons[0].handler();
    assert.equal(active.size, 3);
    assert.equal(loads, 0);
    assert.deepEqual(JSON.parse(JSON.stringify(list.prefilterDisplay)), [
        { dataIndex: 'booked_on', label: 'Zeitraum', value: '01.11.2026 – 30.11.2026' }
    ]);

    valid = true;
    docked.buttons[0].handler();
    assert.equal(loads, 1);
    assert.deepEqual([...active.values()].map(({ property, operator, value }) => [property, operator, value]), [
        ['company', 'eq', 'A'], ['company', 'eq', 0]
    ]);
    assert.deepEqual(JSON.parse(JSON.stringify(list.prefilterDisplay)), [
        { dataIndex: 'company', label: 'Firma', value: '0' }
    ]);
    assert.equal(preparePrefilters(config, {}).length, 0, 'later loads already include the active store filters');

    values = [['2026-12-01', '2026-12-31'], 'unapplied'];
    await panel.savePersonalView({
        pivotSave: { presetId: 'sales-de' },
        down: () => null,
        getMatrix: () => ({ serialize: () => ({ leftAxis: [], topAxis: [], aggregate: [{dataIndex: 'value', aggregator: 'sum'}] }) })
    });
    assert.equal(requests[4].method, 'PUT');
    assert.deepEqual(JSON.parse(JSON.stringify(requests[4].jsonData.prefilterValues)), [
        { dataIndex: 'booked_on', value: [null, null] },
        { dataIndex: 'company', value: 0 }
    ]);
});

test('offers a Pug preview in the header after the pivot calculation', async () => {
    const { panel, rendered } = setup([
        { data: [{
            id: 'sales-de', title: 'Sales', dataset: 'sales',
            configuration: JSON.stringify({
                template: 'pivot_summary', language: 'DE', maxRows: 2,
                leftAxis: [{ dataIndex: 'company' }], aggregate: [{ dataIndex: 'value', aggregator: 'sum' }]
            })
        }] },
        { configuration: null },
        { total: 1, data: [row(1)], labels: { list: labels } }
    ]);
    const applied = [{ dataIndex: 'company', label: 'Firma', value: 'A' }];
    let prefilterDisplay = applied;
    panel.getPresetId = () => 'sales-de';
    panel.getListContext = () => ({
        tablename: 'sales', filters: [], getPrefilterDisplay: () => prefilterDisplay
    });
    await panel.loadPivot();
    prefilterDisplay = [{ dataIndex: 'company', label: 'Firma', value: 'B' }];

    const [config] = rendered;
    const [preview] = config.tools;
    assert.equal(config.tbar, undefined);
    assert.equal(preview.tooltip, 'Druckvorschau');
    assert.equal(preview.disabled, true);
    const calls = [];
    const group = { isColumn: true, text: '2026' };
    const grid = {
        down: () => ({ setDisabled: disabled => calls.push(disabled) }),
        getVisibleColumnManager: () => ({
            getColumns: () => [
                { isColumn: true, dataIndex: 'company', text: 'Firma &lt;DE&gt;' },
                { isColumn: true, dataIndex: 'total', text: 'Summe', ownerCt: group }
            ]
        }),
        getFeatureDataSource: () => ({
            getStore: () => ({
                getRange: () => [{ get: field => ({ company: 'A', total: 42 })[field] }]
            })
        })
    };
    config.listeners.pivotdone.call(grid);
    config.listeners.pivotstart.call(grid);
    assert.deepEqual(calls, [false, true]);
    panel.openPreview = (actualGrid, template, title, prefilters) => {
        assert.equal(actualGrid, grid);
        assert.equal(template, 'pivot_summary');
        assert.deepEqual(JSON.parse(JSON.stringify(panel.getPreviewData(grid, title, prefilters))), {
            title: 'Sales', prefilters: applied, columns: ['Firma <DE>', '2026 / Summe'], rows: [['A', 42]]
        });
    };
    preview.callback(grid);
});

test('an enabled preset loads additional DS list fields and round trips local value filters', async () => {
    const filter = { type: 'value', operator: 'top10', value: 5, dimensionId: 'total', topType: 'items', topOrder: 'top' };
    const personalFilters = [{ property: 'value', operator: '>=', value: 1 }];
    const personal = {
        leftAxis: [{ dataIndex: 'company', direction: 'DESC', filter }],
        aggregate: [{ dataIndex: 'value', id: 'total', aggregator: 'sum' }],
        pivotFilters: personalFilters,
        prefilterValues: [{ dataIndex: 'company', value: false }]
    };
    const { panel, requests, rendered, toasts } = setup([
        {
            data: [{
                id: 'sales-de', title: 'Sales', dataset: 'sales',
                configuration: JSON.stringify({ configurator: true, exporter: true, language: 'DE', maxRows: 2 })
            }]
        },
        { configuration: personal },
        { labels: { list: [...labels, { dataIndex: 'region', label: 'Region' }, { dataIndex: 'unknown' }] } },
        { total: 1, data: [{ ...row(1), region: 'Nord' }] },
        {}
    ]);
    panel.getPresetId = () => 'sales-de';
    await panel.loadPivot();

    assert.equal(requests[2].params.nodata, 1);
    assert.deepEqual(JSON.parse(requests[3].params.returnfields), ['company', 'value', 'region']);
    assert.deepEqual(JSON.parse(requests[3].params.filter), personalFilters);
    const [grid] = rendered;
    assert.equal(grid.plugins[0].ptype, 'pivotconfigurator');
    assert.equal(grid.plugins[0].fields[2].header, 'Region');
    const { fn, single } = grid.listeners.showconfigpanel;
    let collapseArgs;
    fn({ dock: 'right', collapse: (...args) => { collapseArgs = args; } });
    assert.deepEqual(collapseArgs, ['right', false]);
    assert.equal(single, true);
    assert.equal(grid.matrix.aggregate[0].id, 'total');
    assert.deepEqual(JSON.parse(JSON.stringify(grid.matrix.leftAxis[0].filter)), filter);

    Object.assign(grid, {
        down: () => null,
        getMatrix: () => ({
            serialize: () => ({
                ...grid.matrix,
                topAxis: [{ dataIndex: 'region', header: 'Region' }]
            })
        })
    });
    const button = { up: () => grid };
    await grid.tbar[0].handler(button);
    assert.equal(requests[4].url, './ds-pivot-panel/user-view/sales-de');
    assert.equal(requests[4].method, 'PUT');
    assert.deepEqual(JSON.parse(JSON.stringify(requests[4].jsonData)), {
        ...personal,
        topAxis: [{ dataIndex: 'region' }]
    });
    assert.deepEqual(toasts, ['Persönliche Ansicht gespeichert.']);
    assert.equal(grid.plugins[1].ptype, 'pivotexporter');
    assert.equal(grid.tbar[1].text, 'Excel exportieren');
});

test('exports without a configurator once the matrix is ready and reports download errors', async () => {
    const { panel, rendered, toasts, errors } = setup([
        {
            data: [{
                id: 'sales-de', title: 'Sales', dataset: 'sales',
                configuration: JSON.stringify({
                    exporter: true, language: 'DE', maxRows: 2,
                    aggregate: [{ dataIndex: 'value', aggregator: 'sum' }]
                })
            }]
        },
        { configuration: null },
        { total: 1, data: [row(1)], labels: { list: labels } }
    ]);
    panel.getPresetId = () => 'sales-de';
    await panel.loadPivot();
    const [grid] = rendered;
    const [action] = grid.tbar;
    assert.equal(grid.plugins.length, 1);
    assert.equal(grid.plugins[0].ptype, 'pivotexporter');
    const calls = [];
    const error = new Error('Download failed');
    const button = {
        disabled: action.disabled,
        up: () => grid,
        disable() { this.setDisabled(true); },
        setDisabled(value) { this.disabled = value; }
    };
    grid.down = () => button;
    grid.saveDocumentAs = async options => {
        assert.equal(button.disabled, true);
        calls.push([options.type, options.fileName, options.onlyExpandedNodes]);
        throw error;
    };
    assert.equal(button.disabled, true);
    await action.handler(button);
    assert.equal(calls.length, 0);
    grid.listeners.pivotdone.call(grid);
    assert.equal(button.disabled, false);
    await action.handler(button);
    assert.deepEqual(calls, [['xlsx', 'sales-de.xlsx', true]]);
    assert.equal(errors[0][1], error);
    assert.deepEqual(toasts, ['Die Pivot-Ansicht konnte nicht exportiert werden.']);
    assert.equal(button.disabled, false);
    grid.listeners.pivotstart.call(grid);
    assert.equal(button.disabled, true);

    let firstCell = 'Gesamtsumme';
    grid.getMatrix = () => ({
        leftAxis: { dimensions: { getCount: () => 0 } },
        getColumnHeaders: () => [{ columns: [{ dataIndex: 'sum' }] }],
        totals: [{ record: { get: name => name === 'sum' ? 11 : undefined } }]
    });
    const summary = { getCells: () => ({ getAt: () => ({ setValue: value => { firstCell = value; } }) }) };
    const exporter = { getData: () => ({ getSummaries: () => ({ each: fn => fn(summary, 0) }) }) };
    grid.listeners.dataready(grid, { exporter });
    assert.equal(firstCell, 11);
});

test('applies personal axes and clears inherited filters without changing the data source or row limit', async () => {
    const { panel, requests, rendered } = setup([
        {
            data: [{
                id: 'sales-de', title: 'Sales', dataset: 'sales',
                configuration: JSON.stringify({
                    language: 'DE', maxRows: 2,
                    leftAxis: [{ dataIndex: 'company' }],
                    aggregate: [{ dataIndex: 'value', aggregator: 'sum' }],
                    pivotFilters: [{ property: 'value', operator: '>=', value: 2 }]
                })
            }]
        },
        { configuration: { leftAxis: [], topAxis: [{ dataIndex: 'company' }], pivotFilters: [], maxRows: 99, tablename: 'ignored' } },
        { total: 1, data: [row(1)], labels: { list: labels } }
    ]);
    panel.getPresetId = () => 'sales-de';
    await panel.loadPivot();

    assert.equal(requests[2].url, './ds/sales/read');
    assert.equal(requests[2].params.limit, 2);
    assert.equal(requests[2].params.filter, '[]');
    assert.equal(rendered[0].matrix.leftAxis.length, 0);
    assert.equal(rendered[0].matrix.topAxis[0].dataIndex, 'company');
    assert.equal(rendered[0].matrix.aggregate[0].dataIndex, 'value');
});

test('falls back to the central preset when the personal view cannot be loaded', async () => {
    for (const failure of [new Error('Request failed'), { success: false }, { configuration: [] }]) {
        const { panel, requests, rendered, warnings } = setup([
            {
                data: [{
                    id: 'sales-de', title: 'Sales', dataset: 'sales',
                    configuration: JSON.stringify({
                        language: 'DE', maxRows: 2,
                        leftAxis: [{ dataIndex: 'company' }],
                        aggregate: [{ dataIndex: 'value', aggregator: 'sum' }],
                        pivotFilters: [{ property: 'value', operator: '>=', value: 1 }]
                    })
                }]
            },
            failure,
            { total: 1, data: [row(1)], labels: { list: labels } }
        ]);
        panel.getPresetId = () => 'sales-de';
        await panel.loadPivot();

        assert.equal(requests.length, 3);
        assert.equal(requests[2].url, './ds/sales/read');
        assert.deepEqual(JSON.parse(requests[2].params.filter), [{ property: 'value', operator: '>=', value: 1 }]);
        assert.equal(rendered[0].xtype, 'pivotgrid');
        assert.equal(rendered[0].matrix.leftAxis[0].dataIndex, 'company');
        assert.equal(warnings.length, 1);
    }
});

test('does not fetch data or fall back to inline settings for a missing or malformed preset', async () => {
    for (const [data, message] of [
        [[], /nicht gefunden/],
        [[{ id: 'sales-de', title: 'Sales', dataset: 'sales', configuration: 'not JSON' }], /ungültig/]
    ]) {
        const { panel, requests, rendered } = setup([{ data }]);
        panel.getPresetId = () => 'sales-de';
        await panel.loadPivot();

        assert.equal(requests.length, 1);
        assert.equal(rendered[0].xtype, 'component');
        assert.match(rendered[0].html, message);
    }
});
