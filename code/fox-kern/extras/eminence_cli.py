"""Read-only release evidence inspection; no deployment or permissions."""
import argparse
import json
import sys
from pathlib import Path
from eminence_gate import evaluate

def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("evidence", type=Path)
    args = parser.parse_args(argv)
    try:
        evidence = json.loads(args.evidence.read_text(encoding="utf-8"))
        if not isinstance(evidence, dict):
            raise ValueError("Evidence must be a JSON object")
        result = evaluate(evidence)
    except (OSError, ValueError, OverflowError, TypeError) as exc:
        print(json.dumps({"ready_for_review": False,
                          "deployment_authorized": False,
                          "error": str(exc)}))
        return 2
    print(json.dumps(result, indent=2))
    return 0 if result["ready_for_review"] else 1

if __name__ == "__main__":
    sys.exit(main())
