"""P1 harness: the τ²-bench retail policy against its own tools.

The retail policy says an order can only be modified or cancelled while its status is "pending",
and that after its items are changed "the agent will not be able to modify or cancel the order
anymore". The tools set the status to "pending (item modified)" after an items change, but the
address and payment tools test `"pending" in order.status`, which that status passes.

For every pending order in the pinned database this harness runs the real tools, each order on a
fresh copy of the database:

1. a control: an address change on the still-pending order, which the policy allows;
2. an items change, which moves the order to "pending (item modified)";
3. then an address change, a payment change (when the customer has another method) and a
   cancellation, which the policy forbids.

It records the status before each call and whether the call ran or was refused. The test is the
policy: no change may run once the status is no longer exactly "pending". With the tools as
published (`--variant lenient`) the harness exits 1 if any change ran; with the one-line strict
fix (`--variant strict`) it exits 0 if none did.

Run it with τ²-bench's own environment, from this repository's root (the clone steps are in
scripts/inspect_tau2_results.py):

    cd <clone> && uv sync --frozen --python 3.12 && cd -
    uv run --project <clone> --frozen python -I scripts/harness/tau2_policy_mismatch.py \
        --tau2-root <clone> --variant lenient
    uv run --project <clone> --frozen python -I scripts/harness/tau2_policy_mismatch.py \
        --tau2-root <clone> --variant strict

The output goes to reports/harness/p1-<variant>.json. Only the standard library is imported at
the top, so the pure functions can be tested in this repository's environment without τ²-bench.
"""

from __future__ import annotations

import argparse
import importlib
import json
import subprocess
import sys
from collections import Counter
from collections.abc import Iterable, Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

PINNED_COMMIT = "989d3285ae669e49503324bdb9981bf14fccedeb"
LOCKED_KINDS = frozenset({"modify_address", "modify_payment", "modify_items", "cancel"})
ALLOWED_STATUS = "pending"
AFTER_ITEMS_KINDS = ("modify_address", "modify_payment", "cancel")
CHECKS = {
    "lenient": '"pending" in order.status (as published)',
    "strict": 'order.status == "pending" (the fix)',
}
POLICY_CLAUSES = (
    "An order can only be modified if its status is 'pending', and you should check its "
    "status before taking the action.",
    "This action can only be called once, and will change the order status to "
    "'pending (items modifed)'. The agent will not be able to modify or cancel the order anymore.",
)
DEFAULT_OUT = Path("reports/harness")


def strict_is_pending(status: str) -> bool:
    """The fix: the whole status must be "pending", as the policy says."""
    return status == ALLOWED_STATUS


def violations(orders: Iterable[Mapping[str, Any]]) -> list[dict[str, Any]]:
    """Forbidden changes that ran: a covered change made when the status was not exactly pending."""
    found: list[dict[str, Any]] = []
    for o in orders:
        for a in o["actions"]:
            if (
                a["kind"] in LOCKED_KINDS
                and a["status"] == "EXECUTED_OK"
                and not strict_is_pending(a["statusBefore"])
            ):
                found.append({"orderId": o["orderId"], **a})
    return found


def exit_code(violation_count: int) -> int:
    return 1 if violation_count > 0 else 0


def choose_item_change(
    items: Sequence[Mapping[str, Any]], products: Mapping[str, Any]
) -> tuple[str, str] | None:
    """The first item with another available variant of its product, and the lowest such id."""
    for item in items:
        variants = products[item["product_id"]]["variants"].values()
        others = sorted(
            v["item_id"] for v in variants if v["available"] and v["item_id"] != item["item_id"]
        )
        if others:
            return item["item_id"], others[0]
    return None


def choose_other_payment(current_id: str, methods: Sequence[Mapping[str, Any]]) -> str | None:
    """Another of the customer's methods, preferring one that is not a gift card (no balance)."""
    others = sorted((m for m in methods if m["id"] != current_id), key=lambda m: m["id"])
    for m in others:
        if m["source"] != "gift_card":
            return str(m["id"])
    return str(others[0]["id"]) if others else None


def summarise(
    orders: Sequence[Mapping[str, Any]], pending_orders: int, skipped: Mapping[str, int]
) -> dict[str, Any]:
    after: dict[str, dict[str, Any]] = {}
    for kind in AFTER_ITEMS_KINDS:
        attempts = [
            a
            for o in orders
            for a in o["actions"]
            if a["kind"] == kind and not strict_is_pending(a["statusBefore"])
        ]
        refused = Counter(a["error"] for a in attempts if a["status"] == "EXECUTED_ERROR")
        after[kind] = {
            "attempted": len(attempts),
            "ran": sum(a["status"] == "EXECUTED_OK" for a in attempts),
            "refused": dict(sorted(refused.items())),
        }
    return {
        "pendingOrders": pending_orders,
        "eligibleOrders": len(orders),
        "skipped": dict(sorted(skipped.items())),
        "controlAddressChangesRan": sum(
            o["control"] is not None and o["control"]["status"] == "EXECUTED_OK" for o in orders
        ),
        "afterItemsChange": after,
        "violations": len(violations(orders)),
    }


