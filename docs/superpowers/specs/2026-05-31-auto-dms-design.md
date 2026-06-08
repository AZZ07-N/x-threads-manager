# Auto-DM funnel (comment → DM with follow-gate)

**Date:** 2026-05-31
**Status:** Approved design — ready for implementation plan
**Feature area:** X Threads Manager — engagement automation

## Summary

A per-thread automation that watches the replies on one of your *posted*
threads and runs commenters through a follow-gated DM funnel:

1. You configure a rule on a posted thread: trigger **keyword(s)**, a
   **gate message** ("you should follow first, then comment again"), and a
   **link message** (the "letter" containing the link you want to deliver).
2. When someone **replies** to the thread and the reply **contains** a keyword:
   - If they **follow** your account → DM them the **link message**.
   - If they **don't follow** → DM them the **gate message**.
3. A non-follower who then follows and comments the keyword again receives the
   link on the next pass. **There is no background follow-polling** — the system
   only reacts to comments.

The whole loop runs **mock-first**, exactly like the rest of the app, so it is
fully exercisable today with no X API keys.

## Decisions (locked during brainstorming)

| Question | Decision |
|---|---|
| Trigger | A reply on a **posted** thread whose text **contains** a keyword |
| Keyword matching | **Case-insensitive substring**, any of one-or-more keywords; works for Arabic + English |
| Follow-gate timing | **No polling.** Re-check happens on the next qualifying comment ("re-send after following") |
| Dedup | **Link sent once** per user per thread; **gate message may repeat** on each non-follower comment |
| Run mechanism | **Approach A** — scheduler-integrated reply scanner, plus an optional manual "run now" button |
| Funnel branch | Follower → link directly (no gate first); non-follower → gate only (see Open clarification) |

## Constraints & realities (designed around, not blockers)

- **No X API keys yet.** Built mock-first; flips to the real API when keys land.
  Reading replies, checking follows, and sending DMs all require **X API Basic
  tier or higher** ($100+/mo) with tight rate limits, and `dm.write` scope for DMs.
- **DM deliverability.** X often refuses a DM to a user who does not follow you
  (unless they accept DMs from everyone). The first gate DM may therefore bounce
  for the exact people who haven't followed — handled gracefully as a recorded
  error, never a crash.
- **ToS.** "Follow first, then get the link" is follow-gating / engagement-bait,
  which X's platform-manipulation policy restricts. Mitigated with link-once
  dedup, a bounded per-tick rate cap, an enable/disable toggle, and a visible
  in-app note. It remains the account owner's informed choice.

## Architecture

Reuses the app's established patterns: X calls isolated in `src/lib/x/` behind
an `isMockX` branch; a single in-process background scheduler
(`src/lib/scheduler.ts`) booted via `instrumentation.ts`; SQLite single-writer
discipline with no-overlap ticks.

### Data model (Prisma)

```prisma
model AutoDmRule {
  id           String   @id @default(cuid())
  threadId     String   @unique          // one rule per thread
  thread       Thread   @relation(fields: [threadId], references: [id], onDelete: Cascade)
  enabled      Boolean  @default(false)
  keywords     String                    // JSON array of strings; case-insensitive substring match
  gateMessage  String                    // "you should follow first, then comment again"
  linkMessage  String                    // the "letter" containing your link
  sinceReplyId String?                   // cursor: highest reply id already processed
  recipients   AutoDmRecipient[]
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}

model AutoDmRecipient {
  id            String     @id @default(cuid())
  ruleId        String
  rule          AutoDmRule @relation(fields: [ruleId], references: [id], onDelete: Cascade)
  xUserId       String                   // the commenter's X id
  xUsername     String
  gateSentCount Int        @default(0)    // gate may repeat
  lastGateAt    DateTime?
  linkSentAt    DateTime?                 // set once -> link never re-sent (dedup)
  lastError     String?                   // e.g. "cannot DM a non-follower"
  updatedAt     DateTime   @updatedAt
  @@unique([ruleId, xUserId])
}
```

Plus `autoDmRule AutoDmRule?` added to the existing `Thread` model.

### Core logic — two pure functions

Isolated, no I/O, unit-testable in full:

```ts
// case-insensitive substring; true if any keyword appears in text
matchesKeywords(text: string, keywords: string[]): boolean

// the funnel decision
decideAction({ matched, follows, linkAlreadySent }): "send-link" | "send-gate" | "skip"
//   !matched          -> "skip"
//   linkAlreadySent   -> "skip"   (link-once dedup)
//   follows           -> "send-link"
//   else              -> "send-gate"
```

### X adapters (mockable), in `src/lib/x/`

