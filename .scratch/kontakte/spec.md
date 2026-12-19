---
title: "Kontakte"
description: "Menschen und Agenten eines Projekts als Markdown-Kontakte in .minimap/contacts/, eingebunden in die Inbox, mit dem eigenen Profil als Kontakt."
epic: "agentic-development"
---

# Kontakte

Ein Projekt kennt seine Beteiligten: wer mitarbeitet, in welcher Rolle, wie man ihn erreicht und welcher Agent zu wem gehört. Heute kennt die [Agent Inbox](../agent-inbox/spec.md) nur Agentenprofile und einen einzigen Menschen, `human:owner`. Kontakte machen daraus ein Adressbuch des Projekts: eine Markdown-Datei mit Frontmatter je Kontakt unter `.minimap/contacts/`, versioniert mit dem Projekt. Wer Minimap nutzt, pflegt in der App ein kleines eigenes Profil und legt es mit einem Klick als Kontakt im Projekt an. So erscheint jedes Projektmitglied, das mit Minimap arbeitet, mit Namen in der Inbox und lässt sich mit seinen Agenten verknüpfen.

**Stand am 19. Dezember 2026.** Neun Entscheidungen des Nutzers (E1–E9), der Rest sind Vorschläge (V1–V13) und Fragen aus dem Clickdummy [01](issues/01-clickdummy-kontakte.md). Erst werden die Anforderungen geklärt, gebaut wird danach; Probebauten von 02 und 04 liegen auf `feature/kontakte-02` und `feature/kontakte-04` und gelten nicht als abgenommen.

## Entscheidungen des Nutzers (2026-12-19)

- **E1 Umfang:** V1 ist ein Adressbuch mit Anzeige und Adressierung in der Inbox: Kontakte sind Absender und Empfänger (`human:<id>` statt nur `human:owner`). Minimap überträgt nichts zwischen Rechnern.
- **E2 Verweis per ID:** Ein Kontakt verweist auf ein [Agentenprofil](../agent-inbox/spec.md) (`agent: <id>`) und später auf einen [Akteur](../agents-actors-and-personas/spec.md) (`actor: <id>`). Das Agentenprofil bleibt die Quelle für Anbieter, Rechte, Empfänger und Laufzeit; nichts wird zusammengelegt oder migriert.
- **E3 Eigener Bereich:** `.scratch/kontakte/`, Epic „Agentic Development“, verlinkt mit der Agent Inbox.
- **E4 Nur auf Klick:** Das eigene Profil lebt in der App; „Als Kontakt im Projekt anlegen“ schreibt die Datei erst nach dem Klick, nie automatisch beim Öffnen.
- **E5 Menschen als Empfänger:** Personenkontakte sind Empfänger, auch wenn die Nachricht den Rechner nicht verlässt; V1 hält damit Zuständigkeiten fest (V6).
- **E6 Ein Agent je Person:** Eine Person ist mit höchstens einem Agenten verbunden (`agent:` ist ein Wert, keine Liste).
- **E7 Mein Profil als eigener Abschnitt:** „Mein Profil“ ist eine eigene Gruppe in der Einstellungsnavigation, nicht Teil von „Allgemein“.
- **E8 Offen bis zur Antwort:** Eine Zustellung an einen Menschen bleibt *offen*, bis dieser Mensch im Chat antwortet; seine erste Nachricht nach der Zustellung schließt sie. Kein eigener Knopf „Erledigt“.
- **E9 Probleme als leise Zeile:** Kontakte mit Zustand *fehlerhaft*, *verwaist* oder *doppelt* bleiben an ihrem Platz (Ich-Kontakt zuerst, dann alphabetisch). Über der Liste steht eine leise Zeile wie „2 fehlerhaft · 1 verwaist“, die als Filter wirkt; ohne Probleme keine Zeile.

## Vorschläge

