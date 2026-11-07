"""Stand-in settings for tests.

The app refuses to start without its settings. Tests get harmless fake values, set
before the app is imported, so they never use a real key and never reach AISUM's
services, on a laptop or in CI. (src/config.py only fills in values that are missing.)
"""
import os

STAND_INS = {
    "MCP_URL": "https://mcp.invalid/mcp",
    "MCP_API_KEY": "test-mcp-key",
    "OPENAI_BASE_URL": "https://llm.invalid/v1",
    "OPENAI_API_KEY": "test-llm-key",
    "MODEL": "test-model",
    "FIREBASE_API_KEY": "test-firebase-api-key",
    "FIREBASE_AUTH_DOMAIN": "test-project.firebaseapp.com",
    "FIREBASE_PROJECT_ID": "test-project",
    "FIREBASE_STORAGE_BUCKET": "test-project.firebasestorage.app",
    "FIREBASE_MESSAGING_SENDER_ID": "0",
    "FIREBASE_APP_ID": "test-app-id",
}
os.environ.update(STAND_INS)
