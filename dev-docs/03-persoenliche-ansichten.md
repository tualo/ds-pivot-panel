# Schritt 3: Persönliche Pivot-Ansichten

## Entscheidungen

- Pro Mandant, angemeldetem Nutzer und zentraler Vorlage gibt es höchstens eine persönliche Ansicht. Der Server ermittelt den Nutzer und die Datenbank aus der Sitzung; der Aufrufer kann keinen anderen Besitzer angeben. Die Tabelle ist nicht als allgemeiner DS-Datenstamm registriert.
- Die zentrale Vorlage bleibt die Basis. Persönlich lassen sich `leftAxis`, `topAxis`, `aggregate`, `pivotFilters` sowie die Werte der konfigurierten Vorfilter (`prefilterValues`) speichern. Datenstamm, Sprache, Titel, Seitengröße und Zeilengrenze bleiben zentral vorgegeben. Fehlende Schlüssel erben die aktuelle Vorlage. Eine leere Achsen- oder Filterliste hebt die entsprechende zentrale Einstellung auf; die Kennzahlenliste darf nicht leer sein.
- Alle Zugriffe benötigen DS-Leserechte und passende Tabellenscopes für Vorlage und Datenstamm. Die privaten Änderungen erfordern kein Schreibrecht auf der zentralen Vorlage. Wird die Vorlage gelöscht, löscht der Fremdschlüssel auch ihre persönlichen Ansichten.
- Das Panel lädt die Overrides beim Öffnen mit `presetId` automatisch. Gibt es keine persönliche Ansicht, wird die zentrale Vorlage verwendet. Schlägt das Laden der persönlichen Ansicht fehl oder ist die API-Antwort ungültig, öffnet das Panel ebenfalls die zentrale Vorlage und protokolliert eine Warnung in der Browserkonsole. Fehler beim Laden der zentralen Vorlage oder der Quelldaten werden weiterhin angezeigt. Direkt konfigurierte Panels ohne `presetId` bleiben unverändert.

## Optionaler Classic-Konfigurator

In der JSON-Konfiguration der zentralen Vorlage `"configurator": true` ergänzen. Der Konfigurator startet eingeklappt und lässt sich über den Pfeil am rechten Rand öffnen. Ohne diese Option gibt es weder Konfigurator noch Speichern-Button; vorhandene persönliche Einstellungen werden weiterhin geladen.

Die deutschen Texte des Panels und der Sencha-Pivot-Oberfläche stehen in
[De.js](../src/js/classic/locale/De.js) und werden im Classic-Build automatisch
geladen. Allgemeine Ext-JS-Texte (z. B. „Abbrechen“) kommen weiterhin aus
dem deutschen Ext-Locale. Vorlagentitel, Spaltenbeschriftungen und Datenwerte
werden unverändert aus dem Datenstamm übernommen.

Zur Auswahl stehen aktive DS-Listenspalten mit DS-Modellfeld und lesbaren Daten. Nur bei aktiviertem Konfigurator werden auch die verfügbaren, noch nicht in einer Achse verwendeten Spalten angefordert. Die Zeilengrenze und die geltenden DS-Lesefilter ändern sich dadurch nicht.

Änderungen an Achsen, Kennzahlen und lokalen Beschriftungs- und Wertfiltern (einschließlich Top/Bottom-Filtern) werden zunächst nur im Browser angewendet. **Persönliche Ansicht speichern** übernimmt die aktuelle Einstellung für den angemeldeten Nutzer. Lokale Filter gehören zur jeweiligen Achsendimension und sind keine `pivotFilters` für die DS-Abfrage. Spaltenbeschriftung, Formatierung und Matrix-Layout sind nicht persönlich editierbar. Falls ein Wertfilter eine Kennzahl verwendet, muss der Filter vor der Kennzahl entfernt werden.

Im Pivot-Listenreiter übernimmt **Persönliche Ansicht speichern** auch die mit
**Filter anwenden** übernommenen Vorfilter. Noch nicht angewendete Eingaben
werden nicht gespeichert. Beim Öffnen gelten die gespeicherten Werte bereits
für die erste DS-Abfrage. Ein bewusst geleertes Feld bleibt leer, statt erneut
den Vorgabewert zu übernehmen. Relative Datumsgrenzen werden als die konkret
angewendeten Daten gespeichert.

