$ErrorActionPreference = 'Stop'
$path = Join-Path $PSScriptRoot 'codemagic.yaml'
$yaml = [IO.File]::ReadAllText($path)
if ($yaml -match '(?m)^\s+bash scripts/check-domain\.sh\s*$') {
    Write-Host 'Native checks already enabled.'
    exit 0
}
$pattern = '(?m)^([ \t]+)xcodegen generate[ \t]*(\r?)$'
if (-not [regex]::IsMatch($yaml, $pattern)) {
    throw 'Cannot find xcodegen generate in codemagic.yaml; leave the workflow unchanged.'
}
$updated = [regex]::Replace($yaml, $pattern, { param($match) $match.Value + "`n" + $match.Groups[1].Value + 'bash scripts/check-domain.sh' + $match.Groups[2].Value })
[IO.File]::WriteAllText($path, $updated, [Text.UTF8Encoding]::new($false))
Write-Host 'Native domain checks enabled in existing workflows.'
