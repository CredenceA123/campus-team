$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$work = Join-Path $root 'work'
$outDir = Join-Path $root 'outputs'
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir | Out-Null }

$utf8 = New-Object System.Text.UTF8Encoding($false)
function Read-Work($name) {
    return [System.IO.File]::ReadAllText((Join-Path $work $name), $utf8)
}

$page = Read-Work 'page.html'
$license = Read-Work 'license.txt'
$three = Read-Work 'three.js'
$scene = Read-Work 'scene.js'
$glyphs = Read-Work 'glyphs.json'
$play = Read-Work 'play.js'
$ball = Read-Work 'basketball.js'
$heli = Read-Work 'heli.js'

$scene = $scene.Replace('GATE_CONTOURS', $glyphs)
$scene = [System.Text.RegularExpressions.Regex]::Replace($scene, 'ATLAS_(\w+)', {
    param($m)
    $id = $m.Groups[1].Value
    $bytes = [System.IO.File]::ReadAllBytes((Join-Path $work "$id.jpg"))
    return [System.Convert]::ToBase64String($bytes)
})

$html = $page.Replace('/*THREE*/', "/*$license*/`n$three").Replace('/*CODE*/', "$scene`n$play`n$ball`n$heli")
$outFile = Join-Path $outDir '介休一中·校园漫游.html'
[System.IO.File]::WriteAllText($outFile, $html, $utf8)
Write-Host "Built: $outFile ($([Math]::Round((Get-Item $outFile).Length / 1MB, 2)) MB)"
