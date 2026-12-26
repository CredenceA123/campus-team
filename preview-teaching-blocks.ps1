param()
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:HOST = '127.0.0.1'
$env:PORT = '8791'
$env:CAMPUS_DATA_DIR = Join-Path $PSScriptRoot 'outputs/preview-platform'
$nodeProcess = Start-Process -FilePath (Get-Command node -CommandType Application).Source -ArgumentList 'platform/server.cjs' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru
try {
  $previewUrl = 'http://127.0.0.1:8791'
  for ($attempt = 0; $attempt -lt 50; $attempt++) {
    $nodeProcess.Refresh()
    if ($nodeProcess.HasExited) { throw 'Preview server exited. Check whether port 8791 is in use.' }
    try { $health = Invoke-WebRequest -Uri "$previewUrl/api/health" -UseBasicParsing -TimeoutSec 1 } catch { $health = $null }
    if ($health -and $health.StatusCode -eq 200) {
      Start-Process "$previewUrl/game"
      Write-Host "$previewUrl/game"
      Read-Host 'Press Enter to stop the preview server' | Out-Null
      return
    }
    Start-Sleep -Milliseconds 150
  }
  throw 'Preview server did not respond on port 8791.'
} finally {
  if (!$nodeProcess.HasExited) { Stop-Process -Id $nodeProcess.Id }
}
