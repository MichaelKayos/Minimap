---
stage: verify
---

# 24: Interaktionen sicher exportieren

**What to build:** Exportiere einen geprüften Stand lokal in vier Formaten. Prüfe Ausgabedaten auf private Inhalte, Berechtigungen und unveränderte Zieldateien nach Abbruch.

**Type:** task

**Blocked by:** 23, 29, 31

**Status:** needs-triage

Plan: [Q35, Q40, E2–3, Q81](../specs/entscheidungen.md) · [Auftrag 24](../specs/uebergabe.md#auftrag-24) · [Rechte und Isolation](../specs/sicherheit.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] HTML, PDF, PNG und JSON geben den gewählten Stand wieder. Projekte erhalten Dateien nur nach explizitem Export.
- [x] Tests belegen, dass keine aktiven SDK-Zugänge oder Rechte exportiert werden. Aktive Inhalte sind gekennzeichnet.
- [x] Abbruch lässt bestehende Dateien unverändert. Offline-Grenzen werden vorab benannt.
- [x] PDF, HTML und JSON verwenden denselben Berichtsstand. Private Quizantworten und Lösungsschlüssel werden ohne ausdrückliche Auswahl nicht exportiert.

## Comments

- Gesamtreview (I16), bewusster Ausschluss: Bestätigte Aufträge (`request`-Ereignisse wie `architecture_order`, `report_ticket`, `quiz_objection`) gehen nicht in den Export, auch nicht mit „Antworten“. Ein eigener wählbarer Teil bräuchte einen neuen Pflichtschlüssel in `exportSelectionSchema` und damit einen geänderten Exportvertrag, Auswahl und Katalog; der Export bleibt bei Antworten, Lösungsschlüssel und Quizversuchen. Vermerkt im Kopf von `src/shared/interactions/export/document.ts`.

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: (1) `tests/unit/main/interaction-frame/export.test.ts` („schreibt JSON und HTML aus demselben Stand und stellt PDF und PNG aus genau diesem HTML dar“, „exportiert eine frühere Fassung aus dem Verlauf“), Datei nur über den Speicherdialog (`tests/unit/main/ipc/routes/interaction-export.test.ts`), E2E `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/entscheidung-exportieren.e2e.mjs` (I19). (2) `export.test.ts` („nimmt in keinem Format Session, Umgebung, Checkpoint des Gastes, Lösung oder Versuch mit“, „kennzeichnet aktiven Inhalt …“), `tests/unit/shared/interactions/export/document.test.ts` („lässt Besitzer, Session, Pfade, requestKeys und Zustellstand weg“), `export/html.test.ts` (CSP, kein Skript). (3) `export.test.ts` („schreibt nichts, wenn der Dialog abgebrochen wird“), `tests/unit/main/adapters/node-files/export-file.test.ts` (bestehende Datei bleibt bei gescheitertem Ersetzen), E2E Abbrechen lässt die Datei unverändert; Grenzen ohne App vorab in `InteractionExport.test.ts` und `html.test.ts`. (4) `export.test.ts` („trägt bei einem Bericht in JSON, HTML, PDF und PNG dieselbe Revision und dieselben Befunde“, „nimmt Versuche und Schlüssel nur mit, wenn sie ausdrücklich gewählt sind“), `document.test.ts` (B10: Bewertung je Aufgabe nur mit Schlüssel und Versuchen). Abweichungen und Entscheidungen: bestätigte Aufträge bewusst nicht im Export (I16, Eintrag oben); Export meldet `denied` und `too_large`, PDF/PNG aus Temp-Datei statt `data:`-URL (I17, I18, B32); HTML-Grenze 32 MiB selbst gewählt; Endung wird angehängt, wenn das Ziel sie nicht hat (I20). Offen ohne eigenes Kriterium: Eine angehängte Endung kann eine vorhandene Datei ohne Bestätigung im Dialog ersetzen (I20, Entscheidung des Nutzers); der PNG-Export ist nicht live in der App geprüft (I18, `npm run live`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
