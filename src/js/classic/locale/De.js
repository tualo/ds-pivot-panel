Ext.define('Tualo.DSPivotPanel.locale.De', {
    singleton: true,
    requires: [
        'Ext.pivot.Aggregators',
        'Ext.pivot.dimension.Item',
        'Ext.pivot.matrix.Base',
        'Ext.pivot.plugin.configurator.Panel',
        'Ext.pivot.plugin.configurator.Column',
        'Ext.pivot.plugin.configurator.window.FieldSettings',
        'Ext.pivot.plugin.configurator.window.FilterLabel',
        'Ext.pivot.plugin.configurator.window.FilterValue',
        'Ext.pivot.plugin.configurator.window.FilterTop'
    ],

    loading: 'Pivot-Daten werden geladen …',
    loadFailed: 'Die Pivot-Daten konnten nicht geladen werden.',
    wrongDataset: 'Die Pivot-Vorlage muss den Datenstamm dieses Listenreiters verwenden.',
    invalidConfiguration: 'Die Pivot-Konfiguration ist unvollständig oder ungültig.',
    missingModel: 'Das DS-Modell für den Datenstamm ist nicht geladen.',
    unknownFields: 'Die Pivot-Konfiguration enthält unbekannte DS-Felder.',
    invalidReference: 'Die Datenstamm-Referenz ist unvollständig oder ungültig.',
    missingConfiguratorLabels: 'DS-Listenbeschriftungen für den Konfigurator konnten nicht geladen werden.',
    invalidFilters: 'Die Pivot-Filter müssen als Liste angegeben werden.',
    invalidPrefilterConfiguration: 'Die Vorfilter-Konfiguration muss ein JSON-Objekt mit einer Liste von Formularfeldern sein.',
    invalidPrefilterField: 'Jedes Vorfilter-Feld benötigt einen dataIndex mit einem gültigen DS-Feldnamen.',
    invalidPrefilterValues: 'Bitte geben Sie gültige Vorfilter ein und wenden Sie die Filter an.',
    prefilterValueFallback: 'Ein gespeicherter Vorfilter ist nicht mehr gültig; der Vorgabewert wird verwendet.',
    applyPrefilters: 'Filter anwenden',
    prefilterYes: 'Ja',
    prefilterNo: 'Nein',
    invalidPage: 'Der Datenstamm hat keine gültige Pivot-Datenseite geliefert.',
    rowLimit: (total, maxRows) => `Der Datenstamm liefert ${total} Zeilen. Erlaubt sind höchstens ${maxRows}.`,
    incompleteData: 'Die Pivot-Daten sind unvollständig oder haben sich beim Laden geändert.',
    invalidRows: 'Die Pivot-Daten enthalten fehlende Felder oder nicht eindeutige DS-IDs.',
    invalidPresetId: 'Die Pivot-Vorlagen-ID ist ungültig.',
    missingPreset: 'Die Pivot-Vorlage wurde nicht gefunden oder ist nicht lesbar.',
    invalidPreset: 'Die gespeicherte Pivot-Vorlage ist ungültig.',
    invalidPersonalView: 'Ungültige Antwort für die persönliche Pivot-Ansicht.',
    personalViewFallback: 'Persönliche Pivot-Ansicht konnte nicht geladen werden; zentrale Vorlage wird verwendet.',
    missingLabels: 'DS-Listenbeschriftungen konnten nicht geladen werden.',
    missingFieldLabel: field => `Für „${field}“ fehlt eine aktive DS-Listenbeschriftung.`,
    invalidAggregator: field => `Für „${field}“ ist keine gültige Aggregation angegeben.`,
    removeValueFilterFirst: 'Entferne zuerst den Wertfilter, der diese Kennzahl verwendet.',
    savePersonalView: 'Persönliche Ansicht speichern',
    aggregateRequired: 'Zum Speichern ist mindestens eine Kennzahl erforderlich.',
    saveNotConfirmed: 'Die Speicherung wurde nicht bestätigt.',
    saved: 'Persönliche Ansicht gespeichert.',
    saveFailed: 'Die persönliche Ansicht konnte nicht gespeichert werden.',
    missingStore: 'Der DS-Store für den Pivot-Listenreiter ist nicht geladen.',
    emptyText: 'Keine Daten vorhanden.',
    exportXlsx: 'Excel exportieren',
    exportFailed: 'Die Pivot-Ansicht konnte nicht exportiert werden.',
    exportBrowserUnsupported: 'Dieser Browser unterstützt den lokalen Excel-Export nicht.',
    invalidTemplate: 'Die Druckvorlage muss eine gültige PugJS-Datei-ID sein.',
    printPreview: 'Druckvorschau',
    print: 'Drucken',
    previewFailed: 'Die Pivot-Druckvorschau konnte nicht erstellt werden.',

    error: function (message) {
        const error = new Error(message);
        error.name = 'DSPivotPanelError';
        return error;
    },

    constructor: function () {
        Ext.override(Ext.pivot.Aggregators, {
            customText: 'Benutzerdefiniert',
            sumText: 'Summe',
            avgText: 'Durchschnitt',
            minText: 'Minimum',
            maxText: 'Maximum',
            countText: 'Anzahl',
            countNumbersText: 'Anzahl Zahlen',
            groupSumPercentageText: 'Anteil an der Gruppensumme',
            groupCountPercentageText: 'Anteil an der Gruppenanzahl',
            varianceText: 'Stichprobenvarianz',
            variancePText: 'Populationsvarianz',
            stdDevText: 'Standardabweichung (Stichprobe)',
            stdDevPText: 'Standardabweichung (Population)'
        });
        Ext.override(Ext.pivot.dimension.Item, { config: { blankText: '(leer)' } });
        Ext.override(Ext.pivot.matrix.Base, {
            textRowLabels: 'Zeilenbeschriftungen',
            textTotalTpl: 'Zwischensumme ({name})',
            textGrandTotalTpl: 'Gesamtsumme'
        });
        const configurator = Ext.pivot.plugin.configurator;
        Ext.override(configurator.Panel, {
            config: { title: 'Konfigurator' },
            panelAllFieldsTitle: 'Verfügbare Felder',
            panelAllFieldsText: 'Nicht verwendete Felder hierher ziehen',
            panelTopFieldsTitle: 'Spaltenbeschriftungen',
            panelTopFieldsText: 'Spaltenfelder hierher ziehen',
            panelLeftFieldsTitle: 'Zeilenbeschriftungen',
            panelLeftFieldsText: 'Zeilenfelder hierher ziehen',
            panelAggFieldsTitle: 'Kennzahlen',
            panelAggFieldsText: 'Kennzahlen hierher ziehen',
            addToText: 'Zu „{0}“ hinzufügen',
            moveToText: 'Nach „{0}“ verschieben',
            removeFieldText: 'Feld entfernen',
            moveUpText: 'Nach oben verschieben',
            moveDownText: 'Nach unten verschieben',
            moveBeginText: 'An den Anfang verschieben',
            moveEndText: 'Ans Ende verschieben',
            fieldSettingsText: 'Feldeinstellungen'
        });
        Ext.override(configurator.Column, {
            sortAscText: 'Von A bis Z sortieren',
            sortDescText: 'Von Z bis A sortieren',
            sortClearText: 'Sortierung aufheben',
            clearFilterText: 'Filter für „{0}“ entfernen',
            labelFiltersText: 'Beschriftungsfilter',
            valueFiltersText: 'Wertfilter',
            equalsText: 'Gleich …',
            doesNotEqualText: 'Ungleich …',
            beginsWithText: 'Beginnt mit …',
            doesNotBeginWithText: 'Beginnt nicht mit …',
            endsWithText: 'Endet mit …',
            doesNotEndWithText: 'Endet nicht mit …',
            containsText: 'Enthält …',
            doesNotContainText: 'Enthält nicht …',
            greaterThanText: 'Größer als …',
            greaterThanOrEqualToText: 'Größer oder gleich …',
            lessThanText: 'Kleiner als …',
            lessThanOrEqualToText: 'Kleiner oder gleich …',
            betweenText: 'Zwischen …',
            notBetweenText: 'Nicht zwischen …',
            top10Text: 'Top 10 …',
            equalsLText: 'gleich',
            doesNotEqualLText: 'ungleich',
            beginsWithLText: 'beginnt mit',
            doesNotBeginWithLText: 'beginnt nicht mit',
            endsWithLText: 'endet mit',
            doesNotEndWithLText: 'endet nicht mit',
            containsLText: 'enthält',
            doesNotContainLText: 'enthält nicht',
            greaterThanLText: 'größer als',
            greaterThanOrEqualToLText: 'größer oder gleich',
            lessThanLText: 'kleiner als',
            lessThanOrEqualToLText: 'kleiner oder gleich',
            betweenLText: 'zwischen',
            notBetweenLText: 'nicht zwischen',
            top10LText: 'Top 10 …',
            topOrderTopText: 'Oberste',
            topOrderBottomText: 'Unterste',
            topTypeItemsText: 'Einträge',
            topTypePercentText: 'Prozent',
            topTypeSumText: 'Summe'
        });
        const dialogs = configurator.window;
        Ext.override(dialogs.FieldSettings, {
            config: { title: 'Feldeinstellungen' },
            formatText: 'Format',
            summarizeByText: 'Zusammenfassen nach',
            customNameText: 'Benutzerdefinierter Name',
            sourceNameText: 'Quellfeld',
            alignText: 'Ausrichtung',
            alignLeftText: 'Links',
            alignCenterText: 'Mittig',
            alignRightText: 'Rechts'
        });
        Ext.override(dialogs.FilterLabel, {
            titleText: 'Beschriftungsfilter ({0})',
            fieldText: 'Einträge nach Beschriftung filtern',
            caseSensitiveText: 'Groß-/Kleinschreibung beachten'
        });
        Ext.override(dialogs.FilterValue, {
            titleText: 'Wertfilter ({0})',
            fieldText: 'Einträge nach Wert filtern'
        });
        Ext.override(dialogs.FilterTop, {
            titleText: 'Top-10-Filter ({0})',
            fieldText: 'Anzeigen',
            sortResultsText: 'Ergebnisse sortieren'
        });
    }
});
