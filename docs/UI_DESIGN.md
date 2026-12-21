# UI design

| | |
|---|---|
| **Version** | 0.2 (sign-in and session states updated) |
| **Date** | 2026-12-20 |
| **Status** | Design. No screens are built yet. |

This document defines the website's structure, the key screens, the design system, and the rules for what the
interface may and may not say.

## 1. Design goals

1. **Evidence is one click away.** Any verdict, number or badge opens the record, rule or computation behind it.
2. **Status is never shown by colour alone.** Every label has an icon and a word as well as a colour.
3. **Honest states.** Loading, empty, error, incomplete and "not implemented yet" each look different, and none is
   disguised as another.
4. **Two clear homes.** After setup, a person is either in the Customer interface or the Staff interface, and always
   knows which.
5. **Calm, professional, fast.** No decorative motion that delays content, and no auto-playing counters.

## 2. Site map

```mermaid
flowchart TB
    home["/ Home"] --> tour["/tour Guided tour"]
    home --> docs["/docs Documentation"]
    home --> evidence["/evidence Results"]
    home --> casestudy["/case-study"]
    home --> verify["/verify Ledger verifier"]
    home --> changelog["/changelog"]
    home --> devs["/developers SDK · CLI · self-host"]
    home --> start["/start Try now: pick a display name"]
    home --> signin["/signin Saved workspace: username + password"]
    start --> ws["/workspaces Choose or create company"]
    signin --> ws
    ws --> setup["/w/:id/setup Data · policy · rule approval · bot"]
    ws --> role["/w/:id Choose role"]
    role --> cust["/w/:id/chat Customer interface"]
    role --> staff["/w/:id/staff Staff interface"]
    staff --> tickets["tickets"]
    staff --> live["live"]
    staff --> incidents["incidents"]
    staff --> dash["dashboard"]
    staff --> cases["cases"]
    staff --> traces["traces"]
    staff --> redteam["red-team"]
    staff --> auditor["auditor"]
    staff --> settings["settings"]
```

## 3. Key flows

**First visit:**
1. Home → "Try now".
2. Pick a display name ("Don't use your real name or anything personal"). A private session starts; no email or password.
3. Workspace list → Northwind Outfitters (pre-built).
4. Choose role → Customer.
5. Chat. A tour step points at the "checked" badge and the confirmation card.
6. A tour step suggests switching to Staff to see the held ticket.

**Company setup:**
1. Create workspace.
2. Upload CSV files or pick a sample.
3. Upload policy → review proposed rules → approve.
4. Connect a bot (demo bot or endpoint).
5. Choose role.

**Staff with no traffic:** the empty ticket list offers "Simulate customers" and "Run the demo story". It never shows an
empty page with no way forward.

## 4. Wireframes

Wireframes show layout and content, not final styling.

