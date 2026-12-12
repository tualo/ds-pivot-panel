# Schritt 3: Persönliche Pivot-Ansichten

## Entscheidungen

- Pro Mandant, angemeldetem Nutzer und zentraler Vorlage gibt es höchstens eine persönliche Ansicht. Der Server ermittelt den Nutzer und die Datenbank aus der Sitzung; der Aufrufer kann keinen anderen Besitzer angeben. Die Tabelle ist nicht als allgemeiner DS-Datenstamm registriert.
- Die zentrale Vorlage bleibt die Basis. Persönlich lassen sich nur `leftAxis`, `topAxis`, `aggregate` und `pivotFilters` überschreiben. Datenstamm, Sprache, Titel, Seitengröße und Zeilengrenze bleiben zentral vorgegeben. Fehlende Schlüssel erben die aktuelle Vorlage. Eine leere Achsen- oder Filterliste hebt die entsprechende zentrale Einstellung auf; die Kennzahlenliste darf nicht leer sein.
- Alle Zugriffe benötigen DS-Leserechte und passende Tabellenscopes für Vorlage und Datenstamm. Die privaten Änderungen erfordern kein Schreibrecht auf der zentralen Vorlage. Wird die Vorlage gelöscht, löscht der Fremdschlüssel auch ihre persönlichen Ansichten.
- Das Panel lädt die Overrides beim Öffnen mit `presetId` automatisch. Gibt es keine persönliche Ansicht, wird die zentrale Vorlage verwendet. Schlägt das Laden der persönlichen Ansicht fehl oder ist die API-Antwort ungültig, öffnet das Panel ebenfalls die zentrale Vorlage und protokolliert eine Warnung in der Browserkonsole. Fehler beim Laden der zentralen Vorlage oder der Quelldaten werden weiterhin angezeigt. Direkt konfigurierte Panels ohne `presetId` bleiben unverändert.

## Optionaler Classic-Konfigurator

In der JSON-Konfiguration der zentralen Vorlage `"configurator": true` ergänzen. Der Konfigurator wird beim Öffnen der Vorlage direkt angezeigt. Ohne diese Option gibt es weder Konfigurator noch Speichern-Button; vorhandene persönliche Einstellungen werden weiterhin geladen.

Die deutschen Texte des Panels und der Sencha-Pivot-Oberfläche stehen in
[De.js](../src/js/classic/locale/De.js) und werden im Classic-Build automatisch
geladen. Allgemeine Ext-JS-Texte (z. B. „Abbrechen“) kommen weiterhin aus
dem deutschen Ext-Locale. Vorlagentitel, Spaltenbeschriftungen und Datenwerte
werden unverändert aus dem Datenstamm übernommen.

Zur Auswahl stehen aktive DS-Listenspalten mit DS-Modellfeld und lesbaren Daten. Nur bei aktiviertem Konfigurator werden auch die verfügbaren, noch nicht in einer Achse verwendeten Spalten angefordert. Die Zeilengrenze und die geltenden DS-Lesefilter ändern sich dadurch nicht.

Änderungen an Achsen, Kennzahlen und lokalen Beschriftungs- und Wertfiltern (einschließlich Top/Bottom-Filtern) werden zunächst nur im Browser angewendet. **Persönliche Ansicht speichern** übernimmt die aktuelle Einstellung für den angemeldeten Nutzer. Lokale Filter gehören zur jeweiligen Achsendimension und sind keine `pivotFilters` für die DS-Abfrage. Spaltenbeschriftung, Formatierung und Matrix-Layout sind nicht persönlich editierbar. Falls ein Wertfilter eine Kennzahl verwendet, muss der Filter vor der Kennzahl entfernt werden.

Zum Ausprobieren `configurator` in der November-Vorlage aktivieren, die Vorlage öffnen, eine Achse und einen lokalen Filter ändern, speichern und dieselbe Vorlage erneut öffnen. Die zentrale Vorlage und die Ansicht eines anderen Nutzers bleiben unverändert. Für diese Erweiterung ist keine SQL-Migration erforderlich; der Classic-Build muss aktualisiert werden.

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
