---
description: "Wie sieht die v1-Spezifikation von Minimap aus, die alle Entscheidungen der Karte zusammenfasst?"
---

# Spezifikation zusammensetzen

Map: [Session-App (Minimap)](../map.md)
Type: task
Status: resolved
Blocked by: 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12

## Question

Alle Entscheidungen der Karte stehen fest. Wie sieht die v1-Spezifikation von Minimap als eine Datei unter `.scratch/session-app/spec.md` aus?

Zu tun:
- Aus den Antworten aller geschlossenen Tickets und dem [Fenster-Layout-Prototyp](../prototype/PROTOTYPE-fenster-layout.html) eine zusammenhängende Spezifikation schreiben, mit den Begriffen aus [GLOSSARY.md](../../../GLOSSARY.md).
- Nichts neu entscheiden. Taucht beim Schreiben eine Lücke oder ein Widerspruch auf, als neues Ticket auf der Karte festhalten statt still zu entscheiden.
- Die Out-of-scope-Liste der Karte als Abschnitt „Nicht in v1“ übernehmen.

## Answer

- Die Spezifikation steht in [spec.md](../spec.md): 12 Abschnitte, von Technik und Datenquellen über Fenster, Kachel, Statusfarben, Neue Session, Explorer und Bedienung bis „Vor dem Bau prüfen“ und „Nicht in v1“ (aus Out of scope).
- Nichts neu entschieden. Drei Lücken sind in der Spec mit ⚠️ markiert und als Tickets angelegt:
  - [Wie benennt die App eine Session um?](14-umbenennen.md): technischer Weg fehlt.
  - [Woran erkennt die App den Status eines Subagents?](15-subagent-status.md): nur die Anzahl hat eine Quelle.
  - [Was zeigt eine Kachel?](16-kachel-inhalt.md): Live-Ausschnitt ohne offenes Terminal, Kennzeichen „extern“ neben dem Ort, Knöpfe auf der Kachel.
- Die Prüfpunkte aus [Regeln für fremde, laufende Sessions](07-uebernahme-regeln.md) und [Dialog „Neue Session“](08-dialog-neue-session.md) stehen in Abschnitt 11 „Vor dem Bau prüfen“.