```ts
// fetch-replies.ts
fetchReplies(rootTweetId, sinceReplyId): Promise<Reply[]>
//   Reply = { id, authorId, authorUsername, text, createdAt }
//   real: v2 search `conversation_id:<rootTweetId>` with since_id
//   mock: deterministic pool derived from rootTweetId, returns ids > sinceReplyId

// check-follow.ts
checkFollows(commenterXUserId, ownerXUserId): Promise<boolean>
//   real: friendship/following lookup
//   mock: deterministic hash of commenterXUserId (~half follow)

// send-dm.ts
sendDm(ownerAccessToken, recipientXUserId, text): Promise<{ ok: boolean; error?: string }>
//   real: POST /2/dm_conversations/... (needs dm.write scope)
//   mock: succeeds with small delay; simulates the non-follower bounce
```

### Orchestrator — `src/lib/x/auto-dm.ts`

`processRuleReplies(ruleId)`:

1. Load rule + thread + owner; bail unless `enabled` **and** the thread is
   `posted`. Root tweet id = `postedTweetId` of the tweet at position 0.
2. `fetchReplies(rootId, sinceReplyId)` — **bounded page (<=50 per tick)** as the
   natural rate cap.
3. For each reply, ascending by id:
   - Skip if the author is the owner (don't DM yourself).
   - `matched = matchesKeywords(reply.text, keywords)`.
   - If matched: upsert the `AutoDmRecipient`; if `linkSentAt` already set, skip;
     else `checkFollows(...)`, run `decideAction`, then `sendDm` accordingly.
   - On send: set `linkSentAt` (link) or bump `gateSentCount` + `lastGateAt`
     (gate). On send failure, record `lastError` and continue.
   - **Advance the cursor for every reply seen** (matched or not) so nothing is
     reprocessed.
4. Persist the new `sinceReplyId`.

### Scheduler integration — `src/lib/scheduler.ts`

A third tick mirroring the existing posting tick:

- `DM_TICK_MS = 60_000`; a `processingDms` no-overlap guard; runs once on boot
  then on the interval; `unref()`'d like the others.
- `processAutoDms()` finds enabled rules on posted threads and calls
  `processRuleReplies` for each, logging counts in the existing `[scheduler]`
  style.

### API routes — `src/app/api/threads/[id]/auto-dm/...`

Session-guarded, owner-scoped, matching existing route conventions:

- `GET  /api/threads/[id]/auto-dm` — rule (or null) + stats (gated count,
  links-sent count, recent recipients).
- `PUT  /api/threads/[id]/auto-dm` — upsert `{ enabled, keywords[], gateMessage,
  linkMessage }`. Validated via the `src/lib/validation.ts` style (>=1 keyword,
  non-empty messages, DM length within X's limit).
- `POST /api/threads/[id]/auto-dm/run` — optional manual "run now" (one
  `processRuleReplies` pass) for testing.

### UI — "Auto-DM" panel

Shown on the thread editor/detail **only when the thread is `posted`** (it needs
a live root tweet):

- Enable toggle · keywords input · gate-message textarea · link-message ("the
  letter") textarea · Save.
- Stats strip: "gated N · links sent M", plus a recent-recipients list
  (handle + state).
- Fully bilingual via `src/lib/i18n` (Arabic default, RTL), matching existing
  components.
- Inline note: real sending needs X API keys (Basic tier+); follow-gating is
  restricted under X policy — use responsibly.

## Error handling & safety

- A failed `sendDm` is recorded on `recipient.lastError`; the tick continues and
  never crashes the scheduler.
- Never DM the owner/self.
- `linkSentAt` enforces link-once dedup.
- Bounded fetch page per tick acts as the rate cap.
- Disabled rules and non-posted threads are skipped entirely.

## Testing (TDD)

Tests written first, vitest, `*.test.ts` beside source:

- `matchesKeywords` — substring, case-insensitivity, Arabic + English, multiple
  keywords, empty input.
- `decideAction` — all four branches.
- `processRuleReplies` — against mock adapters + a test DB: link-once dedup, gate
  repeats for non-followers, cursor advances (no reprocessing), owner skipped,
  `sendDm` failure handled gracefully.

## Open clarification (non-blocking)

The funnel sends a follower the link **directly** (no gate first), rather than
literally "gate everyone, then check, then maybe link." This avoids sending a
follower two DMs and still realizes the intended funnel. If followers should
also receive the gate message first, `decideAction` changes accordingly.

## Out of scope (YAGNI)

- Multiple rules per thread (one rule per thread for now).
- Background follow-status polling.
- Account Activity API webhooks (Approach B) — no public ingress on a localhost app.
- Real media/attachment delivery in DMs.
