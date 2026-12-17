# Schritt 2: Zentrale Pivot-Vorlagen

## Entscheidungen

- `ds_pivot_panel_preset` ist ein eigener DS-Datenstamm pro Mandant. Es können mehrere benannte Vorlagen für denselben Quell-Datenstamm gespeichert werden. Eine Vorlage wird ausdrücklich über ihre mandantenweit eindeutige ID ausgewählt; es gibt keine automatische Standardvorlage.
- Im Standard darf nur die Rolle `administration` Vorlagen lesen und pflegen. Weitere Rollen können in den DS-Rechten gezielt Leserechte für den Vorlagen-Datenstamm erhalten. Eine Vorlage verleiht keine Rechte für den darin genannten Quell-Datenstamm. Beide Lesevorgänge nutzen die vorhandenen DS-Endpunkte.
- Die Pivot-Konfiguration übernimmt nur die unten dokumentierten Einstellungen; sie enthält kein JavaScript und keine Renderer. Die separate Vorfilter-Konfiguration beschreibt Ext-JS-Formularfelder als JSON. Spaltenbeschriftungen kommen weiterhin aus dem Quell-Datenstamm.
- Mit `presetId` zählt nur die zentrale Vorlage. Eine fehlende, nicht lesbare oder ungültige Vorlage erzeugt eine Fehlermeldung; das Panel fällt nicht auf Inline-Einstellungen zurück. Ohne `presetId` bleibt das bisherige Verhalten gleich.

## Installation und Pflege

1. `./tm install-sql-ds-pivot-panel --client <mandant>` ausführen.
2. Den Classic-Build mit `./tm compile --client <mandant>` neu erstellen.
3. Als Administrator den DS-Datenstamm **Pivot-Vorlagen** öffnen (`#ds/ds_pivot_panel_preset`). Einen Datensatz mit Vorlagen-ID, Titel, Quell-Datenstamm und Konfiguration anlegen.

Die ID besteht aus 1 bis 64 ASCII-Buchstaben, Ziffern, Unterstrichen oder Bindestrichen. Den Quell-Datenstamm im Dropdown **Datenstamm** auswählen. Unter **Pivot-Konfiguration → JSON** wird die Vorlage im Monaco-Editor bearbeitet. Sie enthält `language`, `maxRows` und `aggregate` sowie optional `pageSize` (Standard: 1.000), `leftAxis`, `topAxis` und `pivotFilters`.

Der Mandanten-Build erzeugt für `ds.listviewbaseclass` neben dem bisherigen
Hash-Klassennamen auch einen lesbaren Namen, etwa
`Tualo.DSPivotPanel.preset.PSalesA` für `sales-a`. Die Umwandlung erfolgt
wie bei der SQL-Registrierung mit der DS-Funktion `toCamelCase`. Vorlagen
wie `sales-a` und `sales_a` dürfen deshalb nicht nebeneinander angelegt
werden: Beide ergeben denselben Klassennamen.

### Vorfilter im Listenreiter

Unter **Vorfilter-Konfiguration → JSON** kann ein Formular für den Classic-
Pivot-Listenreiter hinterlegt werden. Es erscheint unter dem Pivot-Titel, wenn `items`
eine nicht leere Liste ist. Jedes Formularfeld benötigt `dataIndex` mit dem Namen
eines Feldes im Quell-Datenstamm.

```json
{
  "items": [
    { "xtype": "tualo_daterange", "fieldLabel": "Zeitraum", "dataIndex": "task_date",
      "value": ["2026-11-01", "2026-11-30"] },
    { "xtype": "textfield", "fieldLabel": "Warengruppe", "dataIndex": "warengruppen_name" }
  ]
}
```

Vorgabewerte gelten ab der ersten Datenabfrage. Änderungen werden mit **Filter
anwenden** übernommen; ein geleertes Feld entfernt seinen Filter. Einzelwerte
werden auf Gleichheit geprüft, Mehrfachauswahlen mit `in`. Beim Datumsbereich
sind beide Grenzen einschließlich. Die Vorfilter werden serverseitig mit
den übrigen DS- und Pivot-Vorlagenfiltern kombiniert.

### Pug-Druckvorschau

1. [pivot_summary.pug](./pivot_summary.pug) als Pug-Vorlage mit der ID
   `pivot_summary` hinterlegen und in **PugJS-Files** für den Browser freigeben.
2. In der **Pivot-Konfiguration → JSON** der Vorlage `"template": "pivot_summary"`
   ergänzen. Gemeint ist die Vorlagen-ID, nicht ein Dateipfad.
3. Im Pivot-Titel das Druckersymbol **Druckvorschau** wählen und im
   Vorschaufenster auf **Drucken** klicken.
   Ohne `template` bleibt der Pivot unverändert.

Die Vorlage erhält `pivot.title`, `pivot.columns` (sichtbare Spaltenüberschriften
in Anzeigereihenfolge) und `pivot.rows` (sichtbare Pivot-Zeilen als Wertelisten
in derselben Spaltenreihenfolge). Sie erhält die aggregierten Ergebnisse des
aktuellen Pivots, nicht die ungefilterten Datensätze.

`pivot.prefilters` enthält die tatsächlich angewendeten Vorfilter als Liste
von `{ dataIndex, label, value }`. `value` ist der Anzeigewert, etwa ein
lokal formatierter Datumsbereich. Leere Felder und noch nicht angewendete
Eingaben fehlen in der Liste. Für bereits hinterlegte Kopien von
`pivot_summary.pug` den Abschnitt **Angewendete Filter** in die Vorlage übernehmen.

### Schnelltest mit dem November-Ausschnitt

Vorlagen-ID: `ze-november-2026`; Titel: `Stunden nach Warengruppe`; Datenstamm: `view_pivot_ze_test`.

```json
{
  "language": "DE",
  "maxRows": 2000,
  "pivotFilters": [
    { "property": "task_date", "operator": ">=", "value": "2026-11-01" },
    { "property": "task_date", "operator": "<=", "value": "2026-11-30" }
  ],
  "leftAxis": [{ "dataIndex": "warengruppen_name" }],
  "aggregate": [{ "dataIndex": "hours", "aggregator": "sum" }]
}
```

In der Browserkonsole des angemeldeten Classic-Clients öffnen:

```javascript
Ext.getApplication().addView('Tualo.DSPivotPanel.Panel', {
    presetId: 'ze-november-2026'
});
```

[Persönliche Ansichten und der optionale Konfigurator](./03-persoenliche-ansichten.md) ergänzen die zentralen Vorlagen. Menüeinträge zum Öffnen einzelner Vorlagen bleiben offen.

Der Schnelltest und komplexere Pivot-Darstellungen wurden im angemeldeten Classic-Client bestätigt.
