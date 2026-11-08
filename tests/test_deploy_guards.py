"""Exercise deploy guards with local Git refs and fake gcloud/curl; never deploy."""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

import pytest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("deploy_env", ROOT / "scripts/deploy_env.py")
ENV = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ENV)
DUMMY = "test-only-mail-password"
SETTINGS = f"TICK_SECRET=test-only-tick\nGMAIL_USER=team@example.test\nGMAIL_APP_PASSWORD={DUMMY}\n"


@pytest.mark.parametrize("encoding", ["utf-8", "utf-8-sig", "utf-16"])
def test_settings_preserve_literals_and_force_production(tmp_path, encoding):
    source, output = tmp_path / ".env", tmp_path / "env.yaml"
    source.write_bytes((SETTINGS + 'VALUE=quotes " and \\ paths : # text\nSTORE=memory\n'
                       'APP_URL=http://localhost:8000\n').encode(encoding))
    ENV.write_settings(source, output)
    values = json.loads(output.read_text())
    assert values["VALUE"] == 'quotes " and \\ paths : # text'
    assert values["STORE"] == "firestore"
    assert values["APP_URL"] == ENV.APP_URL
    assert output.stat().st_mode & 0o777 == 0o600


def test_invalid_config_is_rejected_without_values_or_output(tmp_path):
    source, output = tmp_path / ".env", tmp_path / "env.yaml"
    source.write_text(SETTINGS.replace(f"GMAIL_APP_PASSWORD={DUMMY}", "GMAIL_APP_PASSWORD="))
    with pytest.raises(ValueError, match="GMAIL_APP_PASSWORD"):
        ENV.write_settings(source, output)
    assert not output.exists()
    source.write_text(SETTINGS + "invalid-line-with-sensitive-content")
    with pytest.raises(ValueError) as error:
        ENV.write_settings(source, output)
    assert str(error.value) == "Invalid setting on line 4"


@pytest.fixture
def deploy(tmp_path):
    repo, commands = tmp_path / "repo", tmp_path / "bin"
    repo.mkdir(); commands.mkdir()
    (repo / "scripts").mkdir()
    for name in ("deploy.sh", "deploy_env.py"):
        shutil.copy2(ROOT / "scripts" / name, repo / "scripts" / name)
    check = repo / "scripts/check.sh"
    check.write_text("#!/bin/sh\nexit 0\n"); check.chmod(0o755)
    (repo / ".gitignore").write_text(".env\n")
    (repo / ".env").write_text(SETTINGS)
    real_git = shutil.which("git")
    env = dict(os.environ, GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1",
               PYTHON=sys.executable, PATH=str(commands) + os.pathsep + os.environ["PATH"],
               CAPTURE=str(tmp_path / "capture.json"), HEALTH=str(tmp_path / "health"))
    for key in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"):
        env.pop(key, None)

    def git(*args):
        subprocess.run([real_git, *args], cwd=repo, env=env,
                       check=True, capture_output=True, text=True)

    git("init", "-b", "main")
    git("add", ".")
    git("-c", "user.name=Test", "-c", "user.email=test@example.test", "commit", "-m", "fixture")
    git("update-ref", "refs/remotes/origin/main", "HEAD")
    wrappers = {
        "git": f'#!/bin/sh\nif [ "$1" = fetch ]; then exit 0; fi\nexec "{real_git}" "$@"\n',
        "gcloud.py": '''import json, os, pathlib, sys
args = sys.argv[1:]
p = pathlib.Path(args[args.index('--env-vars-file') + 1])
pathlib.Path(os.environ['CAPTURE']).write_text(json.dumps({
    'args': args, 'settings': json.loads(p.read_text()), 'path': str(p),
    'mode': p.stat().st_mode & 0o777}))
sys.exit(int(os.environ.get('GCLOUD_FAIL', '0')))
''',
        # A sh wrapper: a #! line can't name a Python whose path has a space in it.
        "gcloud": f'#!/bin/sh\nexec "{sys.executable}" "{commands / "gcloud.py"}" "$@"\n',
        "curl": '#!/bin/sh\ntouch "$HEALTH"\nexit "${CURL_FAIL:-0}"\n',
    }
    for name, code in wrappers.items():
        path = commands / name; path.write_text(code); path.chmod(0o755)

    def run():
        return subprocess.run(["bash", "scripts/deploy.sh"], cwd=repo, env=env,
                              capture_output=True, text=True)

    return repo, env, git, run


@pytest.mark.parametrize("guard", ["branch", "dirty", "mismatch", "missing-mail"])
def test_deploy_refuses_before_cloud_calls(deploy, guard):
    repo, env, git, run = deploy
    if guard == "branch":
        git("switch", "-c", "task")
    elif guard == "dirty":
        (repo / "uncommitted").write_text("work")
    elif guard == "mismatch":
        git("update-ref", "-d", "refs/remotes/origin/main")
    else:
        (repo / ".env").write_text("TICK_SECRET=test-only-tick\n")
    result = run()
    assert result.returncode != 0
    assert not Path(env["CAPTURE"]).exists()
    assert DUMMY not in result.stdout + result.stderr


@pytest.mark.parametrize("failure", [None, "GCLOUD_FAIL", "CURL_FAIL"])
def test_deploy_flags_cleanup_and_health_result(deploy, failure):
    repo, env, git, run = deploy
    if failure:
        env[failure] = "1"
    result = run()
    assert (result.returncode == 0) == (failure is None)
    capture = json.loads(Path(env["CAPTURE"]).read_text())
    assert capture["settings"]["STORE"] == "firestore"
    assert capture["mode"] == 0o600
    assert not Path(capture["path"]).exists()
    assert not Path(capture["path"]).is_relative_to(repo)
    args = capture["args"]
    for flag, value in (("--min-instances", "1"), ("--max-instances", "2"),
                        ("--concurrency", "40")):
        assert args[args.index(flag) + 1] == value
    assert "--cpu-boost" in args
    assert Path(env["HEALTH"]).exists() == (failure != "GCLOUD_FAIL")
    assert DUMMY not in result.stdout + result.stderr


def test_duplicate_settings_match_app_first_value_semantics(tmp_path):
    source = tmp_path / ".env"
    source.write_text(SETTINGS + "VALUE=first\nVALUE=second\n")
    assert ENV.read_settings(source)["VALUE"] == "first"
