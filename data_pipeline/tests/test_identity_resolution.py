from kg_pipeline.preprocessing.identity_resolution import SharedIdentityIndex, equivalent, resolve_conflict


def test_mixed_source_stable_id_and_alias_resolution_is_deterministic():
    index = SharedIdentityIndex()
    structured = {"identifier": "AST-001", "aliases": ["compressor alpha"]}
    index.register("Asset", structured, structured, "Asset:ast-001")
    document = {"canonical_id": "AST-001", "aliases": ["Compressor Alpha"]}
    match = index.match("Asset", document, document)
    assert match and match.canonical_id == "Asset:ast-001"
    assert match.reason.startswith("stable identifier")
    assert index.match("Team", document, document) is None


def test_ambiguous_alias_and_namespace_conflict_are_not_merged():
    index = SharedIdentityIndex()
    index.register("Asset", {"identifier": "A-1", "aliases": ["shared"]}, {"identifier": "A-1", "aliases": ["shared"]}, "Asset:a1")
    index.register("Asset", {"identifier": "A-2", "aliases": ["shared"]}, {"identifier": "A-2", "aliases": ["shared"]}, "Asset:a2")
    ambiguous = {"aliases": ["shared"]}
    assert index.match("Asset", ambiguous, ambiguous) is None
    assert index.match("Asset", {"canonical_id": "A-1"}, {"canonical_id": "A-1", "identifier_namespace": "other"}) is None


def test_conflicts_require_explicit_deterministic_policy():
    candidates = [
        {"value": 10, "source": "source-a", "confidence": .7, "valid_at": "2026-01-01"},
        {"value": 12, "source": "source-b", "confidence": .9, "valid_at": "2026-02-01"},
    ]
    assert resolve_conflict(candidates, None) is None
    assert resolve_conflict(candidates, {"mode": "source_precedence", "sources": ["source-a", "source-b"]})[0] == 10
    assert resolve_conflict(candidates, {"mode": "latest_valid"})[0] == 12
    assert resolve_conflict(candidates, {"mode": "confidence"})[0] == 12
    assert equivalent(10, 10.0) and not equivalent(10, 10.0, "hours", "minutes")
