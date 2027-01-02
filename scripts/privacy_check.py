"""Pre-push privacy audit script for beta-atlas.

Ensures zero references to private strategies, live trading accounts,
broker credentials, or parent workspace paths exist anywhere in the repo.
"""

from __future__ import annotations

import pathlib
import re
import sys

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent

FORBIDDEN_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("private_strategy_id", re.compile(r"\b_s0\d\b|\bs09\b", re.IGNORECASE)),
    ("broker_name", re.compile(r"webull", re.IGNORECASE)),
    ("live_trading_terms", re.compile(r"實倉|微牛|真錢下單|openclaw", re.IGNORECASE)),
    ("credential_paths", re.compile(r"\.credentials|token\.txt|app_secret|private_key", re.IGNORECASE)),
    ("parent_workspace_path", re.compile(r"c:[\\/]+Users[\\/]+sam36|sam36[\\/]+\.openclaw", re.IGNORECASE)),
    (
        "meta_cv_leak",
        re.compile(
            r"Resume\s*/\s*CV|Bullet Points\s*\(Ready to Copy\)|\bCV\b|\bresume\b|求職|履歷|簡歷|面試",
            re.IGNORECASE,
        ),
    ),
]

SKIP_DIRS = {
    ".git",
    "node_modules",
    ".next",
    "out",
    "__pycache__",
    ".pytest_cache",
    ".venv",
    "venv",
}

TEXT_EXTENSIONS = {
    ".py",
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".mjs",
    ".json",
    ".yml",
    ".yaml",
    ".md",
    ".css",
    ".txt",
    ".toml",
}


def scan_repo(root: pathlib.Path = REPO_ROOT) -> list[str]:
    """Return a list of human-readable violation strings."""
    violations: list[str] = []
    self_path = pathlib.Path(__file__).resolve()

    for path in root.rglob("*"):
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if not path.is_file() or path.resolve() == self_path:
            continue
        if path.suffix.lower() not in TEXT_EXTENSIONS:
            continue
        # Generated market data JSON does not hold code/comments; skip huge price matrix
        if path.name == "universe_prices.json":
            continue
        try:
            content = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue

        rel = path.relative_to(root)
        for label, pattern in FORBIDDEN_PATTERNS:
            for match in pattern.finditer(content):
                line_no = content[: match.start()].count("\n") + 1
                violations.append(f"[{label}] {rel}:{line_no} -> {match.group(0)!r}")

    return violations


def main() -> int:
    violations = scan_repo()
    if violations:
        print("PRIVACY CHECK FAILED:")
        for v in violations:
            print(" ", v)
        return 1
    print("PRIVACY CHECK PASSED: zero forbidden references detected.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
