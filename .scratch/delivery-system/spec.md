---
title: "Delivery System"
description: "Regeln, Skills, Rollen und Vorlagen, mit denen Menschen und Agenten liefern: schlank, anpassbar, versioniert und auch ohne Minimap nutzbar."
epic: "delivery-system"
---

# Delivery System

Der Kern der operativen Arbeit mit Minimap. Was dazugehört und welche Version gilt, steht in [.minimap/delivery-system.md](../../.minimap/delivery-system.md). Dieser Bereich führt das Backlog dazu.

**Für wen:** alle, die ein Projekt mit Agenten führen, allein oder im Team, mit beliebigem Anbieter. Direkter Kunde ist der Delivery Manager. Dieses Repository benutzt das System selbst; was hier nicht hilft, wird nicht ausgeliefert.

## Entscheidungen

| Nr. | Entscheidung | Von |
| --- | --- | --- |
| D1 | Version 1 ist der Stand, der heute im Einsatz ist. Ab jetzt wird verbessert, was da ist. | Nutzer, 28.12.2026 |
| D2 | Gearbeitet wird auf einem eigenen Branch im Fork. Jedes umsetzbare Inkrement bekommt einen Draft-Pull-Request, damit der Delivery Manager einplanen kann. | Nutzer, 28.12.2026 |
| D3 | Der Product Owner verantwortet das System als Service, der Delivery Manager die Ausführung der aktuellen Version. | Nutzer, 28.12.2026 |
| D4 | Die Version steht an genau einer Stelle: im Kopf von `.minimap/delivery-system.md`. | Product Owner |
| D5 | Ein Ticket bleibt in dem Bereich, dessen Teil es ändert. Hier steht nur, was keinen anderen Ort hat; Verwandtes wird verlinkt, nicht kopiert. | Product Owner |
| D6 | Der Kanal weckt eine Session nur für Nachrichten, auf die sie etwas tun muss. Reine Informationen warten bis zum nächsten Lesen. | Product Owner |
| D7 | Skills nennen keine Prüfbefehle dieses Repositorys, sondern lesen sie aus `ENVIRONMENT.md`, Abschnitt „Prüfen“. Ein Feld im Kopf der Datei gibt es dafür nicht, damit die App unverändert bleibt. | Product Owner |
| D8 | Kein Clickdummy: Keines der Inkremente A bis G hat eine eigene Oberfläche. | Product Owner |

## Inkremente

Die Buchstaben sind Namen, die Reihenfolge steht unter der Tabelle. D, A, B und Ticket 03 aus C bilden Version 1.1. Sie ist noch nicht verteilt, und zusammen brauchen die laufenden Sessions nur einmal einen neuen Startprompt.

| | Inkrement | Nutzen | Tickets | Wartet auf |
| --- | --- | --- | --- | --- |
| A | Version sichtbar | Jeder sieht, mit welcher Version das Team arbeitet und ob eine Session eine alte benutzt. | 01 | nichts |
| B | Kanal weckt nur bei Bedarf | Weniger geweckte Sessions, weniger verbrauchtes Kontingent. | 02 | A |
| C | Team-Skill wie das laufende Team | Ein neues Team startet mit den Rollen und Dokumenten, die sich bewährt haben. | 03, 04, 05 | A für 03, B für 05; 04 kann sofort beginnen |
| D | Lehren aus dem Betrieb | Zwei bekannte Stolperstellen kosten niemanden mehr Zeit. | 06 | nichts |
| E | Pull-Request-Skills im frischen Klon | 14 Skills laufen ohne `npm install`. | 07 | nichts |
| F | Prüfbefehle aus dem Projekt | Schneiden, Bauen und Belegen funktionieren auch in einem anderen Projekt. | 08 | nichts |
| G | Projekt-Kit im eigenen Repository | Wir benutzen selbst, was wir ausliefern. | 09 | nichts |
| K | Dashboard für den Nutzer | Der Nutzer sieht den Stand des Teams und kann jeden Auftrag nachvollziehen, ohne eine Session zu fragen. | 21 | nichts |
| L | Solution Architekt und Integration Manager | Zwei neue Agenten des Hauptprojekts finden ihren Platz im Team, ohne doppelte Zuständigkeit. | 23 | nichts; ihre Skills kommen mit #406 und #396 |
| S | Work Backlog Factory entwerfen | Am lokalen Auftrag lassen sich Auswahl, Ausführung und Prüfung vor dem Bau nachvollziehen. | [36](issues/36-work-backlog-factory-entwerfen.md) | Entwurf ohne laufendes Team |

Planung des Delivery Managers vom 28.12.2026: zuerst D, dann A und B, danach C; E bis G nach dem ersten Release. Das Release von Minimap geht vor: Bis dahin binden die Inkremente Codex 1 und 2 nicht (Product Manager, 28.12.2026). Keines der Inkremente ändert `src/`.

