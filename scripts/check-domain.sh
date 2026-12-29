#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
temp="$(mktemp -d)"
trap 'rm -rf "$temp"' EXIT
xcrun --sdk macosx swiftc -sdk "$(xcrun --sdk macosx --show-sdk-path)" SKYNETLife/DomainRules.swift Tests/DomainChecks.swift -o "$temp/domain-check"
"$temp/domain-check"
