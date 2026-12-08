#!/usr/bin/env python3
"""Check */SKILL.md files against the Agent Skills specification (agentskills.io/specification),
mirroring the checks of the reference validator (skills-ref): allowed top-level fields,
name format and folder match, description and compatibility length, metadata as
string-to-string map, allowed-tools as a string.

Usage: python3 scripts/validate_spec.py [ROOT]   (exit 1 if any skill fails)

Covers every SKILL.md in the repo, including the nested api-skill collection.
Skills in KNOWN_EXCEPTIONS are reported but don't fail the run; remove an entry
once its skill is fixed.
"""
import re
import sys
from pathlib import Path

import yaml

ALLOWED = {"name", "description", "license", "compatibility", "metadata", "allowed-tools"}
KNOWN_EXCEPTIONS = {
    # Description is 1,066 characters (spec max 1,024). Older copy of the Kane CLI
    # skill, which ships from LambdaTest/kane-cli; not in any marketplace pack.
    "kanecli-skill",
}
NAME = re.compile(r"^(?!-)(?!.*--)[a-z0-9-]{1,64}(?<!-)$")


def check(path: Path) -> list[str]:
    errs = []
    text = path.read_text()
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not m:
        return ["no YAML frontmatter"]
    try:
        fm = yaml.safe_load(m.group(1)) or {}
    except yaml.YAMLError as e:
        return [f"YAML error: {e}"]
    extra = set(fm) - ALLOWED
    if extra:
        errs.append(f"unexpected fields: {sorted(extra)}")
    name = fm.get("name")
    if not isinstance(name, str) or not NAME.match(name):
        errs.append(f"invalid name: {name!r}")
    elif name != path.parent.name:
        errs.append(f"name {name!r} does not match folder {path.parent.name!r}")
    desc = fm.get("description")
    if not isinstance(desc, str) or not (1 <= len(desc) <= 1024):
        errs.append("description missing or not 1 to 1024 characters")
    comp = fm.get("compatibility")
    if comp is not None and (not isinstance(comp, str) or not (1 <= len(comp) <= 500)):
        errs.append("compatibility not 1 to 500 characters")
    meta = fm.get("metadata")
    if meta is not None and (not isinstance(meta, dict) or not all(isinstance(k, str) and isinstance(v, str) for k, v in meta.items())):
        errs.append("metadata must map strings to strings")
    tools = fm.get("allowed-tools")
    if tools is not None and not isinstance(tools, str):
        errs.append("allowed-tools must be a space-separated string")
    return errs


def main() -> int:
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".")
    files = sorted(f for f in root.glob("**/SKILL.md") if ".git" not in f.parts)
    failed = known = 0
    for f in files:
        errs = check(f)
        if errs and f.parent.name in KNOWN_EXCEPTIONS:
            known += 1
            print(f"KNOWN {f.parent.name}: {'; '.join(errs)}")
        elif errs:
            failed += 1
            print(f"FAIL {f.parent.name}: {'; '.join(errs)}")
    print(f"{len(files) - failed - known}/{len(files)} pass, {known} known exception(s), {failed} failure(s)")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
