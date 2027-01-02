---
stage: verify
---

# 02: Der Kanal weckt nur, wenn jemand etwas tun muss

**What to build:** `warten` endet bei Fragen, Aufträgen, Antworten und Lieferungen; reine Informationen zeigt es beim nächsten Lesen gesammelt.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md) · Entscheidungen D6

**Anlass:** Am 28.12. lagen nach knapp vier Stunden 248 Nachrichten im Kanal, 122 davon Informationen. Rechnet man je Empfänger, waren es höchstens 374 Zustellungen, davon 232 Informationen. Heute beendet jede davon das Warten und weckt eine Session, die dafür Kontingent verbraucht. Wie viele Sessions tatsächlich gerade warteten, ist nicht gemessen.

**Wo:** `.claude/skills/session-channel/channel.mjs` (`wait`, `show`), `templates/REGELN.md`, `SKILL.md`; in `product-team` die Rollenvorlage der Inbox, die auf `warten` baut.

**Grenzen:** Keine Nachricht geht verloren oder gilt ungelesen als gelesen. Der Absender braucht keine neue Art und keine Dringlichkeit; dringend ist, was als Frage kommt.

**Woran wir die Wirkung sehen:** Der Agile Coach vergleicht nach drei Arbeitstagen, wie oft `warten` je Rolle endete und wie viele Nachrichten dabei kamen.

## Abnahmekriterien

- [x] Kommt nur eine Information, wartet `warten` weiter; kommt danach eine Frage, zeigt es beide.
  - Prüfung: review · Test mit beiden Reihenfolgen · manual
  - Beleg: test · `tests/unit/scripts/session-channel.platform.test.ts`, zwei Infos wecken nicht, mit der Frage danach kommt alles · 96c89cac
- [x] Frage, Auftrag, Antwort und Lieferung an die eigene Rolle beenden `warten` wie bisher.
  - Prüfung: critical · Test je Art · manual
  - Beleg: test · `tests/unit/scripts/session-channel.platform.test.ts`, je Art einmal · 96c89cac
- [x] Endet `warten` mit der Frist und liegen Informationen vor, nennt es ihre Zahl und den Befehl zum Lesen; sie gelten weiter als ungelesen.
  - Prüfung: critical · Test: danach zeigt `lesen` sie · manual
  - Beleg: test · `tests/unit/scripts/session-channel.platform.test.ts`, „Ungelesene Infos: 2“, danach zeigt `lesen` sie · 96c89cac
- [x] Mit `--alles` endet `warten` auch bei Informationen.
  - Prüfung: standard · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel.platform.test.ts`, `--alles` endet bei einer Info · 96c89cac
- [x] REGELN.md und SKILL.md sagen in je einem Satz, was weckt und was nicht.
  - Prüfung: review · Lesen beider Dateien · manual
  - Beleg: commit · Regel 2 in REGELN.md, Abschnitt 3 in SKILL.md · 96c89cac

## Comments

- 2026-12-28: Gebaut vom Product Owner des Delivery Systems, der Nutzer hat es erlaubt. Die Tests zu Infos sind ohne die Umsetzung rot; der Test zu den vier weckenden Arten sichert das bisherige Verhalten. Unabhängige Prüfung steht aus.
- Folge für Absender: Wer will, dass jemand gleich handelt, schickt eine Frage. Das steht jetzt in den Regeln.
- Am Prompt und an der Vorlage der Aufträge ist je ein Halbsatz geändert. Die Rolle der Inbox brauchte keine Änderung.
- Mit diesem Inkrement steigt die Version auf 1.1.
- Nicht geprüft: Windows, macOS und die Wirkung im Betrieb. Die misst der Agile Coach nach drei Arbeitstagen.
- 2026-12-28, unabhängige Prüfung über den Delivery Manager: A und B frei, vor dem Umstieg ein P2 und drei P3. Behoben:
  - P2: `prompt` erzeugt den Startprompt aus dem Skill und lehnt ab, wenn Befehl oder Prompt auf dem Branch nicht dazu passen; die abgelegte Kopie gibt keinen mehr aus. Namen und Aufgaben der Rollen kommen weiter vom Branch, darum verlangt SKILL.md, sie vor dem Weitergeben zu lesen.
  - P3: Der Hinweis auf einen anderen Befehl nennt beide Richtungen. Regeln, Skill und Umstieg sagen, was als Auftrag oder Antwort zu schicken ist, weil eine Info niemanden weckt. Ein nicht setzbares Lesezeichen: siehe nächste Runde.
  - Die Tests zur Version stehen seitdem in `tests/unit/scripts/session-channel-version.platform.test.ts`, die gemeinsamen Hilfen in `session-channel.testutil.ts`: Eine Datei war über der Zeilengrenze.
- 2026-12-28, Nachprüfung über den Delivery Manager: A und B frei für `delivery-system/v1`, vor dem Umstieg drei P2. Behoben:
  - Vorhaben, Namen und Aufgaben sind eine Zeile Text ohne Backticks und Marken, höchstens 500 Zeichen; `einrichten`, `erweitern` und `prompt` lehnen anderes ab. So kann ein Text vom Branch keinen eigenen Schritt im Startprompt vortäuschen.
  - Scheitert das Lesezeichen, zeigen `anmelden`, `lesen` und `warten` die Nachrichten einmal und enden mit 2. `warten` versucht es nicht von selbst weiter und rät vom Neustart ab; das verhindert eine Schleife, die Kontingent kostet.
