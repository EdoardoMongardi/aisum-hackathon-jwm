"""Exercise the real standalone tracking helper without a browser or network."""
import base64
from pathlib import Path
import shutil
import subprocess

import pytest


def test_tracking_beacon_fetch_and_failure_paths():
    node = shutil.which("node")
    if not node:
        pytest.skip("Node is required for the JavaScript behavior check")
    source = Path(__file__).resolve().parents[1] / "static/js/components/track.js"
    module = "data:text/javascript;base64," + base64.b64encode(source.read_bytes()).decode()
    script = r"""
import assert from 'node:assert/strict';
const {track} = await import(process.argv[1]);
const calls = [];
Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {
  sendBeacon: (url, body) => { calls.push({url, body}); return true; }
}});
globalThis.fetch = () => { throw new Error('fetch must not run after a successful beacon'); };
track('voted', 'abcdefghjk');
assert.equal(calls[0].url, '/api/events');
assert.deepEqual(JSON.parse(await calls[0].body.text()), {name: 'voted', exchange_id: 'abcdefghjk'});
navigator.sendBeacon = () => false;
globalThis.fetch = (url, options) => {
  calls.push({url, options});
  return Promise.reject(new Error('offline'));
};
track('signed_in');
await new Promise(resolve => setImmediate(resolve));
assert.equal(calls[1].url, '/api/events');
assert.deepEqual(JSON.parse(calls[1].options.body), {name: 'signed_in'});
assert.equal(calls[1].options.keepalive, true);
assert.equal(calls[1].options.method, 'POST');
globalThis.fetch = () => { throw new Error('blocked by browser'); };
assert.doesNotThrow(() => track('signed_in'));
"""
    subprocess.run([node, "--input-type=module", "-e", script, module],
                   check=True, capture_output=True, text=True)