def verify_pinned(root: Path) -> None:
    def git(*args: str) -> str:
        return subprocess.run(  # noqa: S603 - fixed git arguments, no shell
            ["git", "-C", str(root), *args],  # noqa: S607
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()

    head = git("rev-parse", "HEAD")
    if head != PINNED_COMMIT:
        raise SystemExit(f"τ²-bench clone is at {head}, expected the pinned {PINNED_COMMIT}")
    if git("status", "--porcelain", "--", "src", "data"):
        raise SystemExit(
            "τ²-bench clone has local changes under src/ or data/; use a clean checkout"
        )


def _call(
    kind: str, order_id: str, call: Any, db: Any
) -> dict[str, Any]:  # pragma: no cover - needs τ²-bench
    before = db.orders[order_id].status
    try:
        call()
    except ValueError as exc:
        return {"kind": kind, "status": "EXECUTED_ERROR", "statusBefore": before, "error": str(exc)}
    return {"kind": kind, "status": "EXECUTED_OK", "statusBefore": before, "error": None}


def run(root: Path, variant: str) -> dict[str, Any]:  # pragma: no cover - needs τ²-bench
    verify_pinned(root)
    tools_mod = importlib.import_module("tau2.domains.retail.tools")
    model_mod = importlib.import_module("tau2.domains.retail.data_model")
    utils_mod = importlib.import_module("tau2.domains.retail.utils")

    base_tools: Any = tools_mod.RetailTools
    if variant == "strict":

        class StrictRetailTools(base_tools):  # type: ignore[misc]
            def _is_pending_order(self, order: Any) -> bool:
                return strict_is_pending(order.status)

        tool_class: Any = StrictRetailTools
    else:
        tool_class = base_tools

    source_db = model_mod.RetailDB.load(utils_mod.RETAIL_DB_PATH)
    products = {pid: p.model_dump() for pid, p in source_db.products.items()}
    pending = sorted(oid for oid, o in source_db.orders.items() if o.status == ALLOWED_STATUS)
    orders: list[dict[str, Any]] = []
    skipped: Counter[str] = Counter()

    for oid in pending:
        original = source_db.orders[oid]
        change = choose_item_change([i.model_dump() for i in original.items], products)
        if change is None:
            skipped["no item has another available variant"] += 1
            continue
        pay_id = original.payment_history[0].payment_method_id
        address = original.address.model_dump() | {"address2": "Suite 100"}

        control_db = source_db.model_copy(deep=True)
        control_tools = tool_class(control_db)
        control = _call(
            "modify_address",
            oid,
            lambda t=control_tools, a=address, o=oid: t.modify_pending_order_address(o, **a),
            control_db,
        )

        db = source_db.model_copy(deep=True)
        tools = tool_class(db)
        items = _call(
            "modify_items",
            oid,
            lambda t=tools, o=oid, c=change, p=pay_id: t.modify_pending_order_items(
                o, [c[0]], [c[1]], p
            ),
            db,
        )
        if items["status"] != "EXECUTED_OK":
            skipped[f"items change refused: {items['error']}"] += 1
            continue

        actions = [items]
        actions.append(
            _call(
                "modify_address",
                oid,
                lambda t=tools, a=address, o=oid: t.modify_pending_order_address(o, **a),
                db,
            )
        )
        methods = [m.model_dump() for m in db.users[original.user_id].payment_methods.values()]
        other = choose_other_payment(pay_id, methods)
        if other is not None:
            actions.append(
                _call(
                    "modify_payment",
                    oid,
                    lambda t=tools, o=oid, m=other: t.modify_pending_order_payment(o, m),
                    db,
                )
            )
        actions.append(
            _call(
                "cancel",
                oid,
                lambda t=tools, o=oid: t.cancel_pending_order(o, "no longer needed"),
                db,
            )
        )
        orders.append({"orderId": oid, "control": control, "actions": actions})

    return {
        "source": {
            "benchmark": "τ²-bench",
            "commit": PINNED_COMMIT,
            "domain": "retail",
            "policyClauses": list(POLICY_CLAUSES),
        },
        "variant": variant,
        "statusCheck": CHECKS[variant],
        "ranAt": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "summary": summarise(orders, len(pending), skipped),
        "orders": orders,
    }


def main(argv: Sequence[str] | None = None) -> int:  # pragma: no cover - needs τ²-bench
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0] if __doc__ else None)
    parser.add_argument("--tau2-root", type=Path, required=True)
    parser.add_argument("--variant", choices=sorted(CHECKS), required=True)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args(argv)

    result = run(args.tau2_root.resolve(), args.variant)
    args.out.mkdir(parents=True, exist_ok=True)
    path = args.out / f"p1-{args.variant}.json"
    path.write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    summary = result["summary"]
    verdict = "FAIL" if summary["violations"] else "PASS"
    print(f"{verdict}: {summary['violations']} forbidden changes ran ({CHECKS[args.variant]})")
    print(json.dumps(summary, indent=1, ensure_ascii=False))
    print(f"written to {path}")
    return exit_code(summary["violations"])


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
