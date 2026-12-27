---
stage: verify
---

# 32: Doku: Berechtigungsprofile in Architektur, Rezept und Glossar

**What to build:** `docs/architecture.md`, das Rezept `docs/howto/agent-provider.md` und `GLOSSARY.md` nennen das Profilmodell und seine Abbildung im Aufrufkatalog.

**Type:** task

**Blocked by:** 29

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Rezept: ein neuer Anbieter trägt je Profil seine Abbildung in den Katalog ein, als Zeilen `ProfileEntry` am Weg (`CallPath.profiles`, kein Feld `profile` am `CallEntry`), und nennt, was das Protokoll davon prüft; die Folge einer Lockerung ist `profileLoosening` (`PROFILE_CONSEQUENCES`, Wörter unter `cliCalls.loosens`), kein `consequence` je Profil (Nutzerentscheidung 2026-12-23: die Doku folgt dem Code).
  - Prüfung: review · Rezept an einem Fake-Anbieter durchgegangen · manual
  - Beleg: commit · docs/howto/agent-provider.md „Berechtigungsprofile abbilden“ Schritte 2, 4, 5 und docs/architecture.md „Berechtigungsprofile“ nennen `ProfileEntry[]`, `CallPath.profiles`, `profileLoosening`, wie src/shared/cli-calls/profiles.ts und profile-loosening.ts · 2c058952d
- [x] `GLOSSARY.md` hat „Berechtigungsprofil“ und „Abbildung“; `research/profile-inventar.md` als Stand vor der Migration markiert; `docs/breaking-changes.md` nennt umbenannte Profile.
  - Prüfung: standard · Inhalt verglichen · manual
  - Beleg: commit · GLOSSARY.md Berechtigungsprofil und Abbildung; profile-inventar Kopfvermerk; breaking-changes.md Umbenennung · 1f8e288d3

## Comments
- 2026-12-22 (Umsetzung, Writer): `docs/howto/agent-provider.md` hat den Abschnitt „Berechtigungsprofile abbilden“ (Teilmenge je Weg, Tabelle `ProfileEntry[]`, Rolle je Zeile, was das Protokoll prüft, Folge beim Lockern, Aufzeichnung, gespeicherte Namen); `docs/architecture.md` den Absatz „Berechtigungsprofile“; `GLOSSARY.md` die Begriffe „Berechtigungsprofil“, „Abbildung“ und (als Bezug) „Aufrufkatalog“; `research/profile-inventar.md` ist als Stand vor der Migration markiert; `docs/breaking-changes.md` nennt die umbenannten Profile (`edit` zu `workspace`, `bypass` zu `full`) mit den Orten, an denen die alten Namen gelesen werden. Abweichungen von der Spec, wie der Code sie hat: Profile sind `ProfileEntry`-Zeilen am Weg (`CallPath.profiles`), kein Feld `profile` am `CallEntry`; ein Eintrag, den ein Profil setzt, hat im Weg die Rolle `call`; die Folge einer Lockerung ist `profileLoosening` mit fünf Texten unter `cliCalls.loosens`, kein `consequence` je Eintrag; `codex.chat` hält `approval` und `full` lesend. Rezept nicht an einem Fake-Anbieter durchgespielt, sondern gegen `profiles.ts`, `profile-overrides.ts` und die Aufzeichnungen geprüft.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 1f8e288d3. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 1 von 2; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 1: Abschnitt „Berechtigungsprofile abbilden“ in agent-provider.md und Absatz in architecture.md stehen; der Durchgang mit einem Ersatz-Anbieter fehlt (nur gegen profiles.ts geprüft).
  - Von Hand prüfen: Abweichungen aus dem Kommentar annehmen: Zeilen `ProfileEntry` am Weg statt `profile` am `CallEntry`, `profileLoosening` statt `consequence`.
- 2026-12-23 (Nutzerentscheidung, Orchestrator): Die Doku folgt dem Code: Zeilen der Profile am Weg (`ProfileEntry`, `CallPath.profiles`) und `profileLoosening` statt `profile` am Eintrag und `consequence` je Profil. Geprüft: `docs/howto/agent-provider.md`, `docs/architecture.md` und `GLOSSARY.md` nennen schon die Namen des Codes, keine Änderung nötig. Kriterium 1 umformuliert und abgehakt. Der geplante Durchgang mit einem Ersatz-Anbieter ist weiter nicht gemacht; er bleibt Handprüfung, das Ticket bleibt in der Prüfspalte. Die Spec (Abschnitte „Katalog“ und „Abbildung im Aufrufkatalog“) beschreibt noch `profile` und `consequence` am Eintrag; das ist durch diese Entscheidung überholt.
