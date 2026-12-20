"""Offline release evidence evaluator. Never deploys or grants permissions."""
from math import isfinite

REQUIRED_CHECKS = (
    "unit_tests", "integration_tests", "security_review",
    "rollback_test", "user_journey_tests", "owner_approval",
)

def evaluate(evidence):
    """Return blockers; missing or invalid evidence fails closed.
    Evidence must be independently verified by the calling release system.
    """
    blockers = [key for key in REQUIRED_CHECKS if evidence.get(key) is not True]
    fps = evidence.get("fps_4k")
    if type(fps) not in (int, float) or not isfinite(fps) or fps < 240:
        blockers.append("fps_4k")
    if evidence.get("resolution") != [3840, 2160]:
        blockers.append("resolution")
    if not isinstance(evidence.get("hardware"), str) or not evidence["hardware"].strip():
        blockers.append("hardware")
    return {"ready_for_review": not blockers, "blockers": blockers,
            "deployment_authorized": False}
