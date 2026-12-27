[CmdletBinding()]
param([ValidateSet('Install','CreateCheck','FinishCheck')][string]$Mode='Install',[string]$CheckName)
$ErrorActionPreference='Stop'
Push-Location (Split-Path $PSScriptRoot)
try {
    if ($Mode -ne 'FinishCheck') {
        & "$PSScriptRoot\database.ps1" Init
        & "$PSScriptRoot\build.ps1"
    }
    $java=if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin\java.exe' } else {(Get-Command java.exe).Source}
    $extra=@()
    if ($Mode -eq 'CreateCheck') {$extra=@('--create-check',$CheckName)}
    if ($Mode -eq 'FinishCheck') {$extra=@('--finish-check',$CheckName)}
    & $java "-Dfile.encoding=UTF-8" --class-path 'src\main\webapp\WEB-INF\classes;src\main\webapp\WEB-INF\lib\*' tools\Install.java @extra
    if ($LASTEXITCODE -ne 0) { throw 'Database installation failed.' }
} finally {Pop-Location}
