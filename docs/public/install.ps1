# Install weylc, the Weyl compiler, from the latest GitHub release.
#
#   irm https://www.weyl-lang.org/install.ps1 | iex
#
# Environment:
#   WEYL_VERSION   version to install, e.g. 0.1.0 (default: latest release)
#   WEYL_HOME      install prefix (default: %USERPROFILE%\.weyl)
#   WEYL_NO_MODIFY_PATH=1   do not add %WEYL_HOME%\bin to the user PATH
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Repo = 'weyl-lang/weyl'
$WeylHome = if ($env:WEYL_HOME) { $env:WEYL_HOME } else { Join-Path $HOME '.weyl' }

$arch = $env:PROCESSOR_ARCHITECTURE
if ($arch -ne 'AMD64') {
    throw "No prebuilt weylc for '$arch' yet; build from source: https://www.weyl-lang.org/download"
}
$target = 'x86_64-pc-windows-msvc'

if ($env:WEYL_VERSION) {
    $version = $env:WEYL_VERSION.TrimStart('v')
} else {
    $release = Invoke-RestMethod "https://api.github.com/repos/$Repo/releases/latest"
    $version = $release.tag_name.TrimStart('v')
}

$name = "weylc-$version-$target"
$base = "https://github.com/$Repo/releases/download/v$version"
$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("weyl-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $tmp | Out-Null

try {
    Write-Host "weyl-install: downloading weylc $version for $target"
    $zip = Join-Path $tmp "$name.zip"
    Invoke-WebRequest "$base/$name.zip" -OutFile $zip -UseBasicParsing
    $expected = ((Invoke-WebRequest "$base/$name.zip.sha256" -UseBasicParsing).Content -split '\s+')[0]
    $actual = (Get-FileHash $zip -Algorithm SHA256).Hash
    if ($expected.ToLower() -ne $actual.ToLower()) { throw "checksum mismatch for $name.zip" }

    Expand-Archive $zip -DestinationPath $tmp
    New-Item -ItemType Directory -Force -Path $WeylHome | Out-Null
    foreach ($item in 'bin', 'examples', 'LICENSE', 'README.md') {
        $dest = Join-Path $WeylHome $item
        if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
        Copy-Item -Recurse (Join-Path $tmp "$name\$item") $dest
    }
    # Keep a built Lean project (Mathlib is large); refresh its sources.
    $lean = Join-Path $WeylHome 'lean'
    New-Item -ItemType Directory -Force -Path $lean | Out-Null
    Copy-Item -Recurse -Force (Join-Path $tmp "$name\lean\*") $lean
} finally {
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}

$bin = Join-Path $WeylHome 'bin'
Write-Host "weyl-install: installed $(& (Join-Path $bin 'weylc.exe') --version) to $bin"

if ($env:WEYL_NO_MODIFY_PATH -ne '1') {
    $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
    if (-not (($userPath -split ';') -contains $bin)) {
        [Environment]::SetEnvironmentVariable('Path', "$bin;$userPath", 'User')
        $env:Path = "$bin;$env:Path"
        Write-Host "weyl-install: added $bin to the user PATH (new terminals pick it up)"
    }
}

Write-Host ""
Write-Host "Try it:"
Write-Host "  weylc check $WeylHome\examples\toric_boundary.weyl"
Write-Host "  weylc run   $WeylHome\examples\hubbard_dimer_sw.weyl"
