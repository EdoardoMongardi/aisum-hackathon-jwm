"""Run D6 behavior checks with fake hooks/DOM, without C or a network."""
from pathlib import Path
import shutil
import subprocess

import pytest


def test_d6_javascript_behavior():
    node = shutil.which("node")
    if not node:
        pytest.skip("Node is required for component behavior checks")
    root = Path(__file__).resolve().parents[1]
    subprocess.run([node, "--experimental-vm-modules", str(root / "tests/d6_behavior.mjs")],
                   cwd=root, check=True, capture_output=True, text=True)
