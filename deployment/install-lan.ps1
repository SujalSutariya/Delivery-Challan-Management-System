$ErrorActionPreference='Stop'
try {
 $root=Split-Path -Parent $PSScriptRoot
 Set-Location -LiteralPath $root
 $node=(Get-Command node.exe).Source
 $npm=(Get-Command npm.cmd).Source
 $index=Get-Content server/src/index.js -Raw
 $auth=Get-Content server/src/authRoutes.js -Raw
 if($index -notmatch 'app\.use\(lanGuard\)' -or $index -notmatch 'registerLanFrontend\(app\)' -or $index -notmatch 'startSpiServer\(app,\s*PORT\)' -or $auth -notmatch 'SPI_LAN_IP' -or $auth -notmatch 'secure:\s*req\.secure') {throw 'Complete the index.js and authRoutes.js edits in LAN_UPDATE.md first.'}
 if((Read-Host 'Stop all SPI servers and create a verified backup first. Type YES to confirm') -cne 'YES'){throw 'Cancelled'}
 $ip=(Read-Host 'Enter main PC private IPv4 address (reserve it on router first)').Trim()
 if($ip -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)' -or -not (Get-NetIPAddress -AddressFamily IPv4 | Where-Object IPAddress -eq $ip)){throw 'IP must be an assigned private IPv4 address'}
 $db=(Read-Host 'Paste exact database path from Backup page').Trim().Trim('"')
 $db=(Resolve-Path -LiteralPath $db).ProviderPath
 & $node server/src/checkLanDb.js $db
 if($LASTEXITCODE -ne 0){throw 'Database verification failed'}
 if((Read-Host 'Do record counts match? Type YES') -cne 'YES'){throw 'Cancelled'}
 & $npm run build --prefix client
 if($LASTEXITCODE -ne 0){throw 'Frontend build failed'}
 $secretDir=Join-Path $env:LOCALAPPDATA 'SPI-LAN'
 New-Item -ItemType Directory -Path $secretDir -Force | Out-Null
 # Private key and password stay in the server user's profile, never on client PCs.
 $configFile=Join-Path $root 'deployment.lan.local.json'
 $privateConfig=Join-Path $secretDir 'connection.json'
 $pfx=Join-Path $secretDir 'server.pfx'
 if((Test-Path $privateConfig) -or (Test-Path $pfx)){throw 'Existing LAN certificate/config found. Keep it; use Start-SPI-LAN.cmd. For IP/certificate changes contact administrator.'}
 $pw=[Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N')
 $secure=ConvertTo-SecureString $pw -AsPlainText -Force
 $cert=New-SelfSignedCertificate -Subject "CN=$ip" -TextExtension @("2.5.29.17={text}IPAddress=$ip","2.5.29.37={text}1.3.6.1.5.5.7.3.1") -KeyAlgorithm RSA -KeyLength 2048 -HashAlgorithm SHA256 -KeyExportPolicy Exportable -CertStoreLocation Cert:\CurrentUser\My -NotAfter (Get-Date).AddYears(2)
 Export-PfxCertificate -Cert $cert -FilePath $pfx -Password $secure | Out-Null
 $public=Join-Path $root 'deployment\SPI-LAN-public.cer'
 Export-Certificate -Cert $cert -FilePath $public -Force | Out-Null
 Import-Certificate -FilePath $public -CertStoreLocation Cert:\CurrentUser\Root | Out-Null
 $json=@{databasePath=$db;ip=$ip;pfx=$pfx;password=$pw} | ConvertTo-Json
 [IO.File]::WriteAllText($privateConfig,$json,(New-Object System.Text.UTF8Encoding($false)))
 # Root config contains only a pointer; no key or password is stored in the project.
 [IO.File]::WriteAllText($configFile,(@{privateConfig=$privateConfig}|ConvertTo-Json),(New-Object System.Text.UTF8Encoding($false)))
 $desktop=[Environment]::GetFolderPath('Desktop')
 $shell=New-Object -ComObject WScript.Shell
 $shortcut=$shell.CreateShortcut((Join-Path $desktop 'SPI Delivery Challan LAN.lnk'))
 $shortcut.TargetPath=$env:ComSpec
 $shortcut.Arguments='/d /c ""'+(Join-Path $root 'Start-SPI-LAN.cmd')+'""'
 $shortcut.WorkingDirectory=$root
 $shortcut.IconLocation=(Join-Path $root 'deployment\spi.ico')+',0'
 $shortcut.Save()
 Write-Host "URL: https://${ip}:4000"
 Write-Host "Public certificate SHA256: $((Get-FileHash $public -Algorithm SHA256).Hash)"
 Write-Host 'Configure the firewall as described in LAN_UPDATE.md. Then use the desktop shortcut.'
} catch {Write-Host $_.Exception.Message -ForegroundColor Red; exit 1}
