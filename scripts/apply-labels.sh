#!/usr/bin/env bash
# scripts/apply-labels.sh
# Apply all GitHub labels defined in .github/labels.yml
#
# Usage: bash scripts/apply-labels.sh
# Requires: gh CLI authenticated to the repository

set -euo pipefail

REPO="marketvault01-prog/Terravyr"
LABELS_FILE=".github/labels.yml"

if ! command -v gh &>/dev/null; then
  echo "GitHub CLI (gh) is not installed. Install from: https://cli.github.com"
  exit 1
fi

if ! command -v python3 &>/dev/null; then
  echo "python3 is required to parse YAML."
  exit 1
fi

echo "Applying labels to $REPO from $LABELS_FILE..."

python3 - <<'PYTHON'
import subprocess, sys, re

with open(".github/labels.yml") as f:
    content = f.read()

# Extract label blocks
blocks = re.findall(r'- name: "(.+?)"\s+color: "(.+?)"\s+description: "(.+?)"', content, re.DOTALL)

success = 0
skip = 0
fail = 0

for name, color, description in blocks:
    try:
        # Try create first; if it exists, update
        result = subprocess.run(
            ["gh", "label", "create", "--repo", "marketvault01-prog/Terravyr",
             name, "--color", color, "--description", description, "--force"],
            capture_output=True, text=True
        )
        if result.returncode == 0:
            print(f"  ✓ {name}")
            success += 1
        else:
            print(f"  ✗ {name}: {result.stderr.strip()}")
            fail += 1
    except Exception as e:
        print(f"  ! {name}: {e}")
        fail += 1

print(f"\nDone: {success} created/updated, {skip} skipped, {fail} failed.")
PYTHON
