"""Run the share bar, share picture and QR code checks with fake hooks and a fake page."""
from pathlib import Path
import shutil
import subprocess

import pytest


def test_share_javascript_behavior():
    node = shutil.which("node")
    if not node:
        pytest.skip("Node is required for component behavior checks")
    root = Path(__file__).resolve().parents[1]
    out = subprocess.run([node, "--experimental-vm-modules", str(root / "tests/share_behavior.mjs")],
                         cwd=root, capture_output=True, text=True)
    assert out.returncode == 0, out.stderr
