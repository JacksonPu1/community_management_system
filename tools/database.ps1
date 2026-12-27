# Run in a normal PowerShell session. Never uses the default MySQL service.
[CmdletBinding()]
param([ValidateSet('Init','Start','Stop','Status','Console','Backup','Verify')][string]$Action='Start',
      [string]$MySqlHome="$env:ProgramFiles\MySQL\MySQL Server 8.0")
$ErrorActionPreference='Stop'
$root=Join-Path $env:LOCALAPPDATA 'JiyeClub'
$base=Join-Path $root 'mysql'
$data=Join-Path $base 'data'
$ini=Join-Path $base 'my.ini'
$admin=Join-Path $base 'admin.cnf'
$initFile=Join-Path $base 'first-start.sql'
$port=33306
$bin=Join-Path $MySqlHome 'bin'
$daemon=Join-Path $bin 'mysqld.exe'
$client=Join-Path $bin 'mysql.exe'
if (!(Test-Path -LiteralPath $daemon -PathType Leaf)) { throw "Expected MySQL 8 at $MySqlHome" }
function New-JiyeSecret {
    $b = New-Object byte[] 24
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($b) } finally { $rng.Dispose() }
    return 'J1x.'+[BitConverter]::ToString($b).Replace('-','').ToLowerInvariant()
}
function Write-JiyeFile([string]$File,[string]$Body) {
    [IO.File]::WriteAllText($File, $Body, [Text.UTF8Encoding]::new($false))
}
function Test-JiyePort {
    $tcp=[Net.Sockets.TcpClient]::new()
    try { return $tcp.ConnectAsync('127.0.0.1',$port).Wait(400) -and $tcp.Connected }
    catch { return $false } finally { $tcp.Dispose() }
}
function Assert-JiyeServer {
    $r=& $client "--defaults-file=$admin" -N -B --raw --connect-timeout=3 -e 'SELECT @@datadir,@@port,VERSION()'
    if ($LASTEXITCODE -ne 0 -or !$r) { throw 'Jiye server identity could not be verified.' }
    $parts=$r.Split([char]9)
    if ($parts[1] -ne "$port" -or [IO.Path]::GetFullPath($parts[0]).TrimEnd('\') -ne $data) { throw 'Not the dedicated Jiye server. Stopped.' }
    Write-Host "MySQL $($parts[2]) on 127.0.0.1:$port  $data"
}
if ($Action -eq 'Init' -and !(Test-Path -LiteralPath $ini)) {
    if (Test-JiyePort) { throw "Port $port is already in use." }
    if (Test-Path -LiteralPath $base) { throw "Existing directory at $base. Check it before initializing." }
    New-Item -Path $base -ItemType Directory -Force | Out-Null
    $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    & icacls.exe $root '/inheritance:r' '/grant:r' "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Failed to restrict access to the private directory.' }
    $sqlRoot=New-JiyeSecret
    $sqlApp=New-JiyeSecret
    $siteUser='site_'+[Guid]::NewGuid().ToString('N').Substring(0,12)
    $sitePassword=New-JiyeSecret
    $m=$MySqlHome.Replace('\','/')
    $d=$base.Replace('\','/')
    Write-JiyeFile $ini @"
[mysqld]
basedir="$m"
datadir="$d/data"
pid-file="$d/mysql.pid"
log-error="$d/mysql.err"
port=$port
bind-address=127.0.0.1
mysqlx=OFF
local-infile=0
secure-file-priv=NULL
skip-log-bin
default-time-zone=+08:00
character-set-server=utf8mb4
collation-server=utf8mb4_0900_ai_ci
innodb-buffer-pool-size=64M
max-connections=48
performance-schema=OFF
"@
    Write-JiyeFile $admin @"
[client]
protocol=tcp
host=127.0.0.1
port=$port
user=root
password=$sqlRoot
default-character-set=utf8mb4
"@
    Write-JiyeFile (Join-Path $root 'app.properties') @"
url=jdbc:mysql://127.0.0.1:$port/jiye_club?sslMode=REQUIRED&connectionTimeZone=Asia/Shanghai&forceConnectionTimeZoneToSession=false&connectTimeout=4000&socketTimeout=15000&allowLoadLocalInfile=false&characterEncoding=UTF-8
username=jiye_app
password=$sqlApp
bootstrap.username=$siteUser
bootstrap.password=$sitePassword
"@
    Write-Host 'First website login: see the bootstrap fields in your private %LOCALAPPDATA%\JiyeClub\app.properties.'
    Write-JiyeFile $initFile @"
ALTER USER 'root'@'localhost' IDENTIFIED BY '$sqlRoot';
CREATE DATABASE IF NOT EXISTS jiye_club DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS 'jiye_app'@'127.0.0.1' IDENTIFIED BY '$sqlApp' REQUIRE SSL;
GRANT SELECT,INSERT,UPDATE,DELETE ON jiye_club.* TO 'jiye_app'@'127.0.0.1';
"@
    & $daemon "--defaults-file=$ini" --initialize
    if ($LASTEXITCODE -ne 0) { throw "Initialization failed. Check $base\mysql.err" }
}
if (!(Test-Path -LiteralPath $admin) -or !(Test-Path -LiteralPath "$data\auto.cnf")) { throw 'Run database.ps1 Init once before starting.' }
if (!(Test-JiyePort)) {
    if ($Action -notin 'Init','Start') { Write-Output 'Jiye database is stopped.'; return }
    $runArgs='--defaults-file="'+$ini+'"'
    if (Test-Path -LiteralPath $initFile) { $runArgs+=' --init-file="'+$initFile+'"' }
    $process=Start-Process -FilePath $daemon -WorkingDirectory $base -ArgumentList $runArgs -WindowStyle Hidden -PassThru
    for ($i=0; $i -lt 60; $i++) {
        Start-Sleep -Milliseconds 500
        if ($process.HasExited) { throw "Startup failed. Check $base\mysql.err" }
        if (Test-JiyePort) { break }
    }
}
Assert-JiyeServer
if (Test-Path -LiteralPath $initFile) {
    $ready=& $client "--defaults-file=$admin" -N -B -e "SELECT COUNT(*) FROM mysql.user WHERE user='jiye_app' AND host='127.0.0.1'"
    if ($ready -ne '1') { throw 'Application user was not created.' }
    Remove-Item -LiteralPath $initFile
}
switch ($Action) {
    'Stop' { & $client "--defaults-file=$admin" -e 'SHUTDOWN'; if ($LASTEXITCODE -ne 0) { throw 'Shutdown failed.' } }
    'Console' { & $client "--defaults-file=$admin" jiye_club }
    'Verify' {
        $query=[IO.File]::ReadAllText((Join-Path (Split-Path $PSScriptRoot) 'database\verify.sql'))
        & $client "--defaults-file=$admin" --table --database=jiye_club -e $query
        if ($LASTEXITCODE -ne 0) {throw 'Database checks failed.'}
    }
    'Backup' {
        $backup=Join-Path $root 'backups'
        New-Item -ItemType Directory -Path $backup -Force | Out-Null
        $file=Join-Path $backup ('jiye_club_'+(Get-Date -Format 'yyyyMMdd_HHmmssfff')+'.sql')
        & "$bin\mysqldump.exe" "--defaults-file=$admin" --single-transaction --set-gtid-purged=OFF --no-tablespaces --skip-add-drop-table --skip-lock-tables --default-character-set=utf8mb4 "--result-file=$file" jiye_club
        if ($LASTEXITCODE -ne 0) {throw 'Incomplete backup. Check disk space and MySQL.'}
        Write-Output "Saved: $file"
    }
    'Status' { & $client "--defaults-file=$admin" --table -e 'SHOW TABLES FROM jiye_club' }
}