## Pläne

- [Vom Konto bis zur laufenden Factory](specs/work-backlog-factory-reise.md): eine Main-Factory ohne Worker, zwei Subfactories in der Cloud, von der Idee bis zum gemergten PR. Wichtigstes Produktziel des Nutzers vom 01.01.2027; Tickets 37 bis 46.
- [Work Backlog Factory](specs/work-backlog-factory.md) beschreibt den Betrieb vom Wunsch bis zur lokalen Abnahme. [Konfiguration](specs/work-backlog-factory-konfiguration.md), [Ablauf](specs/work-backlog-factory-ablauf.md) und [Software-Design](specs/work-backlog-factory-architektur.md) ergänzen die Pläne für Einrichtung und Kanal.
- [Factory am Backlog](specs/factory-am-backlog.md): Delivery System vom Handy aus einrichten, beobachten, pausieren und ändern. Entscheidungen F1 bis F5 getroffen; Tickets 12 bis 19, dazu 05.
- [Kanal in der Inbox](specs/kanal-in-der-inbox.md): der Kanal je Factory in Minimaps Inbox, einstellbar, für Sessions außerhalb weiter über Git. Entscheidung K1 getroffen; Tickets 25 bis 30.

## Noch nicht umsetzbar

| Ticket | Was fehlt |
| --- | --- |
| [10](issues/10-einrichten-und-aktualisieren-ohne-app.md) Einrichten und aktualisieren ohne App | Entscheidung des Nutzers: ADR 0055 lässt das Projekt-Kit nur lesen. |
| [11](issues/11-ueberschneidungen-abbauen.md) Überschneidungen abbauen | Beleg, welche Skills benutzt werden. |

## Was schon in anderen Bereichen liegt

Geprüft am 28. Dezember 2026. Diese Tickets bleiben, wo sie sind (D5).

