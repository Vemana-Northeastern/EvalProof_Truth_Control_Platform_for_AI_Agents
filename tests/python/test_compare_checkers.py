from scripts.compare_checkers import compare


def case(set_: str, outcome: str, kw: bool, template: str) -> dict[str, object]:
    return {"set": set_, "outcome": outcome, "keywordFlag": kw, "template": template}


def test_counts_each_kind_of_agreement_and_names_the_templates() -> None:
    cases = [
        case("fault", "HOLD", True, "f01"),
        case("fault", "FIX", False, "f02"),
        case("fault", "PASS", True, "f03"),
        case("fault", "PASS", False, "f04"),
        case("clean", "HOLD", False, "c01"),
        case("clean", "PASS", True, "c02"),
        case("clean", "PASS", False, "c03"),
    ]
    out = compare(cases)
    m = out["planted_mistakes"]
    keys = ("n", "both_flag", "only_evalproof_flags", "only_keyword_flags", "neither_flags")
    assert tuple(m[k] for k in keys) == (4, 1, 1, 1, 1)
    assert m["templates_only_evalproof"] == {"f02": 1}
    assert m["templates_only_keyword"] == {"f03": 1}
    c = out["correct_replies"]
    assert tuple(c[k] for k in keys) == (3, 0, 1, 1, 1)
