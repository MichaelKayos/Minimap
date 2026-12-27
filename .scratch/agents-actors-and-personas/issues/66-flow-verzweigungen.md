# 66: Eigene Verzweigungen im Flow modellieren, prüfen und durchspielen

**What to build:** Können Beteiligte einen fehlenden Weg selbst ergänzen, den Agenten um eine Gesamtprüfung bitten und den Vorschlag vor der Freigabe erproben?

**Type:** prototype

**Status:** needs-info

[User-Flow-Ansichten](65-user-flow-ansichten.md) · [Browserprobe](../../design-studio/prototype/produktstudio-gesamt/README.md#eigene-verzweigungen) · [I33 und I34](../spec.md)

## Abnahmekriterien

- [ ] Am Knoten eine Entscheidung anlegen und weitere benannte Ausgänge ergänzen. Ein Klick auf die Bedingung erlaubt Ändern und Entfernen.
- [ ] Neue Schritte, bestehende Ziele, Enden und Rücksprünge im selben Diagramm verbinden. Wiederkehrende Ziele sind als Verweise erkennbar. Doppelte Bedingungen und Schleifen ohne erreichbares Ende verhindern.
- [ ] Auf Wunsch den gesamten erreichbaren Flow prüfen. Für jeden Befund die Stelle, die Begründung und einen konkreten Weg anbieten. Im Chat nachfragen und das Ziel ändern können.
- [ ] Original und Vorschau vergleichen, ab der Entscheidung testen und zurückkehren. Verwerfen lässt das Original unverändert. Übernehmen legt eine neue Version mit allen Wegen an.
- [ ] Eine abgeleitete Variante behält die Verzweigungen. Frühere Versionen bleiben erreichbar.

## Offene Entscheidungen vor der App-Umsetzung

- Was geschieht mit einem Teilbaum, wenn der letzte eingehende Weg entfernt wird?
- Welche Eingaben und Systemzustände bleiben bei einem Rücksprung erhalten?
- Wie werden Vorschläge bei parallelen Änderungen an referenzierten Schritten neu geprüft?

## Comments

17.12.2026 · Der gemeinsame Clickdummy verwendet für die Gesamtprüfung lokale Regeln und für die Diskussion den nativen Chat mit simulierten Antworten. Die Browserprobe umfasst einen Rücksprung aus dem Chat, den Variantenwechsel und das erneute Öffnen am Feature. Die produktive Modellanbindung und dauerhafte Projektablage bleiben offen.

17.12.2026 · [Drei unabhängige Impeccable-Prüfungen](../research/user-flow-editor-review.md) im [gemeinsamen Clickdummy](../../design-studio/prototype/produktstudio-gesamt/README.md#eigene-verzweigungen). Die erste Designbewertung ergab 25/40 Punkte vor der Überarbeitung. Die Detailansicht hält den gewählten Weg lesbar. „Übersicht“ passt alle Wege ein. Der Haupttest beginnt an der geänderten Entscheidung. Der gesamte Ablauf lässt sich zusätzlich ab dem ersten Schritt testen. Beide Tests verwenden die angezeigte Fassung. Ein eigener Browser-Test deckt die Umleitung zweier Ausgänge zum selben Ziel und die Versionsliste ab.
