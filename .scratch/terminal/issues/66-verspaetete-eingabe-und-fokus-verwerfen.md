---
stage: build
---

# 66: Verspätete Terminal-Eingabe und Fokuswünsche verwerfen

**What to build:** Verzögertes Einfügen oder ein alter Fokus-Callback kann nach einem Feldwechsel die frühere Terminalansicht treffen.

**Type:** bug

**Status:** ready-for-agent

Priorität P1. [Bestätigter Plan](../../terminal/research/terminal-session-p1-bedienung.md).

## Was passiert

Verzögertes Einfügen oder ein alter Fokus-Callback kann nach einem Feldwechsel die frühere Terminalansicht treffen.

## Was passieren sollte

Die Aktion gehört zum ursprünglichen aktuellen Eingabe- und Fokuswunsch. Ein Wechsel macht ihn ungültig.

## Schritte zum Nachstellen

Clipboard-Lesen verzögern, von Terminal A nach B wechseln, optional nach A zurückkehren und erst dann den Clipboard-Inhalt freigeben.

## Entwurf

Bestehende Renderer-Stores und xterm-Bindung verwenden. Benutzerabsicht, Mount und aktuelle Verbindung getrennt prüfen. Terminal-Protokollantworten behalten ihren dafür vorgesehenen Weg. Auch frühes Einfügen vor dem ersten Terminalbild und verspäteten Start berücksichtigen.

## Abnahmekriterien

- [x] Ein zunächst fehlschlagender Test belegt, dass A → B und A → B → A keinen alten Paste und keinen Fokussprung auslösen.
- [ ] Paste im unveränderten aktiven Feld, Typeahead, Ctrl+C, Shift+Enter, IME und Modaleingaben behalten ihr bestehendes Verhalten.
- [x] Unmount, neuer Scope und spätes Attach können kein fremdes oder früheres Fokusziel übernehmen.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P1.3 Nr. 1–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 2 (73d532db), Prüfung am Ende.

- 2026-12-11, Geprüfter Stand f55ad96f. npm run check bestanden (7.940 Tests, 31 plattformabhängig übersprungen). quality:change gegen 10cf78cf ohne neue Befunde. Fake Electron 173/190 bestanden. Dieselben 17 Fehlschläge wurden auf der unveränderten Basis reproduziert. Veraltetes Einfügen, Aufbau, erneutes Anhängen, Fensterwahl und die eigene Fokusänderung beim letzten Vorwärtsschritt sind geprüft. Native IME-, AltGr- und Layout-Kürzelläufe bleiben offen.

- 2026-12-11, Windows-x64-Paket `4b0781fb`: Die Umbenennung behielt ein aktives Texteingabefeld, verarbeitete den nativen Buchstaben und unterdrückte das Shell-Kürzel bei offenem Dialog. Esc schloss den Umbenennungsdialog im automatisierten Lauf nicht. Im späteren Lauf verhinderte der Vordergrundschutz die Tasten für Paste, Ctrl+C, Shift+Enter und AltGr, weil Windows ein anderes Programm im Vordergrund hielt. IME war in den gefundenen Layouts nicht verfügbar. Teilbefunde in `artifacts/windows-acceptance-4b0781fb/native-ui-stock.log` und `native-ui-final.log`; das gemischte Abnahmekriterium bleibt offen.
