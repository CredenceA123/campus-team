param([string]$Build = "$PSScriptRoot/../outputs/Win/Windows")
$ErrorActionPreference = 'Stop'
$app = (Resolve-Path -LiteralPath "$Build/Campus/Binaries/Win64/Campus.exe").Path
$log = Join-Path ([IO.Path]::GetTempPath()) ("Jiezi-" + [Guid]::NewGuid() + ".log")
$game = Start-Process -FilePath $app -WindowStyle Hidden -PassThru -ArgumentList @(
    '-CampusTest', '-nullrhi', '-nosound', '-unattended', '-nosplash', "-abslog=`"$log`""
)
if (!$game.WaitForExit(150000)) {
    $game.Kill()
    throw "Timeout. See $log"
}
$report = Get-Content -LiteralPath $log -Raw
if ($report -notmatch 'CAMPUS GC fire PASS' -or $report -notmatch 'CAMPUS four districts PASS' -or $report -notmatch 'JIEZI WALLS scars=[1-9]' -or $report -notmatch 'JIEZI REBREAK PASS' -or $report -notmatch 'SLAB TEST dropped=[0-9]+ chained=[1-9]' -or $report -notmatch 'JIEZI PANELS [0-9]+ crater [0-9]+' -or $game.ExitCode -ne 0 -or $report -notmatch 'JIEZI PASS fracture motion walk resume reset throw' -or $report -match 'JIEZI FAIL|Fatal error:') {
    throw "Campus test failed. See $log"
}
Select-String -LiteralPath $log -Pattern 'CAMPUS GC fire PASS|CAMPUS loaded|CAMPUS four districts|JIEZI READY|JIEZI REBREAK PASS|SLAB TEST|JIEZI PANELS|JIEZI PASS'