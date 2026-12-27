[CmdletBinding()]
param([string]$TomcatHome=$env:CATALINA_HOME, [switch]$War)
$ErrorActionPreference='Stop'
if (!$TomcatHome) { throw 'Set CATALINA_HOME or pass -TomcatHome pointing to Tomcat 9.' }
$javac=if ($env:JAVA_HOME) {Join-Path $env:JAVA_HOME 'bin\javac.exe'} else {(Get-Command javac.exe).Source}
if (!(Test-Path -LiteralPath "$TomcatHome\lib\servlet-api.jar")) { throw 'Set CATALINA_HOME to the Tomcat 9 installation directory.' }
Push-Location (Split-Path $PSScriptRoot)
try {
    $output='src\main\webapp\WEB-INF\classes'
    $libs='src\main\webapp\WEB-INF\lib'
    $sources=Get-ChildItem -Path 'src\main\java' -Filter '*.java' -File -Recurse | Select-Object -ExpandProperty FullName
    $dest=Join-Path 'target' ('build-'+[Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force -Path $output,$dest | Out-Null
    & $javac --release 17 -encoding UTF-8 -parameters -proc:none -classpath "$TomcatHome\lib\servlet-api.jar;$TomcatHome\lib\tomcat-dbcp.jar;$libs\*" -d $dest $sources
    if ($LASTEXITCODE -ne 0) {throw 'Java compilation failed. Existing classes kept.'}
    $targetPath=(Resolve-Path $output).Path
    Get-ChildItem -LiteralPath $dest -Recurse -File -Filter '*.class' | ForEach-Object {
        $relative=$_.FullName.Substring((Resolve-Path $dest).Path.Length+1)
        $to=Join-Path $targetPath $relative
        New-Item -Path (Split-Path $to) -ItemType Directory -Force | Out-Null
        Copy-Item -LiteralPath $_.FullName -Destination $to -Force
    }
    $built=(Resolve-Path $dest).Path
    if ($built.StartsWith((Resolve-Path 'target').Path+'\build-') -and (Split-Path $built -Leaf) -match '^build-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $built -Recurse -Force
    }
    Copy-Item -LiteralPath 'database\schema.sql' -Destination (Join-Path $output 'cn\jiye\schema.sql') -Force
    Write-Output "Compiled $(@($sources).Count) Java sources for Tomcat 9."
    if ($War) {
        $jar=Join-Path (Split-Path $javac) 'jar.exe'
        & $jar --create --file target\club.war -C src\main\webapp .
        if ($LASTEXITCODE -ne 0) { throw 'WAR packaging failed.' }
    }
} finally { Pop-Location }
