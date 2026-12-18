---
id: STORY-01
type: story-proposal
title: "Stand und nächsten Schritt eines Worktrees unter seinem Namen zeigen"
status: proposal
priority: must
size: unknown
opportunities:
  - O-01
  - O-02
evidence:
  - E-002
  - E-088
  - E-108
  - E-107
  - E-130
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on: []
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-01: Stand und nächsten Schritt eines Worktrees unter seinem Namen zeigen

## User story

Als Entwickler mit mehreren Worktrees möchte ich direkt unter dem Namen eines Worktrees seinen ganzen Stand und genau einen nächsten Schritt sehen, damit ich ohne Suchen weiß, wo er steht und was zu tun ist. [hypothesis] (E-002)

## Context

Dient O-01 und O-02. Das Urteil verlangt heute vier Stellen (F-046); hervorgehoben ist nur „Zusammenführen …“ bei erledigtem Ticket (F-031). Der Schritt lässt sich als reine Funktion aus vorhandenen Daten ableiten, ohne neuen Git-Befehl (F-061, F-060). Welcher Weg bei „n voraus, Ticket offen“ und „sauber“ hervorgehoben ist, ist eine Produktentscheidung (A-17, F-090). Testet A-02 über EXP-01 und A-06 über EXP-02. [inference] (E-088, E-108)

## Acceptance criteria

1. Given ein Worktree mit 3 Commits voraus, erledigtem Ticket und einer 2 Commits neueren Basis, when ich seine Ansicht öffne, then steht unter dem Namen „3 Commits voraus · Ticket erledigt · 2 Commits zurück“ und genau ein hervorgehobener Schritt „Zusammenführen …“.
2. Given ein zusammengeführter Worktree, in dem eine Session läuft, when ich seine Ansicht öffne, then steht der Schritt gesperrt mit Wort („Aufräumen · 1 Session läuft“) und ist fokussierbar.
3. Given irgendein Zustand, when der Stand angezeigt wird, then enthält er kein Urteilswort wie „bereit“, nur Faktenwörter.
4. Given ein Zustand ohne Schritt (offene Änderungen; fehlt · fremd gesperrt), when ich die Ansicht öffne, then ist kein Schritt hervorgehoben.
5. Given der Zustand ist noch nicht gelesen oder unbekannt, when die Ansicht steht, then zeigt der Block „Zustand unbekannt“ statt eines Schritts.

## Non-functional criteria

- Given der Zustand ändert sich bei einer Meldung des Beobachters, when sich der Schritt ändert, then kündigt eine ruhige Live-Region (WCAG 4.1.3) das an, ohne Fokuswechsel; from F-045 (E-125).
- Given der Schritt startet eine Session oder öffnet eine Rückfrage, when er geklickt wird, then ruft er dieselben Store-Aktionen wie heute; from F-071 (E-126).

## Priority

must — trägt O-01 und O-02, Kern des Anliegens des PO.

## Size

unknown — Teil von l für das Ganze (F-065).

## Dependencies

- Entscheidung des PO zu A-17 im Clickdummy.

## Evidence

- (E-002) Anliegen des PO
- (E-088) Angebote und Sperrwörter je Worktree
- (E-108) Angebote, Sperrwort, Kopf-Aktionen
- (E-107) Rangfolge der Zustände
- (E-130) kein Konflikt- oder CI-Check hinter mergeNext

## Linked opportunities

- O-01 in [opportunity-tree.md](../opportunity-tree.md)
- O-02 in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to pasted-2026-12-14: splits — Teil des Redesigns.