- **V1 Ablage:** ein Kontakt je Datei `.minimap/contacts/<id>.md`, Markdown mit Frontmatter, Dateiname gleich ID. Die Dateien gehören zum Projekt und werden mit Git geteilt. Minimap ändert `.gitignore` nicht.
- **V2 Format:** siehe [Format](#format). Unbekannte Felder und der Text bleiben beim Schreiben erhalten. Ungültige Felder fallen auf Vorgaben zurück; eine unlesbare Datei erscheint mit dem Zustand *fehlerhaft* und ihrem Grund, nie still verworfen.
- **V3 Keine Rechte:** Ein Kontakt gewährt nichts. Er erweitert weder `allowed_targets` noch `capability_profile`, macht keinen Absender vertrauenswürdig und startet keinen Turn. Es gilt der [Inbox-Vertrag](../agent-inbox/specs/inbox-v2-vertrag.md): kein vom Client gewählter Absender, unbekannte Identitäten starten nichts.
- **V4 Adressen:** Ein Personenkontakt hat die Adresse `human:<id>`, ein Agentenkontakt die seines Profils `agent:<profil-id>`. `participantSchema` gilt unverändert.
- **V5 Ich-Kontakt:** Welcher Kontakt der Nutzer selbst ist, entscheidet nur dieser Rechner: eine Zuordnung je Umgebung in den App-Daten, nicht im Repository. Mit Zuordnung schreibt die Inbox neue Nachrichten des Nutzers als `from: human:<eigene-id>`; `human:owner` bleibt als Alias des lokalen Nutzers lesbar, für bestehende Chats und Umgebungen ohne Zuordnung. Keine Migration gespeicherter Nachrichten. Ob `.minimap/chats/` geteilt wird, entscheidet das Projekt (hier steht es in `.gitignore`); in geteilten Chats ist `human:owner` mehrdeutig, `human:<id>` nicht.
- **V6 Menschen als Empfänger:** Personenkontakte stehen in der Empfängerauswahl. Eine Zustellung an einen Menschen startet keinen Turn; sie zählt bei dem Menschen als offen, dessen Ich-Kontakt sie adressiert, auf jedem Rechner, der den Chat liest. Erwähnungen mit `@` verlinken die Kontaktkarte, ohne zu adressieren.
- **V7 Mein Profil:** Name, Kurzname für die ID, Rolle, E-Mail (optional) und ein kurzer Text im Abschnitt „Mein Profil“ (E7), für alle Projekte, nur auf diesem Rechner. Die Zeile „In diesem Ordner“ zeigt den Stand und genau eine Aktion: „Kontakt öffnen“, „Als Kontakt im Projekt anlegen“, „Das bin ich“ oder „Kontakt aktualisieren“.
- **V8 Vorschau:** Vor dem Anlegen zeigt Minimap die Datei und dass sie mit Git geteilt wird. „Kontakt aktualisieren“ erscheint nur bei Abweichung zwischen Profil und Kontakt.
- **V9 Zuordnung finden:** Gibt es einen Kontakt mit der ID des Profils oder derselben E-Mail, bietet Minimap „Das bin ich“ statt eines zweiten Kontakts an. Minimap liest dafür keine Git-Konfiguration.
- **V10 Ort in der App:** Bis es „Agents und Inbox“ gibt ([agents-actors-and-personas/54](../agents-actors-and-personas/issues/54-agents-leitstelle.md), bisher nur im Clickdummy), stehen Kontakte als eigene Liste auf der Inbox-Seite; danach ziehen sie dorthin (G6). Die Kontaktkarte öffnet sich aus jeder Nachricht, jedem Agentenprofil und jeder Erwähnung.
- **V11 Agenten lesen Kontakte:** Agenten erhalten Kontakte über das Inbox-MCP nur lesend (`list_contacts`). Kein Schreibwerkzeug in V1. Das macht Namen, Rollen und auf Anfrage E-Mails für Agenten sichtbar.
- **V12 Persönliche Daten:** Ein Kontakt ist für alle sichtbar, die das Repository lesen. Felder sparsam und optional; keine Telefonnummern, Geheimnisse oder Anmeldedaten. Löschen nach Bestätigung entfernt nur die Datei, nicht die Git-Historie; der Dialog sagt das.
- **V13 Kontakte im Kern:** Wie Agentenprofile (erweiterungen/08) gehören Kontakte zum Kern (`src/shared/contacts/`, `src/main/contacts/`); die Inbox zeigt und schreibt sie.

## Format

```yaml
# .minimap/contacts/luis-mendez.md
---
schema_version: 1
id: luis-mendez
kind: person            # person | agent
name: Luis Mendez
role: Product Owner
email: luis@example.com # optional
agent: assistent        # optional bei person: verbundener Agent; Pflicht bei agent: der Agent selbst
actor: null             # vorgesehen, bis Akteure gespeichert werden
---
Ansprechpartner für Abnahme und Priorisierung. Erreichbar Mo–Do.
```

- `id` wie `profileIdSchema` (Kleinbuchstaben, Ziffern, Bindestrich), gleich dem Dateinamen; eine Abweichung ist *fehlerhaft*.
- `kind: agent` verlangt `agent` und ist die Visitenkarte dieses Agenten; höchstens ein Agentenkontakt je Profil, ein zweiter ist *doppelt*. Bei `kind: person` nennt `agent` einen verbundenen Agenten (etwa den eigenen Assistenten); mehrere Personen dürfen denselben nennen. Zeigt `agent` auf kein Profil, ist der Verweis *verwaist* (Wort, nicht nur Farbe).
- Der Text ist das Profil des Kontakts, als Markdown in der Kontaktkarte, höchstens 64 KiB wie eine Nachricht.
- Initialen und Farbe leitet die App aus Name und ID ab; ein Bildfeld gibt es in V1 nicht.

## Offene Fragen

Aus dem Clickdummy, zur Abnahme durch den Nutzer:

- **Reiter:** Kontakte als eigener Reiter „Kontakte“ der Inbox zwischen „Agenten“ und „Einstellungen“ (V10).
- **„Das bin ich“ auch in der Liste:** Ohne Zuordnung bietet nicht nur „Mein Profil“, sondern auch die Leiste der Kontaktliste „Das bin ich · <Name>“ an.
- **Unlesbare Datei:** Die Karte eines *fehlerhaften* Kontakts bietet nur „Im Editor öffnen“ und „Löschen“, kein Bearbeiten.
- **Wortwahl:** Der Knopf heißt wie im Katalog „Neue Unterhaltung“ (nicht „Neuer Chat“) und ist beim Ich-Kontakt und bei *verwaist* gesperrt; die Zeile in „Mein Profil“ heißt „In diesem Ordner“ (Glossar: Ordner), die Knöpfe sagen „im Projekt“.
- **Erwähnung:** Eine `@`-Erwähnung erscheint als Link auf die Kontaktkarte.
- **Clickdummy im Repository:** Die gebaute HTML-Datei (27 MB) wird wie bei den anderen Werkbank-Clickdummys nicht committet; neu bauen mit `npm run clickdummy:build -- kontakte/kontakte`.

Für später:

- **Übertragung:** Wie Nachrichten andere Projektmitglieder auf ihren Rechnern erreichen (geteilter Chat-Ordner, eigener Austausch), ist ein eigenes Vorhaben nach V1 und braucht Herkunft und Vertrauen aus dem Inbox-Vertrag.
- **Vertrag:** V5 und V6 ändern, wer in der Inbox als Mensch gilt (`human:owner` an mehreren Stellen in `src/main/agent-inbox/`). Vor dem Bau ein ADR oder ein Eintrag im [Inbox-Vertrag](../agent-inbox/specs/inbox-v2-vertrag.md).
- **Akteure:** `actor:` wird erst gefüllt, wenn Akteure im Projekt gespeichert werden ([agents-actors-and-personas/63](../agents-actors-and-personas/issues/63-index-und-verwaltung.md)).

## Tickets

- [01](issues/01-clickdummy-kontakte.md) Clickdummy: Kontaktliste, Kontaktkarte, eigenes Profil, Inbox
- [02](issues/02-kontaktformat-und-leser.md) Kontaktformat und Leser
- [03](issues/03-kontakte-schreiben.md) Kontakte anlegen, bearbeiten und löschen
- [04](issues/04-eigenes-profil.md) Eigenes Profil in den Einstellungen
- [05](issues/05-mich-als-kontakt.md) Mich als Kontakt im Projekt anlegen und zuordnen
- [06](issues/06-kontaktliste-und-karte.md) Kontaktliste und Kontaktkarte in „Agents und Inbox“
- [07](issues/07-inbox-mit-kontakten.md) Inbox zeigt Kontakte
- [08](issues/08-agent-und-kontakt-verknuepfen.md) Agentenprofil und Kontakt verknüpfen
- [09](issues/09-kontakte-ueber-mcp.md) Kontakte lesend über das Inbox-MCP
