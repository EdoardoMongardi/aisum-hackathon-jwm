"""Run the real questionnaire control handlers without a browser or network."""

import os
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def test_questionnaire_controls():
    node = shutil.which("node")
    if not node:
        pytest.skip("Node is required for frontend control tests")
    result = subprocess.run(
        [node, "--experimental-vm-modules", "tests/questionnaire_ui.mjs"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        timeout=30,
        env={**os.environ, "NODE_NO_WARNINGS": "1"},
    )
    assert result.returncode == 0, result.stdout + result.stderr
