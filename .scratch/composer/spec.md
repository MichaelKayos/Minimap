---
title: "Composer"
description: "Die Eingabe, mit der man einem Agenten einen Auftrag gibt, und der Verlauf seiner Antworten darüber, in der Agenten-Session und in der Inbox."
epic: "user-interface"
---

# Composer

Seit dem 18. Dezember 2026 ein eigener Bereich im Epic „User Interface“. Er bündelt, was vorher in [Native Agenten-Sessions](../native-agent-sessions/spec.md), [Agents, Actors und Personas](../agents-actors-and-personas/spec.md) und der [Agent Inbox](../agent-inbox/spec.md) verteilt lag. Die verschobenen Tickets nennen unter **Früher:** ihre alte Nummer.

## Umfang

Der Composer ist das Gespräch mit einem Agenten aus Sicht dessen, der schreibt:

- **Eingabe:** Entwurf, Senden und Unterbrechen, Modell, Aufwand und Profil für den nächsten Auftrag, Bezüge (`@` für Dateien, `/` für Skills, **+**, Drag-and-drop), Zitate und Antwortbezug, Warteschlange und Lenken während eines Laufs, Planmodus.
- **Antwort:** der Verlauf über der Eingabe mit gestreamtem Text, kompaktem Werkzeuggeschehen, Rückfragen und Freigaben, Status als Wort und dem Sprung zur neuesten Nachricht.
- **Orte:** die native Agenten-Session im Session-Feld ([NativeChat.vue](../../src/renderer/src/components/sessions/NativeChat.vue) mit [NativeComposer.vue](../../src/renderer/src/components/sessions/NativeComposer.vue) und [NativeTranscript.vue](../../src/renderer/src/components/sessions/NativeTranscript.vue)) und der Chat der Inbox ([InboxReadingPane.vue](../../src/renderer/src/components/agent-inbox/InboxReadingPane.vue) mit [InboxComposer.vue](../../src/renderer/src/components/agent-inbox/InboxComposer.vue)).

Nicht hier: Anbieter-Adapter, Laufeigentum und Freigaben im Hauptprozess (Native Agenten-Sessions), Profile und Vorlagenverwaltung der Agents (Agents, Actors und Personas), Zustellung von Inbox-Nachrichten (Agent Inbox).

## Entscheidungen

1. **Die Antwort gehört zum Composer** (18. Dezember 2026): Eingabe und Verlauf der Antworten darüber sind ein Feature. Darum steht der Chat der nativen Session ([01](issues/01-nativen-chat-im-session-feld-anzeigen.md)) hier und nicht nur die Eingabe.
2. **Kernthemen ziehen um, Berührungen bleiben verlinkt** (18. Dezember 2026): Tickets, deren Gegenstand der Composer ist, stehen in diesem Bereich. Tickets, die ihn nur berühren, bleiben in ihrem Bereich und sind unten verlinkt.

## Clickdummy

[Aktueller Stand](prototype/aktueller-stand/README.md): der echte Chat einer Agenten-Session und der echte Chat der Inbox mit Beispieldaten, auf der Clickdummy-Werkbank ([04](issues/04-clickdummy-aktueller-stand.md)).

## Tickets

[issues/](issues/)

- [01 · Nativen Chat im Session-Feld anzeigen](issues/01-nativen-chat-im-session-feld-anzeigen.md) (früher native-agent-sessions/06)
- [02 · Dateien, Zeilen und Skills als Auftragskontext übergeben](issues/02-dateien-zeilen-und-skills-als-auftragskontext-uebergeben.md) (früher native-agent-sessions/11)
- [03 · Profil-Composer und Standardaufgaben gegen die native Session prüfen](issues/03-profil-composer.md) (früher agents-actors-and-personas/57)
- [04 · Clickdummy des aktuellen Stands](issues/04-clickdummy-aktueller-stand.md)

Verwandt, in ihrem Bereich:

- [native-agent-sessions/08 · Sessionkontext, Modell und Freigaben bedienen](../native-agent-sessions/issues/08-sessionkontext-modell-und-freigaben-bedienen.md): Modell- und Aufwandswahl im Composer, Freigabekarten im Verlauf.
- [design-studio/23 · Auftrag im Agenten-Chat zustellen](../design-studio/issues/23-zustellung-im-agenten-chat.md): Chips je Rückmeldung im Composer.
- [agent-inbox/15 · Härtung, Plattformen und Nutzerprobe](../agent-inbox/issues/15-haertung-und-nutzerprobe.md): Nutzerprobe des Inbox-Composers.
- [agents-actors-and-personas/54 · Agents und Inbox als gemeinsamen Bereich prüfen](../agents-actors-and-personas/issues/54-agents-leitstelle.md)