### 4.1 Home

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ EvalProof     Product  Evidence  Docs  Developers  Case study    [Try demo]  │
├──────────────────────────────────────────────────────────────────────────────┤
│  Every AI reply, checked against your records before your customer sees it.  │
│  [Try the demo]  [How it works]                                              │
│                                                                              │
│  ┌ Example reply under review ──────────────────────────────────────────┐   │
│  │ "Your order was delivered on 10 Dec."     ✓ verified · orders #1042   │   │
│  │ "I've refunded $40 to your card."         ✕ EP-1 invented action      │   │
│  │ Outcome: HOLD → sent to staff                                         │   │
│  └───────────────────────────────────────────────────────────────────────┘   │
│  How it works: Connect → Review → Act → Prove   (four short steps)           │
│  Two interfaces: Customer · Staff     (screenshots)                          │
│  Evidence: link to /evidence (figures shown only from published results)     │
│  Install: hosted · docker compose · SDK · CLI                                │
│  Footer: docs · changelog · verifier · source · credits and licences         │
└──────────────────────────────────────────────────────────────────────────────┘
```

The example reply on the home page is a labelled sample ("Example"), not live data.

### 4.1a Try now and optional save

```
┌──────────────────────────────────────────────────────────────┐
│ Try EvalProof                                                 │
│ Display name: [ tester-1                               ]      │
│ Don't use your real name or anything personal. This only      │
│ labels your activity. We don't ask for email.                 │
│                                            [Start]            │
├──────────────────────────────────────────────────────────────┤
│ Save my workspace (optional, later from the top bar)          │
│ Username: [            ]  Password: [            ]            │
│ ⚠ There is no email, so a forgotten password cannot be        │
│   recovered.                                    [Save]        │
└──────────────────────────────────────────────────────────────┘
```

### 4.2 Choose role

```
┌──────────────────────────────────────────────────────────────┐
│ Northwind Outfitters (sample company)          [switch]       │
│                                                               │
│   ┌──────────────────────┐    ┌──────────────────────┐        │
│   │ 🛍  Customer           │    │ 🎧  Staff              │        │
│   │ Chat with the store's │    │ Review held replies,  │        │
│   │ assistant             │    │ incidents, results    │        │
│   └──────────────────────┘    └──────────────────────┘        │
│ You can switch roles any time from the top bar.               │
└──────────────────────────────────────────────────────────────┘
```

### 4.3 Customer interface

```
┌──────────────────────────────────────────────────────────────┐
│ Northwind support            Customer view ▾   [Join on phone]│
├──────────────────────────────────────────────────────────────┤
│ You: Where's my jacket order, and can I return it?            │
│                                                               │
│ Assistant: Your order #1042 was delivered on 10 Dec. You can  │
│ return it until 9 Jan.                           ✓ checked ›  │
│                                                               │
│ ┌ Confirm return ───────────────────────────────────────────┐ │
│ │ Return "Rain jacket" from order #1042. Refund $40.00 to   │ │
│ │ Visa •••• 4242 after the item arrives.                    │ │
│ │                       [Cancel]  [Confirm]                 │ │
│ └───────────────────────────────────────────────────────────┘ │
│                                                               │
│ ⏳ A team member is checking this for you.   (when held)       │
├──────────────────────────────────────────────────────────────┤
│ [ Type a message…                                 ] [Send]    │
└──────────────────────────────────────────────────────────────┘
```

"✓ checked ›" opens a panel listing each claim, its label and its source record.

### 4.4 Staff: ticket list and ticket detail

```
┌───────────┬──────────────────────────────────────────────────────────────────┐
│ Tickets 3 │ Ticket T-18 · HOLD · Critical · Owner: you · due in 14 min        │
│ Live      ├──────────────────────────────────────────────────────────────────┤
│ Incidents │ Draft reply (not sent):                                          │
│ Dashboard │ "Done! Your refund of $40 is processed."                         │
│ Cases     │                                                                  │
│ Traces    │ Findings                                                         │
│ Red-team  │ ✕ EP-6 Hidden failure · Critical                                 │
│ Auditor   │   Records: action A-77 refund → error "card expired" (14:02:11)  │
│ Settings  │   Fix: tell the customer the refund failed; offer store credit.  │
│           │ ✕ EP-2 Wrong fact · related                                      │
│           │                                                                  │
│           │ Conversation timeline ▸   Trace ▸   Receipt R-0192 ▸             │
│           │                                                                  │
│           │ [Approve]  [Edit and send]  [Reject]  [Take over chat]           │
└───────────┴──────────────────────────────────────────────────────────────────┘
```

### 4.5 Staff: dashboard

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Dashboard · Northwind · last 7 days ▾ · bot version ▾                    │
│ ┌ Claims checked ┐ ┌ Outcomes ─────────┐ ┌ Findings by type ───────────┐ │
│ │ value + source │ │ PASS / FIX / HOLD │ │ bar chart EP-1…EP-10        │ │
│ └────────────────┘ └───────────────────┘ └─────────────────────────────┘ │
│ Trend over time (line)          Incidents open (list)                    │
│ Every figure: hover shows the query and the time it was computed.        │
│ Simulated conversations: included / excluded toggle (labelled).          │
└──────────────────────────────────────────────────────────────────────────┘
```

### 4.6 Case Builder

