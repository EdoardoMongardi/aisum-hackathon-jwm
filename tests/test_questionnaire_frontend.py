"""Run the real questionnaire control handlers without a browser or network."""

import os
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize("script", ["tests/questionnaire_ui.mjs", "tests/questionnaire_flow.mjs"])
def test_questionnaire_frontend(script):
    node = shutil.which("node")
    if not node:
        pytest.skip("Node is required for frontend control tests")
    result = subprocess.run(
        [node, "--experimental-vm-modules", script],
        cwd=ROOT,
        capture_output=True,
        text=True,
        timeout=30,
        env={**os.environ, "NODE_NO_WARNINGS": "1"},
    )
    assert result.returncode == 0, result.stdout + result.stderr