Zum Ausprobieren `configurator` in der November-Vorlage aktivieren, die Vorlage öffnen, eine Achse und einen lokalen Filter ändern, speichern und dieselbe Vorlage erneut öffnen. Die zentrale Vorlage und die Ansicht eines anderen Nutzers bleiben unverändert. Für diese Erweiterung ist keine SQL-Migration erforderlich; der Classic-Build muss aktualisiert werden.

## Optionaler Excel-Export (Classic)

In der JSON-Konfiguration der zentralen Vorlage `"exporter": true` ergänzen.
Die Option funktioniert mit und ohne Konfigurator. **Excel exportieren** lädt
das aktuell berechnete, gefilterte Pivot-Ergebnis als `<vorlagen-id>.xlsx`
herunter. Eingeklappte Gruppen werden nicht aufgeklappt. Die Datei enthält das
aggregierte Ergebnis, keine Rohdaten und keine native Excel-Pivot-Tabelle.
Der Download erfolgt lokal im Browser, ohne Upload. Unterstützt der Browser
den lokalen Download über Sencha nicht, erscheint ein Hinweis.

Zum Ausprobieren den Classic-Build aktualisieren, eine Vorlage mit aktivem
Export öffnen und die Werte in der XLSX mit dem Pivot vergleichen. Es ist
keine SQL-Migration nötig.

## Schaltflächen im DS

Wird das Pivot über `setDsPanel` mit der DS-Toolbar verbunden, übernehmen
**Speichern** und **Exportieren** dort die aktivierten Pivot-Aktionen.
**Speichern** speichert nur die persönliche Pivot-Ansicht, nicht den
DS-Datensatz. **Exportieren** lädt das Pivot-Ergebnis herunter, nicht die
DS-Rohdaten. Die jeweils ersetzte Schaltfläche im Pivot wird ausgeblendet.
Außerhalb des DS bleiben die eigenen Schaltflächen unverändert.
Die Integration benötigt DS ab Version `1.8.245` und einen neuen Classic-Build.

Ist der Pivot-Listenreiter aktiv, erscheinen auch **Filter anwenden** und
**Druckvorschau** als Trichter- und Druckersymbol in der DS-Toolbar, sofern
Vorfilter bzw. eine Pug-Druckvorlage konfiguriert sind.

## Installation

`./tm install-sql-ds-pivot-panel --client <mandant>` erneut ausführen, dann den Classic-Build mit `./tm compile --client <mandant>` aktualisieren.

## API

Der angemeldete Aufrufer verwendet `./ds-pivot-panel/user-view/<presetId>`:

| Methode | Verhalten |
| --- | --- |
| `GET` | Liefert `success: true` und `configuration` (Objekt oder `null`, wenn keine persönliche Ansicht gespeichert ist). |
| `PUT` | Ersetzt alle zuvor gespeicherten Overrides durch das gesendete JSON-Objekt (`Content-Type: application/json`, maximal 64 KiB). |
| `DELETE` | Entfernt die Overrides. Ein wiederholtes Löschen bleibt erfolgreich; das Panel öffnet wieder die zentrale Vorlage. |

Beispiel für einen Aufruf aus der Browserkonsole im angemeldeten Classic-Client:

```javascript
await Ext.Ajax.request({
    url: './ds-pivot-panel/user-view/ze-november-2026',
    method: 'PUT',
    jsonData: {
        leftAxis: [{ dataIndex: 'job_number' }],
        topAxis: [{ dataIndex: 'warengruppen_name' }]
    }
});
```

Anschließend die Vorlage neu öffnen. Für den Test der Benutzertrennung dieselbe Vorlage mit einem zweiten berechtigten Nutzer öffnen: Ohne eigene Overrides sieht er die zentrale Fassung. Zum Zurücksetzen denselben Endpunkt mit `DELETE` aufrufen.
