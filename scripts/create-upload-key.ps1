<#
  Creates the Play Store upload key, once, on your own computer, and saves it as two
  encrypted GitHub secrets for the "Android Play Store bundle" workflow.

    powershell -File scripts/create-upload-key.ps1

  Keep the .jks file and its password somewhere safe outside this folder. Google can reset a
  lost upload key when Play App Signing is on, but it takes days.
#>
param(
  [string]$Folder = (Join-Path $HOME 'daynori-keys'),
  [string]$Repository = 'mkamrul9/dayNori'
)
$ErrorActionPreference = 'Stop'
$file = Join-Path $Folder 'daynori-upload.jks'
if (Test-Path $file) { throw "A key already exists at $file. It was not replaced." }

$keytool = (Get-Command keytool -ErrorAction SilentlyContinue).Source
if (-not $keytool -and $env:JAVA_HOME) { $keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe' }
if (-not $keytool -or -not (Test-Path $keytool)) { throw 'Java is needed. Install JDK 17, then run this again.' }

New-Item -ItemType Directory -Force $Folder | Out-Null
$secure = Read-Host 'Choose a password for the key (at least 12 characters)' -AsSecureString
$password = [Net.NetworkCredential]::new('', $secure).Password
if ($password.Length -lt 12) { throw 'Use at least 12 characters.' }

try {
  # Passed through the environment, so the password never appears in the process list.
  $env:DAYNORI_KEY_PASSWORD = $password
  & $keytool -genkeypair -v -keystore $file -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 `
    -validity 10000 -dname 'CN=Daynori' '-storepass:env' DAYNORI_KEY_PASSWORD '-keypass:env' DAYNORI_KEY_PASSWORD
  if ($LASTEXITCODE -ne 0) { throw 'The key could not be created.' }

  $env:GH_TOKEN = gh auth token --hostname github.com --user ($Repository.Split('/')[0])
  [Convert]::ToBase64String([IO.File]::ReadAllBytes($file)) |
    gh secret set DAYNORI_UPLOAD_KEYSTORE_BASE64 -R $Repository
  $password | gh secret set DAYNORI_UPLOAD_KEYSTORE_PASSWORD -R $Repository
  if ($LASTEXITCODE -ne 0) { throw "The key is at $file, but the GitHub secrets were not saved." }
} finally {
  Remove-Item Env:DAYNORI_KEY_PASSWORD, Env:GH_TOKEN -ErrorAction SilentlyContinue
}
Write-Host "Done. Back up $file and its password now."
