---
title: "Kontakte"
description: "Menschen und Agenten eines Projekts als Markdown-Kontakte in .minimap/contacts/, eingebunden in die Inbox, mit dem eigenen Profil als Kontakt."
epic: "agentic-development"
---

# Kontakte

Ein Projekt kennt seine Beteiligten: wer mitarbeitet, in welcher Rolle, wie man ihn erreicht und welcher Agent zu wem gehört. Heute kennt die [Agent Inbox](../agent-inbox/spec.md) nur Agentenprofile und einen einzigen Menschen, `human:owner`. Kontakte machen daraus ein Adressbuch des Projekts: eine Markdown-Datei mit Frontmatter je Kontakt unter `.minimap/contacts/`, versioniert mit dem Projekt. Wer Minimap nutzt, pflegt in der App ein kleines eigenes Profil und legt es mit einem Klick als Kontakt im Projekt an. So erscheint jedes Projektmitglied, das mit Minimap arbeitet, mit Namen in der Inbox und lässt sich mit seinen Agenten verknüpfen.

**Stand am 19. Dezember 2026.** Entschieden im Gespräch vom selben Tag (K1–K14), noch nichts gebaut. Nächster Schritt ist der Clickdummy [01](issues/01-clickdummy-kontakte.md).

## Entscheidungen (2026-12-19)

- **K1 Umfang:** V1 ist ein Adressbuch mit Anzeige und Adressierung in der Inbox. Nachrichten zwischen Menschen auf verschiedenen Rechnern gehören nicht dazu: `.minimap/chats/` bleibt lokal (in diesem Repo in `.gitignore`), und Minimap überträgt nichts.
- **K2 Ablage:** ein Kontakt je Datei `.minimap/contacts/<id>.md`, Markdown mit Frontmatter. Der Dateiname ist die ID. Die Dateien gehören zum Projekt und werden mit Git geteilt. Minimap ändert `.gitignore` nicht.
- **K3 Format:** siehe [Format](#format). Unbekannte Felder und der Text bleiben beim Schreiben erhalten. Ungültige Felder fallen auf Vorgaben zurück; eine unlesbare Datei erscheint als Kontakt mit dem Zustand *fehlerhaft* und ihrem Grund, nie still verworfen.
- **K4 Kontakt, Agent, Akteur:** Ein Kontakt beschreibt eine Person oder einen Agenten für Menschen (Visitenkarte). Er verweist per ID: `agent: <profil-id>` auf ein [Agentenprofil](../agent-inbox/spec.md), später `actor: <id>` auf einen [Akteur](../agents-actors-and-personas/spec.md). Das Agentenprofil bleibt die Quelle für Anbieter, Rechte, Empfänger und Laufzeit. Kontakt und Profil werden nicht zusammengelegt und nicht migriert.
- **K5 Keine Rechte:** Ein Kontakt gewährt nichts. Er erweitert weder `allowed_targets` noch `capability_profile`, macht keinen Absender vertrauenswürdig und startet keinen Turn. Es gilt weiter der [Inbox-Vertrag](../agent-inbox/specs/inbox-v2-vertrag.md): kein vom Client gewählter Absender, unbekannte Identitäten starten nichts.
- **K6 Adressen:** Ein menschlicher Kontakt hat die Adresse `human:<id>`, ein Agentenkontakt die Adresse seines Profils `agent:<profil-id>`. Das Format `participantSchema` gilt unverändert.
- **K7 Ich:** Welcher Kontakt der Nutzer selbst ist, entscheidet nur dieser Rechner: eine lokale Zuordnung je Umgebung in den App-Daten, nicht im Repository. `human:owner` bleibt die Adresse des lokalen Nutzers. Die Inbox schreibt weiter `human:owner` und zeigt es mit Namen und Initialen des eigenen Kontakts. Bestehende Chats bleiben gültig, es gibt keine Migration.
- **K8 Andere Menschen in der Inbox:** Andere menschliche Kontakte lassen sich in Nachrichten erwähnen und als Ansprechpartner verlinken, sind in V1 aber keine Zustellempfänger, weil nichts sie erreicht. Die Empfängerauswahl zeigt sie nicht.
- **K9 Mein Profil:** Die App führt ein eigenes Profil in den Einstellungen: Name, Kurzname für die ID, Rolle, E-Mail (optional) und ein kurzer Text. Es gilt für alle Projekte und bleibt auf dem Rechner.
- **K10 Nur auf Klick:** „Als Kontakt im Projekt anlegen“ schreibt die Datei erst nach dem Klick und zeigt vorher, was ins Projekt geht und dass es mit Git geteilt wird. „Kontakt aktualisieren“ erscheint nur, wenn Profil und Kontakt abweichen. Nie automatisch beim Öffnen.
- **K11 Zuordnung finden:** Gibt es schon einen Kontakt mit der ID des Profils oder derselben E-Mail, bietet Minimap „Das bin ich“ an, statt einen zweiten anzulegen. Minimap liest dafür keine Git-Konfiguration.
- **K12 Ort in der App:** Kontakte stehen in „Agents und Inbox“ (G6 in [Agents, Actors, and Personas](../agents-actors-and-personas/spec.md)) als eigene Liste neben KI-Profilen und „Akteure & Teams“. Die Kontaktkarte öffnet sich aus jeder Nachricht, jedem Agentenprofil und jeder Erwähnung.
- **K13 Agenten lesen Kontakte:** Agenten erhalten die Kontakte über das Inbox-MCP nur lesend (`list_contacts`), damit sie wissen, wen sie wofür fragen oder nennen. Keine Schreibwerkzeuge für Kontakte über MCP in V1.
- **K14 Persönliche Daten:** Ein Kontakt ist für alle sichtbar, die das Repository lesen. Felder sind deshalb sparsam und optional; keine Telefonnummern, Geheimnisse oder Anmeldedaten. Löschen geht über eine Bestätigung und entfernt nur die Datei, nicht die Git-Historie; der Dialog sagt das.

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
agent: null             # bei kind: agent die Profil-ID, Pflicht
actor: null             # vorgesehen, bis Akteure gespeichert werden
---
Ansprechpartner für Abnahme und Priorisierung. Erreichbar Mo–Do.
```

- `id` wie `profileIdSchema` (Kleinbuchstaben, Ziffern, Bindestrich), gleich dem Dateinamen; eine Abweichung ist *fehlerhaft*.
- `kind: agent` verlangt `agent`; zeigt der Verweis auf kein Profil, ist die Verknüpfung *verwaist* (Wort, nicht nur Farbe). Höchstens ein Kontakt je Agentenprofil; ein zweiter ist *doppelt*.
- Der Text ist das Profil des Kontakts, als Markdown in der Kontaktkarte gezeigt, höchstens 64 KiB wie eine Nachricht.
- Initialen und Farbe leitet die App aus Name und ID ab; ein Bildfeld gibt es in V1 nicht.

## Offene Fragen

- **Mensch-zu-Mensch:** Ob und wie Nachrichten andere Projektmitglieder erreichen (geteilter Chat-Ordner, eigener Austausch), ist ein eigenes Vorhaben nach V1 und braucht Herkunft und Vertrauen aus dem Inbox-Vertrag.
- **Persönliche Agenten:** Ob ein Mensch Agenten „besitzt“ (etwa sein Assistent) und das am Kontakt steht, bleibt offen, bis die Agents-Leitstelle ([agents-actors-and-personas/54](../agents-actors-and-personas/issues/54-agents-leitstelle.md)) entschieden ist.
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
