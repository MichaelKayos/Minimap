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

- [ ] Ein zunächst fehlschlagender Test belegt, dass A → B und A → B → A keinen alten Paste und keinen Fokussprung auslösen.
- [ ] Paste im unveränderten aktiven Feld, Typeahead, Ctrl+C, Shift+Enter, IME und Modaleingaben behalten ihr bestehendes Verhalten.
- [ ] Unmount, neuer Scope und spätes Attach können kein fremdes oder früheres Fokusziel übernehmen.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P1.3 Nr. 1–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 2 (73d532db), Prüfung am Ende.
