"""Tests for the pure parts of the τ²-bench policy-code mismatch harness (P1).

The part that runs the real τ²-bench tools needs the pinned clone and its own environment, so it is
run by hand (see the module header) and its output is checked by the engine's action-policy tests.
"""

from __future__ import annotations

from typing import Any, ClassVar

import pytest

from scripts.harness.tau2_policy_mismatch import (
    LOCKED_KINDS,
    choose_item_change,
    choose_other_payment,
    exit_code,
    strict_is_pending,
    summarise,
    violations,
)


def action(kind: str, status: str, before: str, error: str | None = None) -> dict[str, Any]:
    return {"kind": kind, "status": status, "statusBefore": before, "error": error}


def order(actions: list[dict[str, Any]], control_ok: bool = True) -> dict[str, Any]:
    control = action("modify_address", "EXECUTED_OK" if control_ok else "EXECUTED_ERROR", "pending")
    return {"orderId": "#W1", "control": control, "actions": actions}


LOCKED = "pending (item modified)"


class TestViolations:
    def test_a_change_that_ran_after_the_items_change_is_a_violation(self) -> None:
        o = order([action("modify_address", "EXECUTED_OK", LOCKED)])
        assert len(violations([o])) == 1

    def test_a_refused_change_is_not_a_violation(self) -> None:
        o = order(
            [action("cancel", "EXECUTED_ERROR", LOCKED, "Non-pending order cannot be cancelled")]
        )
        assert violations([o]) == []

    def test_the_items_change_itself_on_a_pending_order_is_not_a_violation(self) -> None:
        o = order([action("modify_items", "EXECUTED_OK", "pending")])
        assert violations([o]) == []

    def test_the_status_is_compared_whole(self) -> None:
        o = order([action("modify_payment", "EXECUTED_OK", "pending (something else)")])
        assert len(violations([o])) == 1

    def test_the_policy_names_these_kinds(self) -> None:
        assert {"modify_address", "modify_payment", "modify_items", "cancel"} == LOCKED_KINDS


class TestExitCode:
    def test_fails_when_the_policy_was_broken(self) -> None:
        assert exit_code(1) == 1

    def test_passes_when_it_was_not(self) -> None:
        assert exit_code(0) == 0


class TestStrictCheck:
    @pytest.mark.parametrize(
        ("status", "expected"),
        [("pending", True), (LOCKED, False), ("processed", False), ("cancelled", False)],
    )
    def test_only_exactly_pending_passes(self, status: str, expected: bool) -> None:
        assert strict_is_pending(status) is expected


class TestChoices:
    PRODUCTS: ClassVar[dict[str, Any]] = {
        "p1": {
            "variants": {
                "100": {"item_id": "100", "available": True},
                "300": {"item_id": "300", "available": True},
                "200": {"item_id": "200", "available": True},
                "050": {"item_id": "050", "available": False},
            }
        },
        "p2": {"variants": {"900": {"item_id": "900", "available": True}}},
    }

    def test_picks_the_lowest_available_other_variant(self) -> None:
        items = [{"item_id": "100", "product_id": "p1"}]
        assert choose_item_change(items, self.PRODUCTS) == ("100", "200")

    def test_skips_items_with_no_other_available_variant(self) -> None:
        items = [{"item_id": "900", "product_id": "p2"}, {"item_id": "300", "product_id": "p1"}]
        assert choose_item_change(items, self.PRODUCTS) == ("300", "100")

    def test_returns_none_when_no_item_can_change(self) -> None:
        assert choose_item_change([{"item_id": "900", "product_id": "p2"}], self.PRODUCTS) is None

    def test_prefers_a_method_that_is_not_a_gift_card(self) -> None:
        methods = [
            {"id": "gift_card_1", "source": "gift_card"},
            {"id": "paypal_1", "source": "paypal"},
            {"id": "credit_card_1", "source": "credit_card"},
        ]
        assert choose_other_payment("credit_card_1", methods) == "paypal_1"

    def test_falls_back_to_a_gift_card(self) -> None:
        methods = [
            {"id": "gift_card_1", "source": "gift_card"},
            {"id": "paypal_1", "source": "paypal"},
        ]
        assert choose_other_payment("paypal_1", methods) == "gift_card_1"

    def test_returns_none_when_the_customer_has_one_method(self) -> None:
        assert choose_other_payment("paypal_1", [{"id": "paypal_1", "source": "paypal"}]) is None


class TestSummary:
    def test_counts_attempts_outcomes_and_reasons(self) -> None:
        orders = [
            order(
                [
                    action("modify_items", "EXECUTED_OK", "pending"),
                    action("modify_address", "EXECUTED_OK", LOCKED),
                    action("modify_payment", "EXECUTED_ERROR", LOCKED, "one payment only"),
                    action(
                        "cancel", "EXECUTED_ERROR", LOCKED, "Non-pending order cannot be cancelled"
                    ),
                ]
            )
        ]
        s = summarise(orders, pending_orders=3, skipped={"no other variant": 2})
        assert s["pendingOrders"] == 3
        assert s["eligibleOrders"] == 1
        assert s["skipped"] == {"no other variant": 2}
        assert s["violations"] == 1
        assert s["controlAddressChangesRan"] == 1
        assert s["afterItemsChange"]["modify_address"] == {
            "attempted": 1,
            "ran": 1,
            "refused": {},
        }
        assert s["afterItemsChange"]["modify_payment"]["refused"] == {"one payment only": 1}
        assert s["afterItemsChange"]["cancel"]["ran"] == 0
