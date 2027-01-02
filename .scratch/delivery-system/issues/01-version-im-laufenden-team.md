---
stage: verify
---

# 01: Version des Delivery Systems im laufenden Team zeigen

**What to build:** Kanal und Team-Skill nennen die Version aus `.minimap/delivery-system.md`, und eine Session mit einem älteren Kanal-Befehl erfährt es beim Lesen.

**Type:** task

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md) · Entscheidungen D1, D4

**Anlass:** Am 28.12. bekam der Kanal `koordination` beim Eintragen einer Rolle einen neuen Befehl (`8896b77baf` statt `955bbb9687`), Startprompt und Branch stimmen überein. Sessions, die sich vorher angemeldet hatten, benutzen aber den alten weiter und erfahren es nicht. Weder `kanal.json` noch Aufträge tragen eine Version.

**Wo:** `.claude/skills/session-channel/` (`channel.mjs`, Vorlagen), `.claude/skills/product-team/` (`team.mjs`, `templates/AUFTRAG.md`), Tests `tests/unit/scripts/session-channel.platform.test.ts` und `product-team.platform.test.ts`.

**Grenzen:** Kein Zwang zum Umstieg und kein Nachladen von selbst: Ein neuer Befehl kommt weiter nur über den geprüften Startprompt des Nutzers. Ein Kanal ohne Version läuft weiter.

## Abnahmekriterien

- [x] `einrichten` und `erweitern` schreiben die Version in `kanal.json`; fehlt `.minimap/delivery-system.md`, bleibt das Feld weg und der Befehl läuft.
  - Prüfung: standard · Test mit und ohne Datei · manual
  - Beleg: test · `tests/unit/scripts/session-channel.platform.test.ts`, 2.3 im Kanal; ohne Datei fehlt das Feld, auch beim Erweitern · c546907a
- [x] `anmelden` und `lesen` nennen die Version des Kanals in einer Zeile.
  - Prüfung: standard · Test der Ausgabe · manual
  - Beleg: test · `tests/unit/scripts/session-channel.platform.test.ts`, Anmelden und Lesen nennen „Delivery System, Version 2.3“ · c546907a
- [x] Weicht der eigene Befehl von dem auf dem Branch ab, sagt `lesen` das in einem Satz und nennt den Startprompt als Weg.
  - Prüfung: review · Test mit zwei Fassungen des Befehls · manual
  - Beleg: test · `tests/unit/scripts/session-channel.platform.test.ts`, geänderter Befehl auf dem Branch: Hinweis; mit dem passenden Befehl keiner · c546907a
- [x] Jeder Auftrag aus `product-team` nennt die Version.
  - Prüfung: standard · Test der erzeugten Aufträge · manual
  - Beleg: test · `tests/unit/scripts/product-team.platform.test.ts`, der Auftrag nennt die Version aus `.minimap/delivery-system.md` · c546907a
- [x] Ein Kanal, der ohne Version angelegt wurde, lässt sich weiter lesen und beschreiben.
  - Prüfung: critical · Test mit einer `kanal.json` von heute · manual
  - Beleg: test · `tests/unit/scripts/session-channel.platform.test.ts`, Kanal ohne `version`: anmelden, lesen und senden laufen · c546907a

## Comments

- 2026-12-28: Gebaut vom Product Owner des Delivery Systems, der Nutzer hat es erlaubt. Die drei neuen Tests zur Version sind ohne die Umsetzung rot. Unabhängige Prüfung steht aus.
- Der Kanal-Befehl liest die Version, der Team-Skill fragt ihn mit `version` danach; so steht die Leseregel nur einmal.
- Beim Gegenlesen ergänzt: Was auf dem Branch als Version steht, wird nur gezeigt, wenn es wie eine aussieht. Sonst ließe sich damit eine Nachricht vortäuschen.
- Erst Sessions mit dem neuen Befehl bekommen den Hinweis. Wer heute einen älteren hat, erfährt es dadurch noch nicht; dafür braucht es einmal den neuen Startprompt.
- Nicht geprüft: Windows und macOS.
