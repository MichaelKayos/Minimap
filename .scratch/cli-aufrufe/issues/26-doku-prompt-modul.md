---
stage: verify
---

# 26: Doku: Prompt-Modul in Architektur und Rezept

**What to build:** `docs/architecture.md` nennt `src/shared/prompts/` und `src/main/prompts/` als den einen Weg zu jedem Text an ein Modell; ein Rezept sagt, wie ein Prompttext oder ein Weg dazukommt.

**Type:** task

**Blocked by:** 16, 17, 18, 19, 20, 21, 22, 23

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Architektur: Zeilen unter „Schichten und Ordner“ und „Was wohin gehört“; Adapter bauen keinen Wortlaut.
  - Prüfung: standard · Inhalt mit dem Code verglichen · manual
  - Beleg: commit · docs/architecture.md Schichten und Ordner, „Jeder Text an ein Modell“ · 425ca32fc
- [x] Rezept `docs/howto/prompttext.md`: Kennung, de und en, Platzhalter und gesperrte Teile, wörtlicher Test, Grenze im Schutzsatz; die Regeln des Schutzsatzes stehen im Kodierer je Anbieter (`GuardRules`), das Rezept verweist dorthin, keine Tafel der Wege (Nutzerentscheidung 2026-12-23); das Rezept `agent-provider.md` verweist für den Kodierer darauf.
  - Prüfung: review · Rezept an einem neuen Text durchgegangen · manual
  - Beleg: commit · docs/howto/prompttext.md Schritt 7 (Regeln im Kodierer, nicht in einer Tafel der Wege), docs/architecture.md „Jeder Text an ein Modell“, docs/howto/agent-provider.md Schritt 2 verweist auf prompttext.md · 2c058952d
- [x] `research/prompt-inventar.md` als Stand vor der Migration markiert; `docs/breaking-changes.md` nennt `prompts.json` und die geänderten Wortlaute.
  - Prüfung: standard · Inhalt verglichen · manual
  - Beleg: commit · research/prompt-inventar.md Kopfvermerk; docs/breaking-changes.md Eintrag prompts.json · 425ca32fc

## Comments
- 2026-12-22 (Umsetzung, Writer): `docs/architecture.md` hat die Zeilen für `src/shared/prompts/` und `src/main/prompts/` und den Absatz „Jeder Text an ein Modell“; das neue Rezept `docs/howto/prompttext.md` (in `docs/howto/README.md` verlinkt) führt durch Kennung, de und en, Platzhalter und gesperrte Teile, wörtlichen Test, Grenze im Schutzsatz und Kodierer, `agent-provider.md` verweist dafür darauf. `research/prompt-inventar.md` ist als Stand vor der Migration markiert; `docs/breaking-changes.md` nennt `prompts.json` und sechs geänderte Wortlaute (aus den Kommentaren von 13, 16 bis 22 und den Aufzeichnungen). Abweichungen von der Spec: Die Regeln des Schutzsatzes stehen im Kodierer, nicht in einer Tafel der Wege; „Adapter bauen keinen Wortlaut“ ist hier Stand des Codes (kein fester Satz mehr inline), ein Test, der es erzwingt, fehlt; `TemplateUseId` hat kein `use` für Prompttexte (Vorlagenvariablen in Prompttexten laufen über `templateVariables` des Eintrags). Rezept nicht an einem neuen Text durchgespielt, nur gegen `mail.summary`, `studio.interview` und die Tests geprüft.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 425ca32fc. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 2 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 2: Rezept `docs/howto/prompttext.md` mit Verweis aus agent-provider.md steht; der Durchgang an einem neuen Text fehlt (nur an mail.summary und studio.interview geprüft).
  - Von Hand prüfen: einen Probetext nach dem Rezept anlegen; Abweichung annehmen: die Regeln des Schutzes stehen im Kodierer, nicht in einer Tafel der Wege.
- 2026-12-23 (Nutzerentscheidung, Orchestrator): Abweichung angenommen: keine Tafel, welche Regel des Schutzsatzes auf welchem Weg gilt; die Regeln stehen im Kodierer je Anbieter, die Doku verweist dorthin (geprüft: `prompttext.md` Schritt 7, `architecture.md`). Kriterium 2 umformuliert und abgehakt. Der geplante Durchgang an einem neuen Text ist weiter nicht gemacht; er bleibt Handprüfung, das Ticket bleibt in der Prüfspalte.
