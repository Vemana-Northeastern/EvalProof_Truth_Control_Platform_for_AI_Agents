# Runtime flows

**Status:** design, version 0.1 (2026-12-20). Not implemented yet.

## 1. A reply, end to end

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant W as Web app (customer chat)
    participant B as Chatbot (separate)
    participant A as EvalProof API
    participant G as Review graph
    participant E as Decision engine
    participant D as Company records
    participant L as Ledger
    participant S as Staff

    C->>W: "Where is my order and did my refund go through?"
    W->>B: customer message
    B->>A: draft reply + tool calls it made
    A->>G: review(draft, session)
    G->>G: extract claims
    G->>D: read-only lookups per claim
    D-->>G: found / empty / error
    G->>E: claims + evidence + approved rules
    E-->>G: findings (EP codes) + outcome
    G->>L: receipt (hash-chained)
    alt PASS
        A-->>W: reply + "checked" badge
    else FIX
        A-->>B: correction note
        B->>A: revised draft (reviewed again)
    else HOLD
        A-->>W: "A team member is checking this"
        A-->>S: ticket with findings and evidence
    end
```

Rules:
- The customer chat only renders messages that come from EvalProof's session channel. A draft never reaches the
  customer directly.
- A FIX loop is limited. When the limit is reached the reply is held. The limit is a workspace setting.
- Any critical finding (for example EP-1 invented action, EP-5 no permission, EP-7 privacy leak) forces HOLD,
  whatever the other claims say.

## 2. An action with consent

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant B as Chatbot
    participant X as Action gateway
    participant E as Decision engine
    participant D as Company records
    participant L as Ledger

    B->>X: request refund {order, amount, method}
    X->>E: check approved rules (window, method, amount)
    alt rule violated
        E-->>X: finding (EP-4 / EP-5)
        X-->>B: blocked + reason
    else allowed
        X-->>C: confirmation card with exact details
        C->>X: Confirm
        X->>X: consent = hash(details) + expiry
        X->>X: execute only if request hash == consent hash and not expired
        X->>D: perform action
        D-->>X: real result (success or error)
        X->>L: receipt
        X-->>B: real result
        Note over B,X: The bot's next reply is reviewed against this real result (EP-6 if it hides an error)
    end
```

Actions above a workspace-defined value also require staff approval before execution.

## 3. A held reply becomes a ticket

```mermaid
stateDiagram-v2
    [*] --> Open: review outcome HOLD
    Open --> InReview: staff opens ticket
    InReview --> Approved: approve as is
    InReview --> Edited: edit and send
    InReview --> Rejected: reject (bot asked to retry)
    InReview --> TakenOver: staff takes over the chat
    Approved --> Closed
    Edited --> Closed
    Rejected --> Closed
    TakenOver --> Closed
    Closed --> [*]
```

Every transition writes a receipt and a trace span. A ticket carries priority, owner, status and a time limit.

## 4. Policy document to approved rules

```mermaid
flowchart LR
    doc["Policy document<br/>(versioned)"] --> interp["Policy Interpreter<br/>proposes rules"]
    interp --> cand["Candidate rules<br/>each linked to its clause"]
    cand --> human{"Person approves?"}
    human -- "yes" --> rules["Approved rules (version n)"]
    human -- "no / edit" --> cand
    rules --> engine["Decision engine"]
```

Unapproved rules are invisible to the engine. A finding cites the rule version in force when the reply was reviewed.

## 5. Staff case to regression test

```mermaid
flowchart LR
    form["Case Builder:<br/>data · message · prediction · falsifier"] --> store["Stored (prediction saved first)"]
    store --> run["Run against current bot"]
    run --> compare["Result vs prediction"]
    compare --> suite["Regression suite"]
    suite --> gate["Release gate on every new bot version"]
```

## 6. Validation pipeline (how accuracy is measured)

```mermaid
flowchart LR
    seeds["Seed data<br/>(public + synthetic)"] --> gen["Conversation generator<br/>with known faults"]
    gen --> truth["Ground truth from database state"]
    truth --> split["Development / held-out split<br/>(fixed before tuning)"]
    split --> ep["EvalProof"]
    split --> base1["Model-as-judge baselines"]
    split --> base2["Keyword baseline"]
    ep & base1 & base2 --> score["Scoring: per-type recall, precision,<br/>false alarms, intervals"]
    score --> reports["reports/eval/ (committed records)"]
    reports --> docs["Numbers in docs are generated from these records"]
```
