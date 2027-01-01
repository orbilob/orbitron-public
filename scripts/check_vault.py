#!/usr/bin/env python3
"""Guard against a vault that quietly contradicts itself.

This vault claims, in "05 — HOW WE WORK", that documentation rot is fought
mechanically rather than by good intentions. A vault making that claim with no
guard of its own would be advertising, not practice.

Six checks; the older ones have already caught real defects here:

  1. Broken internal links — a link pointing into nothing sends the reader to
     the wrong place with confidence.
  2. Wiki links — GitHub renders [[these]] as literal text, so navigation
     silently dies for anyone reading on the web rather than in Obsidian.
  3. Callout format — GitHub renders only five alert types, only uppercase,
     and only with the type alone on its line. Anything else shows the reader
     a raw "[!success]" in a grey box.
  4. Withheld vocabulary — two families of words this vault deliberately does
     not use: anything naming where operational credentials live, and the
     execution vocabulary. Both were removed once by hand; a guard is what
     stops them coming back one careless paragraph at a time.
  5. A stale block — the state and the pattern names shown in README.md are
     generated from board.json, chain.json and patterns.json, as are the
     drawings.
     A page claiming a state the project left behind is worse than no page,
     and nothing but a guard notices that it has gone old.
  6. The public page — site/ is held to the same withheld vocabulary in
     English AND in Bulgarian, less the few words of its PAGE_ALLOWS (the
     sealed paper trades are shown there), and every English text must have its
     Bulgarian line (scripts/build_site.py). A page in two languages
     guarded in one is a way around the guard.

Exit 0 = clean. Exit 1 = something to fix, and every line says where.

Run from the vault root:  python3 scripts/check_vault.py
"""

import json
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GITHUB_ALERTS = {"NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"}

LINK = re.compile(r"\[([^\]]*)\]\(([^)]+)\)")

# Words this vault does not use, and why. The pattern is matched
# case-insensitively on whole words; the note is what the reader sees.
WITHHELD = {
    r"api[- ]?key": "names a credential",
    r"private key": "names a credential",
    r"secret key": "names a credential",
    r"access token": "names a credential",
    r"\bpassphrase\b": "names a credential",
    r"\bwallet\b": "names a credential store",
    r"\bkeyring\b": "names a credential store",
    r"\bfreqtrade\b": "execution vocabulary",
    r"\btrading\b": "execution vocabulary",
    r"\btrade[sd]?\b": "execution vocabulary",
    r"\bexchange\b": "execution vocabulary",
    r"\bleverage\b": "execution vocabulary",
    r"\bscalp\w*\b": "execution vocabulary",
    r"\bbroker\b": "execution vocabulary",
    r"\border book\b": "execution vocabulary",
}
WIKI = re.compile(r"\[\[[^\]]+\]\]")
CALLOUT = re.compile(r"^\s*>\s*\[!([^\]]+)\](.*)$")

findings: list[str] = []


def markdown_files() -> list[Path]:
    return sorted(p for p in ROOT.rglob("*.md") if ".git" not in p.parts)


for path in markdown_files():
    where = path.relative_to(ROOT)
    text = path.read_text(encoding="utf-8")

    # 1 — every relative link resolves to a file that exists
    for match in LINK.finditer(text):
        href = match.group(2)
        if href.startswith(("http://", "https://", "mailto:", "#")):
            continue
        target = path.parent / urllib.parse.unquote(href.split("#")[0])
        if not target.exists():
            findings.append(f"{where}: broken link → {href}")

    # 2 — no wiki links; GitHub shows them as raw text
    for match in WIKI.finditer(text):
        findings.append(f"{where}: wiki link (invisible on GitHub) → {match.group(0)}")

    # 4 — vocabulary this vault withholds, deliberately
    for pattern, why in WITHHELD.items():
        for match in re.finditer(pattern, text, re.IGNORECASE):
            line = text.count("\n", 0, match.start()) + 1
            findings.append(
                f"{where}:{line}: withheld word \"{match.group(0)}\" — {why}"
            )

    # 3 — callouts in the form GitHub actually renders
    for number, line in enumerate(text.split("\n"), start=1):
        match = CALLOUT.match(line)
        if not match:
            continue
        kind, trailing = match.group(1), match.group(2).strip()
        if kind not in GITHUB_ALERTS:
            findings.append(
                f"{where}:{number}: callout [!{kind}] is not one of "
                f"{'/'.join(sorted(GITHUB_ALERTS))}"
            )
        elif trailing:
            findings.append(
                f"{where}:{number}: callout [!{kind}] has a title beside it — "
                "GitHub needs the type alone on its line"
            )

# every drawing is valid XML: a bare "&" in a name leaves the reader a broken
# picture, and the freshness check below cannot see it (2027-01-01)
for path in sorted((ROOT / "assets").glob("*.svg")):
    try:
        ET.parse(path)
    except ET.ParseError as error:
        findings.append(f"assets/{path.name}: not a valid drawing — {error}")

# 5 — the generated block and every drawing are not older than their data
sys.path.insert(0, str(ROOT / "scripts"))
import build_readme  # noqa: E402  — imported after ROOT is known

_board = json.loads((ROOT / "board.json").read_text(encoding="utf-8"))
_patterns = json.loads((ROOT / "patterns.json").read_text(encoding="utf-8"))
_chain = json.loads((ROOT / "chain.json").read_text(encoding="utf-8"))
_readme = (ROOT / "README.md").read_text(encoding="utf-8")
_marked = re.search(
    re.escape(build_readme.START) + r".*?" + re.escape(build_readme.END),
    _readme, re.DOTALL,
)
if not _marked:
    findings.append("README.md: the board markers are gone — nothing to keep fresh")
else:
    if _marked.group(0) != build_readme.block(_board, _patterns, _chain):
        findings.append(
            "README.md: the generated block is older than the data behind it — "
            "run python3 scripts/build_readme.py"
        )
    for _name in build_readme.DRAWINGS:
        for _theme in build_readme.THEMES:
            _file = ROOT / "assets" / f"{_name}-{_theme}.svg"
            if not _file.exists() or _file.read_text(
                encoding="utf-8"
            ) != build_readme.drawing(_name, _board, _patterns, _chain, _theme):
                findings.append(
                    f"assets/{_name}-{_theme}.svg: older than the data behind it — "
                    "run python3 scripts/build_readme.py"
                )

# 5b — the QR code carries the page's address (2026-11-13)
import build_qr  # noqa: E402  — same folder, already on the path

for _name in build_qr.stale():
    findings.append(f"{_name}: not the QR code of the page's og:url — "
                    "run python3 scripts/build_qr.py")

# 5c — the wide card carries the same address (2026-11-27)
import build_card  # noqa: E402  — same folder; reads the PNG without an image library

for _name in build_card.stale():
    findings.append(f"{_name}: does not carry the page's og:url — "
                    "run python3 scripts/build_card.py")

# 6 — the public page, in both of its languages
import build_site  # noqa: E402  — same folder, already on the path

findings.extend(build_site.check(WITHHELD))

count = len(markdown_files())

if findings:
    for finding in findings:
        print(f"  {finding}")
    print(f"\n❌ {len(findings)} finding(s) across {count} documents.")
    sys.exit(1)

print(f"✅ Clean — {count} documents, no broken links, "
      f"GitHub-safe, nothing withheld leaked, every drawing, the QR code and the card fresh, "
      f"the page whole in both languages.")
