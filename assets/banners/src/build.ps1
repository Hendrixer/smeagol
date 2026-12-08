# Rebuilds the Sméagol channel banners with headless Edge.
#   1. renders the three Sméagol sprites straight from ../../../index.html (cartoon, transparent bg) so the
#      character always matches the live avatar
#   2. paints each banner page (Canvas2D) at its exact upload size into ../
# usage:  powershell -ExecutionPolicy Bypass -File assets\banners\src\build.ps1 [-SkipSprites]
param([switch]$SkipSprites)
$ErrorActionPreference = 'Stop'
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
  Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge not found' }
$src = $PSScriptRoot
$out = Split-Path $src -Parent
$root = Split-Path (Split-Path $out -Parent) -Parent
$url = { param($p) 'file:///' + ($p -replace '\\', '/') }

function Shot($page, $w, $h, $png, $extra = @()) {
  $a = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files',
            "--window-size=$w,$h", '--virtual-time-budget=20000', "--screenshot=$png") + $extra + @($page)
  if (Test-Path $png) { Remove-Item $png -Force }
  $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'   # Edge chatters on stderr; don't treat it as fatal
  & $edge @a 2>&1 | Out-Null
  $ErrorActionPreference = $prev
  Start-Sleep -Milliseconds 300
  if (-not (Test-Path $png)) { throw "render failed: $png" }
  Write-Host "  $png"
}

if (-not $SkipSprites) {
  Write-Host 'sprites (from index.html):'
  New-Item -ItemType Directory -Force "$src\sprites" | Out-Null
  $base = (& $url "$root\index.html") + '?demo=1&hud=0&bg=clear&style=cartoon&mind=off&settle=2.5&dpr=1'
  $sprites = @{ yt = 'mood=precious&pose=-24,6,10'; tw = 'mood=paranoid&pose=-30,2,14'; off = 'mood=smeagol&pose=-12,-4,5' }
  foreach ($k in $sprites.Keys) { Shot "$base&$($sprites[$k])" 1600 1600 "$src\sprites\$k.png" @('--default-background-color=00000000') }
}

Write-Host 'banners:'
Shot (& $url "$src\youtube.html")        2560 1440 "$out\youtube-banner.png"
Shot (& $url "$src\twitch-banner.html")  2400 960  "$out\twitch-profile-banner.png"
Shot (& $url "$src\twitch-offline.html") 1920 1080 "$out\twitch-offline.png"
Shot ((& $url "$src\youtube.html") + '#guides') 2560 1440 "$src\youtube-safezone-check.png"
Shot (& $url "$src\preview-sheet.html")  2000 1890 "$out\preview-sheet.png"
Write-Host 'done.'
