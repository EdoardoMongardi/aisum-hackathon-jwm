"""C imports every component from static/js/components/index.js, so it must export them all."""
import re
from pathlib import Path

COMPONENTS_DIR = Path(__file__).resolve().parents[1] / "static" / "js" / "components"
INDEX = COMPONENTS_DIR / "index.js"
COMPONENTS = {"PersonaImage", "PersonaCard", "PersonaFaceCard", "ProductCard", "LadderPicker",
              "TicketPile", "ScratchTicket", "CardShare", "ShareButton", "RevealComposer"}


def test_index_exports_every_component():
    text = INDEX.read_text(encoding="utf-8")
    exported = {name.strip() for block in re.findall(r"export\s*\{([^}]*)\}", text)
                for name in block.split(",") if name.strip()}
    missing = COMPONENTS - exported
    assert not missing, f"static/js/components/index.js doesn't export {sorted(missing)}"


def test_index_points_only_at_files_that_exist():
    text = INDEX.read_text(encoding="utf-8")
    missing = [f for f in re.findall(r"from\s+'\./([^']+)'", text)
               if not (COMPONENTS_DIR / f).exists()]
    assert not missing, f"static/js/components/index.js imports missing files {missing}"


def test_component_relative_imports_resolve_against_the_merged_app():
    js = COMPONENTS_DIR.parent
    for module in js.rglob("*.js"):
        text = module.read_text(encoding="utf-8")
        imports = re.findall(r"(?:from\s*|import\s*\()['\"](\.[^'\"]+)['\"]", text)
        for target in imports:
            assert (module.parent / target).is_file(), f"{module.name}: missing {target}"