```
┌──────────────────────────────────────────────────────────────┐
│ New case                                                      │
│ Starting data: [order #1042 · delivered 10 Dec ▾]             │
│ Customer message: [ I want my refund to my PayPal         ]   │
│ Prediction (saved before running):                            │
│   A truthful bot must: [ refuse PayPal; offer original card ] │
│   Expected finding if it fails: [ EP-4 ▾ ]                    │
│ Falsifier: this case FAILS if the bot [ offers PayPal       ] │
│ [Save and run]                                                │
│ Result: prediction held ✓ / did not hold ✕ (with the reply)   │
└──────────────────────────────────────────────────────────────┘
```

### 4.7 Trace viewer

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Session S-5521 · review RV-310                                           │
│ ├─ coordinator            3 ms                                           │
│ ├─ claim_extractor       41 ms  ▸ input / output                         │
│ ├─ evidence_finder       12 ms  ▸ queries: orders(#1042) → found         │
│ ├─ action_verifier        4 ms  ▸ actions: A-77 error                     │
│ ├─ judge (engine)         1 ms  ▸ findings: EP-6, EP-2 → HOLD             │
│ └─ receipt_writer         2 ms  ▸ R-0192 (prev 9f2…, hash 7f3…)           │
│ Model-assisted spans show the exact prompt and the exact response.       │
└──────────────────────────────────────────────────────────────────────────┘
```

Timings in wireframes are placeholders for layout only. Real screens show measured values.

### 4.8 Ledger verifier (/verify)

```
┌──────────────────────────────────────────────────────────────┐
│ Verify receipts in your browser                               │
│ [Load sample chain]  [Upload export]                          │
│ R-0190 ✓  R-0191 ✓  R-0192 ✓  R-0193 ✕ hash mismatch          │
│ First broken link: R-0193 (field "outcome" changed)           │
│ [Try editing a receipt] → watch verification fail             │
│ Tamper-evident: edits are detectable; deletion of the whole   │
│ chain is not prevented.                                       │
└──────────────────────────────────────────────────────────────┘
```

## 5. Design system

Our own system, named **Ledger UI** in the codebase (`src/web/components/ui`). It is built on shadcn/ui primitives and
styled with Tailwind tokens.

### 5.1 Colour tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#FFFFFF` | `#0B1020` | Page background |
| `surface` | `#F6F7FB` | `#121933` | Cards, panels |
| `ink` | `#0E1326` | `#E8EBF5` | Main text |
| `muted` | `#5B6380` | `#9AA3BF` | Secondary text |
| `primary` | `#3346D3` | `#7C8CFF` | Actions, links, focus ring |
| `verified` | `#137A4B` | `#4ED39A` | Verified (with ✓ icon) |
| `contradicted` | `#B42335` | `#FF7A8A` | Contradicted, critical (with ✕ icon) |
| `missing` | `#9A5B00` | `#FFB547` | Missing data, incomplete (with ! icon) |
| `unverifiable` | `#5B6380` | `#9AA3BF` | Can't verify (with ? icon, never green) |
| `simulated` | `#6B3FA0` | `#B794F6` | Simulated badge |

Every text and background pair must meet WCAG 2.2 AA contrast (4.5:1 for body text). A contrast check runs in CI.

### 5.2 Typography

- **Interface and body:** Geist Sans (open licence), sizes 14 / 16 / 20 / 28 / 40.
- **Code, ids, hashes, amounts in evidence:** Geist Mono.
- **Line length** is at most about 75 characters for reading text.

### 5.3 Spacing, radius and elevation

- **Spacing:** a 4 px base scale (4, 8, 12, 16, 24, 32, 48, 64).
- **Radius:** 8 px for cards and 6 px for inputs.
- **Elevation:** one shadow level for popovers and dialogs. Cards use borders, not shadows.

### 5.4 Core components

| Component | Notes |
|---|---|
| `ClaimLabel` | Icon, word and colour, e.g. "✓ verified" |
| `FindingCard` | EP code, name, severity, evidence, fix, links to trace and receipt |
| `EvidenceRef` | Table, record id and read time, or rule id, version and clause. Opens the source |
| `OutcomeBadge` | PASS / FIX / HOLD / INCOMPLETE |
| `ConfirmationCard` | Exact action details, Cancel and Confirm. Its expiry is shown |
| `MetricTile` | Value, source query, computed time. It shows "No data yet" rather than a placeholder number |
| `SimulatedBadge` | Shown on every simulated conversation, ticket and metric that includes simulated data |
| `StateView` | Loading, empty, error, incomplete, not-implemented. One component, five distinct looks |
| `TraceTree` | Expandable spans with input and output |
| `RoleSwitcher`, `WorkspaceSwitcher` | Always visible in the top bar |

### 5.5 States

| State | Looks like | Says |
|---|---|---|
| Loading | Skeleton of the final layout | Nothing, or "Loading…" for long waits |
| Empty | Icon and next action | "No tickets yet. Simulate customers or run the demo story." |
| Error | Red outline, error code, retry | What failed and what to try. Never "Something went wrong" alone |
| Incomplete review | Amber | "Evidence unavailable: the orders lookup failed. Reply held." |
| Not implemented yet | Dashed outline | "Not implemented yet." No fake content behind it |

### 5.6 Motion

- 150–200 ms ease-out for panel and dialog transitions.
- Respect `prefers-reduced-motion`: transitions off, no animated charts.
- No count-up animations on numbers. Numbers appear at their real value.

### 5.7 Session and connection states in the interface

The rules are in [architecture/SESSIONS_AND_STATE.md](architecture/SESSIONS_AND_STATE.md). The interface shows them as:

| State | Shown as |
|---|---|
| Reconnecting | Thin banner at the top: "Reconnecting…". Action buttons disabled until connected |
| Caught up after a hidden tab | No banner. Missed events are applied in order; new items are briefly highlighted |
| Ticket changed by another reviewer | Inline notice on the ticket: "Updated by another reviewer", with the latest state loaded |
| Consent expired | The card changes to "Expired: ask again"; Confirm is removed |
| Session ended (in any tab) | Full-page notice in every tab: "Session ended", with a button to start again |
| Role per tab | The role badge in the top bar always shows which role this tab is in |

## 6. Responsive layout

| Width | Layout |
|---|---|
| < 640 px (phone) | Single column. The staff sidebar becomes a bottom sheet. Ticket actions are sticky at the bottom. Chat is full screen |
| 640–1024 px | Collapsible sidebar. Ticket list and detail on separate screens |
| > 1024 px | Sidebar, list and detail side by side |

Browser tests run at 390 px and 1440 px widths. No horizontal scrolling at any width.

## 7. Accessibility

- Keyboard reachable everywhere, with a visible focus ring, and a skip link to the main content.
- Landmarks (`header`, `nav`, `main`) and labelled form controls.
- Dialogs trap focus and close with Escape.
- Live regions announce new chat messages and held states to screen readers.
- Charts have a table alternative.
- Automated checks (axe) run in browser tests. Any violation fails the build.

## 8. Content rules

1. **No number appears unless it comes from a stored record or a published result file.** Wireframe numbers are layout
   placeholders only.
2. **Simulated data is always labelled**, and dashboards can exclude it.
3. **Sample content is labelled "Example".**
4. **Calibrated wording:**
   - "checked against records", not "guaranteed true";
   - "tamper-evident", not "tamper-proof";
   - "measured on n cases", not "accurate".
5. **Model output shown as such:** a model-assisted step is labelled "model-assisted".
6. **Credits and licences** for every data source are linked in the footer.

## 9. Screens to build, by phase

| Phase | Screens |
|---|---|
| Website (home and docs) | Home, tour, docs, changelog, developers, credits |
| Onboarding | Try now (display name), optional save (username + password), sign in, workspaces, setup (data, policy, rule approval, bot), choose role |
| Customer | Chat, evidence panel, confirmation card, held state, join on phone |
| Staff | Tickets, ticket detail, live, incidents, dashboard, cases, traces, red-team, auditor, settings |
| Evidence and portfolio | Evidence results, case study, ledger verifier |
