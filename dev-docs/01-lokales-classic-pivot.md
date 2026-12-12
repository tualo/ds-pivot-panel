# Schritt 1: Lokales Pivot-Panel für Ext JS Classic

## Entscheidungen

- **Classic zuerst.** Das Paket registriert die Komponente `ds_pivot_panel` ausschließlich im Classic-Quellpfad von `extjscmplr`. Modern und der Pivot-Konfigurator gehören nicht zu diesem Schritt.
- **DS bleibt die Datenquelle.** Das Panel verwendet das von DS generierte Modell des angegebenen Datenstamms. Die Zeilen kommen vom bestehenden `/ds/{tablename}/read`-Endpunkt mit dessen Leserechten und DS-Filtern. Ein separater, nicht geteilter Store hält nur die für das Pivot ausgewählten Felder und die vom DS-Endpunkt gelieferten Systemfelder. Es gibt keine Schreiboperation.
- **Beschriftung aus dem Datenstamm, Auswahl aus der Konfiguration.** Die aktive `ds_column_list_label` der explizit gewählten Sprache liefert den Spaltentitel, die Ausrichtung und eine gegebenenfalls gesetzte feste Breite. Ein leeres Label wird durch den Feldnamen ersetzt. Normale DS-Grid-Renderer werden nicht übernommen. Achsen und Aggregatoren werden ausdrücklich angegeben; das Panel errät sie nicht.
- **Keine Teilergebnisse.** Der Aufrufer muss `maxRows` setzen. Die Seitengröße beträgt wie beim DS-Standardstore 1.000 Zeilen und kann mit `pageSize` überschrieben werden. Der DS-Endpunkt wird mit `count=1` aufgerufen und sortiert die Seiten nach `__id`. Überschrittene Grenzen, fehlende Zeilen, wechselnde Gesamtzahlen und fehlende oder doppelte IDs brechen ab. Mehrere Seiten sind kein transaktionaler Datenbanksnapshot; insbesondere können Wertänderungen bei gleicher Zeilenzahl und gleichen IDs unbemerkt bleiben.
- **Schlüssellose Datenstämme.** Das Panel fordert `syntheticid=1` bei DSX an. Ohne DS-Primärschlüssel setzt DSX die IDs per Zeilennummer über die lesbaren Spalten. Die Nummerierung wird bei jedem Read neu berechnet und ist kein Schlüssel für spätere Einzelabrufe oder Schreiboperationen. Eine unveränderte Eingabemenge kann damit auch bei identischen Zeilen seitenweise gelesen werden. Bestehende DS-Schlüssel bleiben unverändert; die View und DS-Metadaten müssen nicht geändert werden.
- **Lokal aggregieren.** Erst nach vollständigem Laden wird eine Classic-Pivot-Matrix vom Typ `local` erzeugt, mit Outline-Layout und Zwischensummen am Ende. `pivotFilters` sind optionale DS-Lesefilter; sie begrenzen die Eingabemenge, nicht die serverseitige Aggregation.

## Einbindung

Das Paket als Composer-Abhängigkeit der Tualo-Anwendung einbinden. Für den Classic-Build das SDK-Paket `pivot` zur bestehenden komma-separierten Liste `requires` im Abschnitt `[ext-compiler]` hinzufügen. Danach den mandantenspezifischen Classic-Build mit `./tm compile --client <mandant>` neu erstellen. Das DS-Modell für den gewählten Datenstamm muss im Build verfügbar sein.

Beispiel für einen in DS registrierten Datenstamm `sales` mit den entsprechenden aktiven Listenbeschriftungen:

```javascript
{
    xtype: 'ds_pivot_panel',
    tablename: 'sales',
    language: 'DE',
    maxRows: 5000,
    leftAxis: [{ dataIndex: 'company' }],
    topAxis: [{ dataIndex: 'year' }],
    aggregate: [{ dataIndex: 'value', aggregator: 'sum' }]
}
```


Schnelltest (in der Browser console einfügen):

```javascript
Ext.getApplication().addView('Tualo.DSPivotPanel.Panel',{
    xtype: 'ds_pivot_panel',
    tablename: 'view_pivot_ze_test',
    language: 'DE',
    maxRows: 2000,
    pageSize: 1000,
    pivotFilters: [
        { property: 'task_date', operator: '>=', value: '2026-11-01' },
        { property: 'task_date', operator: '<=', value: '2026-11-30' }
    ],
    leftAxis: [{ dataIndex: 'warengruppen_name' }],
    aggregate: [{ dataIndex: 'hours', aggregator: 'sum' }]
});
```

`maxRows: 5000` ist nur ein Beispiel, kein Standardwert. `leftAxis` und `topAxis` können entfallen. `aggregate` muss mindestens einen Eintrag mit einem benannten Ext-Pivot-Aggregator enthalten.

## Testdatenstamm `view_pivot_ze_test`

Der Datenstamm hat 87.551 Zeilen und keinen DS-Primärschlüssel. Selbst die Kombination aller sechs Felder ist nicht eindeutig. Doppelte Zeilen dürfen nicht entfernt werden: Sie zählen zur Summe. Für den Test eignet sich ein auf November 2026 begrenztes Pivot:

```javascript
{
    xtype: 'ds_pivot_panel',
    tablename: 'view_pivot_ze_test',
    language: 'DE',
    maxRows: 2000,
    pageSize: 1000,
    pivotFilters: [
        { property: 'task_date', operator: '>=', value: '2026-11-01' },
        { property: 'task_date', operator: '<=', value: '2026-11-30' }
    ],
    leftAxis: [{ dataIndex: 'warengruppen_name' }],
    aggregate: [{ dataIndex: 'hours', aggregator: 'sum' }]
}
```

Der direkte DSX-Streaming-Test gegen MariaDB hat für diesen Ausschnitt zwei Seiten mit 1.000 und 871 Zeilen, eindeutige IDs von 1 bis 1.871 und eine Stundensumme von 2.787,55 ergeben. Ohne Opt-in bleibt `__id` leer. Dafür wurden weder View noch Datenbankkonfiguration geändert. Der Test lief ohne HTTP-Sitzung; der Aufruf im angemeldeten Classic-Client ist noch offen.

## Noch offen

Dieser Schritt hat keine Menüintegration und keine Persistenz. Als Nächstes steht die zentrale Vorkonfiguration an; die Ansicht pro Nutzer und der Pivot-Konfigurator bleiben gesonderte Schritte.
