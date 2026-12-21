# Identity, sessions and state management

**Status:** design, version 0.1 (2026-12-20). Not implemented yet.

This document defines how EvalProof identifies people without personal information, how sessions live and end, and how
state stays correct across tabs, devices, reloads, lost connections and concurrent staff. The decision behind the
identity model is [ADR 0011](../decisions/0011-no-personal-information-identity.md).

## 1. Identity without personal information

| Mode | What the person gives | What identifies them | Can come back from another device? |
|---|---|---|---|
| **Try now** (default) | A display name only, with the on-screen note: "Don't use your real name or anything personal." | A random session key in a secure cookie | No (only from the same browser) |
| **Saved workspace** (optional) | A username and password, no email | Username + password hash (Argon2id) → new session key | Yes |

- Display names are **labels, not identities**. Two people can pick the same display name, and they get different
  session keys and see only their own sessions.
- No email, phone, real name or address is requested anywhere. The display-name and username fields reject text that
  looks like an email address or phone number, with a message explaining why.
- **No password recovery.** Without an email there is nothing to recover with. This is stated on the "Save my workspace"
  form before the password is set.
- Passwords are stored only as Argon2id hashes, and failed attempts are rate-limited.

## 2. Session lifecycle

```mermaid
stateDiagram-v2
    [*] --> Anonymous: Try now + display name
    Anonymous --> Active: workspace chosen
    Active --> Active: role switch (customer ⇄ staff)
    Active --> Saved: "Save my workspace" (username + password)
    Saved --> Active: sign in again on any device
    Active --> Idle: no activity for the idle limit
    Idle --> Active: activity resumes (same key, still valid)
    Idle --> Expired: absolute limit reached
    Active --> Ended: "End session"
    Expired --> [*]
    Ended --> [*]
```

| Property | Rule |
|---|---|
| Session key | 256-bit random value. Only its hash is stored server-side |
| Cookie | `HttpOnly`, `Secure`, `SameSite=Lax`, scoped to the site |
| Idle and absolute limits | Workspace settings with defaults (chosen and recorded when implemented) |
| Key rotation | A new key is issued when a session becomes Saved and after each sign-in, so an old key cannot be reused |
| Ending | "End session" deletes the key server-side and clears the cookie. Demo data for an anonymous session is deleted on expiry ([DATA_PLAN.md](../DATA_PLAN.md), section 17) |
| CSRF | State-changing requests require a per-session CSRF token as well as the cookie |

## 3. Where state lives

| Kind of state | Source of truth | Client handling |
|---|---|---|
| Identity, workspace membership, role | Server (session record) | Read on load; never trusted from the client |
| Conversations, reviews, findings, tickets, actions, consents | Server (database) | TanStack Query cache, updated by live events |
| Navigation (current workspace, role, open ticket, filters) | **The URL** (`/w/:id/staff/tickets/T-18?status=open`) | Reload, back/forward and shared links restore exactly the same view |
| Unsent chat text, form drafts | Browser `sessionStorage`, per tab | Survives reload of that tab; never sent until submitted |
| UI preferences (theme, sidebar collapsed) | `localStorage` | Shared by all tabs on the device |
| Live updates | Server event stream per session (server-sent events), each event with an increasing id | Applied to the cache in order |

**Rule:** the client never decides a verdict, an outcome, a consent or a role. It displays what the server says.

## 4. Multiple tabs and devices

| Situation | Behaviour |
|---|---|
| Same session open in two tabs | Both subscribe to the same event stream. A change in one tab (ticket approved, role switched) appears in the other. Tabs also tell each other through `BroadcastChannel` |
| Role differs per tab (customer in one, staff in the other) | Allowed and intended. Role is part of the URL, so each tab keeps its own role view. The server checks every request against the session's permissions |
| Customer joins on a phone (QR or link) | The link carries a single-use, short-lived join token. The phone gets its own key, limited to the customer role in that session |
| Session ended in one tab | All tabs receive a `session.ended` event and show "Session ended" with a way to start again |
| Two staff open the same ticket | The first to act claims it. Each ticket has a version number; an action sent with an old version is rejected with "This ticket was updated by another reviewer", and the latest state is shown |

## 5. Tab visibility, reloads and lost connections

| Situation | Behaviour |
|---|---|
| Tab hidden (person switches tabs) | The event stream stays open for a short grace period, then closes to save resources. Nothing is lost |
| Tab visible again | Reconnects with the last event id it applied (`Last-Event-ID`). The server replays every missed event in order, so the view catches up exactly |
| Reconnect after events have expired from the replay buffer | The client refetches the affected resources in full, rather than guessing |
| Network drop | A banner says "Reconnecting…", with retries backing off. Actions are disabled while offline, never queued silently |
| Page reload | The URL restores the view; the cookie restores the session; `sessionStorage` restores the unsent draft |
| Back / forward | Pure navigation from the URL; no duplicate requests are sent |

## 6. Doing things exactly once

| Risk | Protection |
|---|---|
| Double-click on Confirm, or Confirm in two tabs | Every state-changing request carries an **idempotency key**. The server performs the action once and returns the same result for repeats |
| Consent confirmed in one tab after it expired | The server checks expiry at execution; the card updates to "Expired: ask again" |
| Retry after a timeout | Same idempotency key, so no duplicate refund |
| Out-of-order events | Applied by event id; older events never overwrite newer state |

## 7. State machines the UI follows

The UI renders these states and never invents in-between states.

| Object | States |
|---|---|
| Review | `pending` → `pass` / `fix` / `hold` / `incomplete` |
| Ticket | `open` → `in_review` → `approved` / `edited` / `rejected` / `taken_over` → `closed` ([FLOWS.md](FLOWS.md), section 3) |
| Consent | `shown` → `confirmed` / `cancelled` / `expired`; then `used` (once) |
| Action | `requested` → `blocked` / `awaiting_consent` / `awaiting_staff` → `executed_ok` / `executed_error` |
| Live connection | `connecting` → `open` → `reconnecting` → `open` / `failed` |

## 8. Tests that hold this design

- A session key in one browser cannot read another session's data, even when both use the same display name.
- Approving a ticket in one tab updates a second tab without a reload.
- Hiding a tab, generating events, then showing the tab produces the same state as a tab that stayed visible.
- A double-submitted Confirm executes one action.
- A stale ticket version is rejected, with the latest state returned.
- Reloading a deep link restores the same view.
- Email-like and phone-like display names are rejected.