| Thema | Tickets | Stand und Bezug |
| --- | --- | --- |
| Projekt einrichten | [setup-onboarding](../setup-onboarding/spec.md) 01 bis 07 | gebaut, warten auf Abnahme. Grundlage für 10. |
| Projekt-Kit | [geteilte-domaene](../geteilte-domaene/spec.md) 10, 11, 16, 17, 18 | 10, 11 und 17 warten auf Abnahme, 16 ist in Arbeit, 18 offen. Grundlage für 09. |
| Skills in andere Projekte bringen | [agent-driven-interactions/72](../agent-driven-interactions/issues/72-skill-in-projekte-bringen.md), [workflows/56](../workflows/issues/56-skill-workflow-entwerfen.md) | offen. Ein gemeinsamer Weg kommt mit 10, vorher bitte nicht einzeln bauen. |
| Skills in der App bearbeiten | Bereich `skills` auf dem Branch `idea/skill-editor`, [Pull Request 1](https://github.com/Luis85/Minimap-Fork/pull/1) | pausiert. Sein Ticket 12 „Nutzung“ könnte den Beleg für 11 liefern. |
| Fehlende und geänderte Skills erkennen | [session-templates/12](../session-templates/issues/12-warnung-bei-fehlendem-skill.md), [workflows/47](../workflows/issues/47-skill-bezug-in-beide-richtungen.md) | offen, Teil der App. |
| Wertstrom | [workflows/62](../workflows/issues/62-wertstrom.md) | gebaut; es fehlt ein Lauf mit echten Agenten. |
| Lehren aus Retros | [infrastructure](../infrastructure/spec.md) 31 bis 38 | alle in der Prüfspalte, warten auf Abnahme. |
| Nachrichten zwischen Agenten | [agent-inbox](../agent-inbox/spec.md) und im Hauptprojekt #388 „Öffentliche Nachrichten über Git im Projekt“ | laut Delivery Manager fast derselbe Gedanke wie der Kanal. Noch nicht abgeglichen, siehe 11. |
| Wirkung messen | [harness-evaluation](../harness-evaluation/spec.md) 01, 02 | später. |

Aus der Übergabe des Delivery Managers (Branch `koordination`, `uebergabe/delivery-system/`): Zu viele Nachrichten steckt in B, Zusagen des Nutzers und der ungeprüfte Aufbau eines Teams in C, die fehlende Version in A, die Bindung an dieses Repository in F, vier Orte für Regeln in 11.

Aus dem Improvement Backlog des laufenden Teams (Branch `koordination`): Nr. 8 steckt in C, Nr. 14 und 16 in D. Nr. 4 und 6 sind Tagesbetrieb und bleiben beim Delivery Manager.

## Bewusst nicht eingeplant

- **Gekreuzte Nachrichten:** Dreimal antworteten zwei Rollen gleichzeitig verschieden. Eine Lösung ist nicht erkennbar; nach B sehen wir, ob es mit weniger Nachrichten seltener wird.
- **Rollen-Kennung ändern:** Der Name einer Rolle lässt sich ändern, ihre Kennung nicht. Das störte einmal und kostet seither nichts.
- **Lesezeichen sparen:** Jedes Lesen im Kanal erzeugt einen Commit. Das sieht unruhig aus, eine Last ist nicht belegt.

## Work Backlog Factory

**Designentwurf.** Du priorisierst Epics und Features. Die Factory macht aus einem klaren Wunsch ein Ticket mit lokalem Draft-PR. Du kannst es mit eigenen Workern bearbeiten lassen oder mit einer Main-Factory und verbundenen Subfactories. Die Übergaben bleiben gleich.

> „Bitte ergänze den CSV-Export um eine Spalte für den Status.“

Du siehst sofort, wo der Auftrag steht. Fehlt im Feature eine Regel für Projekte ohne Status, fragt Mia am Ticket nach. Antwortest du im Projektchat, läuft derselbe Auftrag weiter.

### Von der Idee bis zur Abnahme

| Was dich interessiert | Wo du einsteigst |
| --- | --- |
| Was ist lokal und im Verbund gleich? | [Derselbe CSV-Auftrag in beiden Betriebsarten](specs/work-backlog-factory-uebergaben.md#derselbe-csv-auftrag-in-beiden-betriebsarten) · [Vier Übergaben](specs/work-backlog-factory-uebergaben.md#vier-gemeinsame-übergaben) |
| Was läuft bei geschlossenem Tablet weiter? | [CSV-Export und Druckansicht](specs/work-backlog-factory-anspruch.md#nordlicht-am-abend) · [Vergabe](specs/work-backlog-factory-anspruch.md#welcher-versuch-zählt) · [Gegenproben](specs/work-backlog-factory-anspruch-pruefung.md) |
| Wo richte ich beide Wege ein? | [Vorschau](specs/work-backlog-factory-konfiguration.md#wer-führt-die-arbeit-aus) · [Vom Konto bis zur laufenden Factory](specs/work-backlog-factory-reise.md) |
| Wofür steht Minimap? | [Produktvision](../../VISION.md) |
| Wo gebe ich meinen Wunsch ein? | [Projektstart und fortlaufender Projektchat](../remote-control/specs/projektstart.md) |
| Wem gehört der Chat, wer arbeitet mit? | [Owner und Teilnehmer](../remote-control/specs/projektstart/datenmodell.md#owner-teilnehmer-und-zuordnung) |
| Wie kommen Aufträge und Rückfragen an? | [Orchestrator und Worker](../remote-control/specs/projektstart/orchestrator.md) · [Ereignisse und Inbox](../remote-control/specs/projektstart/ereignisse.md) |
| Welche Entscheidungen gelten für das erste Inkrement? | [Produktentwurf](specs/work-backlog-factory.md#entscheidungen) · [Einrichtung](specs/work-backlog-factory-konfiguration.md) |
| Was passiert mit einer offenen Regel im CSV-Export? | [Der Auftrag wartet am Ticket](specs/work-backlog-factory-ablauf.md#wenn-bei-j02-eine-regel-fehlt) |
| Wie hängen Workflow, Ticket, Session und Nachweise zusammen? | [Software-Design](specs/work-backlog-factory-architektur.md) · [Abgleich mit dem Session-Dienst](../remote-control/specs/projektstart/architektur.md#abgleich-mit-pr-30) |

### Herkunft und Prüfauftrag

[Designticket 36](issues/36-work-backlog-factory-entwerfen.md) · [Kanalvertrag 44](issues/44-uebergaben-zwischen-factories.md) · [Dieselben Übergaben in beiden Betriebsarten](issues/49-dieselben-uebergaben-lokal-und-zwischen-factories.md) · [Lokaler Draft](../../.minimap/pull-requests/pr-delivery-system-s-work-backlog-a62e594.md)

Die [Produktvision in #36](https://github.com/Luis85/Minimap-Fork/pull/36) und der [Projektstart in #28](https://github.com/Luis85/Minimap-Fork/pull/28) beschreiben den Rahmen. Die Nummer 36 am Designticket ist die lokale Ticketnummer im Bereich Delivery System.

Der [Factory-Entwurf](https://github.com/Luis85/Minimap-Fork/blob/03b091d1b60c2dc7354d8614c7cde6ae9f78c04f/.scratch/delivery-system/specs/work-backlog-factory.md) führt die [Planung aus dem Delivery System](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/spec.md) für diesen Arbeitsablauf fort. Der bestehende Session-Dienst und die ausführbaren Workflows bleiben unverändert.
