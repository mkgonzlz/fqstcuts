# Installs FqstCuts on this computer, or repairs it. Your edits are kept in another folder and are never touched.
& {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  $site = 'https://mkgonzlz.github.io/fqstcuts/'; $dir = Join-Path $env:LOCALAPPDATA 'FqstCuts'; $ver = '45.8.2'; $sum = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
  Write-Host ''; Write-Host '  Installing FqstCuts. It takes about 2 minutes.' -ForegroundColor White
  try {
  Get-Process FqstCuts -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep -Milliseconds 800
  $mark = Join-Path $dir 'engine.txt'; $have = if (Test-Path $mark) { (Get-Content $mark -Raw).Trim() } else { '' }
  if ($have -ne $ver -or -not (Test-Path (Join-Path $dir 'FqstCuts.exe'))) {
    $tmp = Join-Path $env:TEMP ('fqstcuts-' + [guid]::NewGuid().ToString('N')); New-Item -ItemType Directory -Path $tmp | Out-Null; $zip = Join-Path $tmp 'engine.zip'
    Write-Host '  1 of 3  Downloading (about 130 MB)'
    & curl.exe -L --fail --retry 4 --progress-bar -o $zip "https://github.com/electron/electron/releases/download/v$ver/electron-v$ver-win32-x64.zip"
    if ($LASTEXITCODE -ne 0) { throw 'The download did not finish. Check your internet and paste the line again.' }
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $sum) { throw 'The download was damaged. Paste the line again.' }
    Write-Host '  2 of 3  Unpacking'
    $new = "$dir.new"; if (Test-Path $new) { Remove-Item $new -Recurse -Force }
    Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory($zip, $new)
    Rename-Item (Join-Path $new 'electron.exe') 'FqstCuts.exe'; Set-Content (Join-Path $new 'engine.txt') $ver
    if (Test-Path $dir) { Remove-Item $dir -Recurse -Force }; Rename-Item $new 'FqstCuts'; Remove-Item $tmp -Recurse -Force
  } else { Write-Host '  1 and 2 of 3 are already done' }
  Write-Host '  3 of 3  Setting it up'
  $app = Join-Path $dir 'resources\app'; New-Item -ItemType Directory -Path $app -Force | Out-Null
  foreach ($f in 'package.json', 'boot.js', 'program.js', 'preload.js', 'site.json', 'icon.ico') { Invoke-WebRequest -UseBasicParsing "${site}desktop/${f}?$(Get-Random)" -OutFile (Join-Path $app $f) }
  $sh = New-Object -ComObject WScript.Shell
  foreach ($p in [Environment]::GetFolderPath('Desktop'), (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs')) { $s = $sh.CreateShortcut((Join-Path $p 'FqstCuts.lnk')); $s.TargetPath = Join-Path $dir 'FqstCuts.exe'; $s.WorkingDirectory = $dir; $s.IconLocation = Join-Path $app 'icon.ico'; $s.Save() }
  Start-Process (Join-Path $dir 'FqstCuts.exe')
  Write-Host ''; Write-Host '  Done. FqstCuts is opening, and its icon is on your desktop.' -ForegroundColor Green; Write-Host '  You can close this window.'
  } catch { Write-Host ''; Write-Host "  It stopped: $($_.Exception.Message)" -ForegroundColor Red; Write-Host '  Your edits are safe. Send Claude a picture of this window.' }
}
