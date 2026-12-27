---
stage: verify
references:
  - .scratch/app-rahmen/specs/einstellungen-neu.md
  - .scratch/app-rahmen/prototype/einstellungen-neu/README.md
---

# 85: Einstellungen: Allgemein und Dokumente in Zeilen

**What to build:** Die Abschnitte Allgemein und Dokumente in der Zeilenform. Allgemein: Sprache, Fenster schließen, Automatisch speichern, Unterüberschrift „Ribbon“ mit Reihenfolge (nach oben, nach unten) und Sichtbarkeit je Bereich, „Ausgeblendet“ als Wort, und „Austausch und globale Vorlagen“ der Inbox mit „Alle Ordner“. Dokumente: Lesedarstellung mit „Zurücksetzen“ und danach einige Sekunden „Zurückgesetzt · Rückgängig“, Lokale Historie ohne „Übernehmen“ (Zahlen gelten beim Verlassen, wenn gültig), Freigaben externer Bilder natürlich sortiert; Geltung an den Unterüberschriften.

**Type:** task

**Blocked by:** 84

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 2, 4, 10, 14, 16. Entwürfe: `AbschnittAllgemein.vue`, `AbschnittDokumente.vue`. Ribbon-Reihenfolge über `placeArea` (`frame/ribbon-order.ts`) und die Sichtbarkeit wie heute; die Zustände „Fenster schließen“ und „Kein Tray“ wie im Entwurf.

**Gemeinsame Dateien gehören 84:** Register, Filterindex, gemeinsames CSS und Katalog der Seite nur ergänzen, nicht umbauen; die eigene Abschnittskomponente als neue Datei, in der Zuordnung nur die eigene Zeile tauschen. Löscht `SettingsGeneral.vue` und `SettingsDocuments.vue`, sobald nichts mehr sie nutzt.

## Abnahmekriterien

- [x] Allgemein zeigt Sprache, Fenster schließen (ohne Tray „Kein Tray“, Option gesperrt), Automatisch speichern; jede Änderung gilt sofort und folgt dem Menü (Unit-Test)
- [x] Ribbon: nach oben und nach unten setzen `ribbonOrder` wie Ziehen im Ribbon; der Haken blendet aus, ein ausgeblendeter Bereich sagt „Ausgeblendet“ und hat gesperrte Pfeile (Unit-Test)
- [x] „Austausch und globale Vorlagen“ steht in Allgemein mit „Alle Ordner“ und ist aus der Inbox entfernt (Unit-Test)
- [x] Dokumente: „Lesedarstellung zurücksetzen“ setzt die Vorgaben, danach „Zurückgesetzt“ und „Rückgängig“ für einige Sekunden; Rückgängig stellt den Stand davor her (Unit-Test)
- [x] Lokale Historie ohne „Übernehmen“; ein ungültiger Wert wird nicht geschrieben und nennt den Bereich (Unit-Test)
- [x] Bildfreigaben des geöffneten Ordners natürlich sortiert (bilder-2 vor bilder-10); „Dieser Ordner“ an ihrer Unterüberschrift, „Alle Ordner“ an Lesedarstellung und Historie (Unit-Test)
- [x] Texte aus dem Katalog de und en
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün

## Comments

- 2026-12-19: Gebaut in Welle 2, Prüfung am Ende. Commits 39bef2e96, fd689305a, 7ea70d0d9, e2f7d1a75, 72bfc689c, 95ba0163b (Merge ad3584177). Abweichungen: Austausch ausgeblendet, solange die Inbox-Erweiterung nicht läuft; InboxExchange als Zeilen umgebaut; E2E „Die Leiste anpassen“ um Schritt 6 erweitert.

- 2026-12-19: CI grün auf 368087cbf (PR #121, alle Jobs). Review (Spec, Integration, Standards) ohne P0; P1 und P2 behoben. Offen von Hand: nichts außer Sichtprüfung der Seite.
