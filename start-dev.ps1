# Starts the four module backends and the integrated website, one window each.
# Usage (from the repository root):  ./start-dev.ps1
# Then open http://localhost:5180

$root = $PSScriptRoot
$servers = @(
  @{ Name = 'Catalogue :5002'; Dir = 'modules/shopping';                  Cmd = 'python -m backend.app' },
  @{ Name = 'Budget :5003';    Dir = 'modules/budget';                    Cmd = 'python -m backend.app' },
  @{ Name = 'Products :8002';  Dir = 'modules/shopping/products/backend'; Cmd = 'python -m uvicorn main:app --port 8002' },
  @{ Name = 'Try-On :8000';    Dir = 'modules/tryon/backend';             Cmd = 'python -m uvicorn main:app --port 8000' },
  @{ Name = 'Website :5180';   Dir = 'web';                               Cmd = 'npm run dev' }
)

foreach ($s in $servers) {
  $dir = Join-Path $root $s.Dir
  $title = "Kiroween - $($s.Name)"
  Start-Process powershell -ArgumentList '-NoExit', '-Command', "`$host.UI.RawUI.WindowTitle = '$title'; Set-Location '$dir'; $($s.Cmd)"
  Write-Host "Started $($s.Name)"
}
Write-Host "`nOpen http://localhost:5180 once the servers are up."
