import shutil
import subprocess
from pathlib import Path

import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SUITE_DIR = PROJECT_ROOT / "tests" / "js" / "calculator"
MINIMUM_NODE_MAJOR = 22
TIMEOUT_SECONDS = 300

EXPECTED_SUITES = {
    "codes.test.js",
    "expr.test.js",
    "keys.test.js",
    "programmer.test.js",
    "state.test.js",
}


def _suites():
    """Collect the calculator node suites by explicit path, sorted."""
    return sorted(SUITE_DIR.glob("*.test.js"))


def _node():
    executable = shutil.which("node")
    if executable is None:
        pytest.fail(
            "node is required to run the calculator engine suites; "
            f"install Node {MINIMUM_NODE_MAJOR} or newer"
        )
    return executable


@pytest.fixture(scope="module")
def node_run():
    suites = _suites()
    assert suites, f"no *.test.js suites in {SUITE_DIR}"
    completed = subprocess.run(
        [
            _node(),
            "--test",
            "--test-reporter=tap",
            *(str(path) for path in suites),
        ],
        cwd=PROJECT_ROOT,
        capture_output=True,
        text=True,
        timeout=TIMEOUT_SECONDS,
    )
    return completed, completed.stdout + completed.stderr


def test_calculator_engine_suites_are_present():
    assert {path.name for path in _suites()} == EXPECTED_SUITES


def test_node_is_new_enough():
    completed = subprocess.run(
        [_node(), "--version"], capture_output=True, text=True, timeout=60
    )

    assert completed.returncode == 0, completed.stderr
    raw = completed.stdout.strip().lstrip("v")
    major = int(raw.split(".")[0])
    assert major >= MINIMUM_NODE_MAJOR, (
        f"Node {raw} is too old; the calculator suites need Node "
        f"{MINIMUM_NODE_MAJOR} or newer"
    )


def test_calculator_engine_suites_pass(node_run):
    completed, output = node_run

    assert completed.returncode == 0, f"node --test failed:\n{output}"
    failing = [
        line for line in output.splitlines() if line.lstrip().startswith("not ok")
    ]
    assert failing == [], "failing TAP entries:\n" + "\n".join(failing)


def test_calculator_engine_suites_report_no_skips(node_run):
    _, output = node_run
    summary = [line.strip() for line in output.splitlines() if line.startswith("# ")]

    assert summary, f"no TAP summary in the node output:\n{output}"
    assert "# skipped 0" in summary, output
