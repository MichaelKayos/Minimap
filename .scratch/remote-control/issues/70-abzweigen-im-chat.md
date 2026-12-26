---
stage: verify
---

# 70: Abzweigen neben Senden

**What to build:** Die Nachricht im Eingabefeld beginnt einen eigenen Chat, auch ab einer früheren Antwort.

**Type:** task

**Blocked by:** 67

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 71

**Anforderungen:** A1

Vorlage: [Clickdummy](../prototype/gabeln/README.md)

## Abnahmekriterien

- [x] „Abzweigen“ steht neben „Senden“, auch im Lauf, und öffnet den neuen Chat; der Text bleibt bei einem Fehler stehen.
  - Prüfung: standard · Komponententest · manual
- [x] An jeder fertigen Antwort lässt sich abzweigen; das Eingabefeld nennt die Stelle und lässt sich zurücksetzen.
  - Prüfung: standard · Komponententest · manual
- [x] Zweige stehen im Verlauf, wo sie entstanden; im Zweig führt eine Zeile zum Ursprung.
  - Prüfung: standard · Komponententest · manual
- [x] Ohne das Recht zu starten fehlt der Knopf.
  - Prüfung: standard · Komponententest · manual

## Comments

- 26.12.2026: Gebaut, unabhängig geprüft und nachgebessert, `Entwurf grün` für `4009281914` ([Lauf 51875529858](https://github.com/MichaelKayos/Minimap/actions/runs/51875529858)). Von Hand am iPhone noch nicht geprüft.
