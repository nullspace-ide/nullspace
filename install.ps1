# Nullspace IDE Installer for Windows
# Usage:
#   irm https://raw.githubusercontent.com/nullspace-ide/nullspace/main/install.ps1 | iex
# Optional environment variables:
#   $env:NULLSPACE_FROM_SOURCE = "1"
#   $env:NULLSPACE_INSTALL_DIR = "$env:LOCALAPPDATA\Programs\Nullspace"

function Add-NullspaceUserPath {
    param([string]$Dir)
    $currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
    if (-not $currentPath) { $currentPath = "" }
    $parts = $currentPath.Split(";") | Where-Object { $_ -ne "" }
    if ($parts -notcontains $Dir) {
        $newPath = ($parts + $Dir) -join ";"
        [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
        $env:Path = "$env:Path;$Dir"
        Write-Host "  [+] Added $Dir to User PATH" -ForegroundColor Gray
    }
}

function New-NullspaceShortcut {
    param(
        [string]$ShortcutPath,
        [string]$TargetPath,
        [string]$IconPath
    )
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut($ShortcutPath)
    $shortcut.TargetPath = $TargetPath
    $shortcut.WorkingDirectory = Split-Path -Parent $TargetPath
    if (Test-Path $IconPath) {
        $shortcut.IconLocation = $IconPath
    }
    $shortcut.Description = "Nullspace Code Editor"
    $shortcut.Save()
}

function Install-Nullspace {
    $ErrorActionPreference = "Stop"
    $Repo = "nullspace-ide/nullspace"
    $RepoUrl = "https://github.com/$Repo.git"
    $ReleaseApi = "https://api.github.com/repos/$Repo/releases/latest"
    $FromSource = ($env:NULLSPACE_FROM_SOURCE -eq "1" -or $env:NULLSPACE_FROM_SOURCE -eq "true")
    $InstallDir = if ($env:NULLSPACE_INSTALL_DIR) { $env:NULLSPACE_INSTALL_DIR } else { "$env:LOCALAPPDATA\Programs\Nullspace" }

    Write-Host ""
    Write-Host "  nullspace - Windows Installer" -ForegroundColor White
    Write-Host "  https://github.com/$Repo" -ForegroundColor DarkGray
    Write-Host ""

    $installedFromRelease = $false

    if (-not $FromSource) {
        Write-Host "  [*] Checking latest GitHub Release..." -ForegroundColor Gray
        try {
            $headers = @{ "User-Agent" = "Nullspace-Installer/1.0" }
            $release = Invoke-RestMethod -Uri $ReleaseApi -Headers $headers -TimeoutSec 15
            $asset = $release.assets | Where-Object { $_.name -match "(x64|win).*setup\.exe$" } | Select-Object -First 1
            if (-not $asset) {
                $asset = $release.assets | Where-Object { $_.name -match "\.exe$" } | Select-Object -First 1
            }
            if (-not $asset) {
                $asset = $release.assets | Where-Object { $_.name -match "\.msi$" } | Select-Object -First 1
            }

            if ($asset) {
                $tempFile = Join-Path $env:TEMP $asset.name
                Write-Host "  [*] Downloading $($asset.name) ($($release.tag_name))..." -ForegroundColor White
                Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $tempFile -UseBasicParsing

                Write-Host "  [*] Launching installer..." -ForegroundColor White
                if ($tempFile.EndsWith(".msi")) {
                    Start-Process msiexec.exe -ArgumentList "/i `"$tempFile`"" -Wait
                } else {
                    Start-Process -FilePath $tempFile -Wait
                }

                Remove-Item -Force -ErrorAction SilentlyContinue $tempFile
                $installedFromRelease = $true
                Write-Host ""
                Write-Host "  [OK] Nullspace installed successfully!" -ForegroundColor Green
            }
        } catch {
            Write-Host "  [!] No prebuilt Windows release found yet. Falling back to building from source..." -ForegroundColor Yellow
        }
    }

    if (-not $installedFromRelease) {
        foreach ($tool in @("git", "node", "cargo")) {
            if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
                throw "Required tool '$tool' was not found in PATH. Please install Git, Node.js, and Rust (rustup.rs) first."
            }
        }

        $pnpmCmd = if (Get-Command "pnpm.cmd" -ErrorAction SilentlyContinue) { "pnpm.cmd" }
                   elseif (Get-Command "pnpm" -ErrorAction SilentlyContinue) { "pnpm" }
                   else {
                       Write-Host "  [*] Enabling pnpm via corepack..." -ForegroundColor Gray
                       corepack enable
                       "pnpm.cmd"
                   }

        $buildRoot = Join-Path $env:TEMP "nullspace-build-$(Get-Date -Format 'yyyyMMddHHmmss')"
        Write-Host "  [*] Cloning $RepoUrl..." -ForegroundColor Gray
        git clone --depth 1 $RepoUrl $buildRoot

        Push-Location $buildRoot
        try {
            Write-Host "  [*] Installing frontend dependencies..." -ForegroundColor Gray
            & $pnpmCmd install

            Write-Host "  [*] Building Nullspace Windows installer & binary..." -ForegroundColor White
            & $pnpmCmd tauri:build

            $nsisExe = Get-ChildItem "src-tauri\target\release\bundle\nsis\*.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($nsisExe) {
                Write-Host "  [*] Running built Windows installer ($($nsisExe.Name))..." -ForegroundColor White
                Start-Process -FilePath $nsisExe.FullName -Wait
            } else {
                New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
                Copy-Item "src-tauri\target\release\nullspace.exe" (Join-Path $InstallDir "nullspace.exe") -Force
                Copy-Item "src-tauri\icons\icon.ico" (Join-Path $InstallDir "icon.ico") -Force

                $exePath = Join-Path $InstallDir "nullspace.exe"
                $icoPath = Join-Path $InstallDir "icon.ico"

                Add-NullspaceUserPath -Dir $InstallDir

                $startMenu = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Nullspace.lnk"
                $desktop = Join-Path ([Environment]::GetFolderPath("Desktop")) "Nullspace.lnk"
                New-NullspaceShortcut -ShortcutPath $startMenu -TargetPath $exePath -IconPath $icoPath
                New-NullspaceShortcut -ShortcutPath $desktop -TargetPath $exePath -IconPath $icoPath
            }
        } finally {
            Pop-Location
            Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $buildRoot
        }

        Write-Host ""
        Write-Host "  [OK] Nullspace installed! Launch it from your Start Menu, Desktop, or run 'nullspace'." -ForegroundColor Green
    }
}

Install-Nullspace
