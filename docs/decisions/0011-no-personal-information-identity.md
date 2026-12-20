# ADR 0011: No personal information: display name with a session key, optional username and password

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

The first design used email-and-password sign-in plus a guest option. EvalProof does not need to know who a visitor is
in real life. It needs to know which session did what, so that actions, roles and approvals are recorded. Collecting
emails would add personal data that could leak, adds friction, and contradicts the product's privacy principle.

## Decision

- **"Try now"** asks only for a display name, with a note not to use a real name or anything personal. A random session
  key in a secure, HttpOnly cookie identifies the session.
- **"Save my workspace"** is optional: a username and password (no email). The password is stored only as an Argon2id
  hash. A forgotten password cannot be recovered, and the form says so before the password is set.
- Display names and usernames that look like email addresses or phone numbers are rejected.
- Session handling, multi-tab behaviour and state rules are defined in
  [SESSIONS_AND_STATE.md](../architecture/SESSIONS_AND_STATE.md).

## Alternatives considered

- **Email and password.** Rejected: it collects personal data the product does not need.
- **Username only, with no secret.** Rejected: anyone typing the same username could open another person's workspace
  and act on its tickets.
- **Third-party sign-in (GitHub, Google).** Rejected for version 0.1: it shares identity data with EvalProof and adds
  external credentials to manage.

## Consequences

- There is no personal data in the system to leak, so the privacy check has less to guard.
- Anonymous sessions are tied to one browser. Moving devices requires saving the workspace.
- There is no account recovery, which is a deliberate and visible trade-off.
