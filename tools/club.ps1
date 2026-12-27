# Local convenience entry point. Intentionally separate from the VS Code server adapter.
[CmdletBinding()]
param([ValidateSet('Start','Stop','Restart','Status','Build','Prepare','Setup','Db','StopDb','Console','Backup','Verify','Test')][string]$Action='Start')
$ErrorActionPreference='Stop'
$project=Split-Path $PSScriptRoot
$runtime=Join-Path $env:LOCALAPPDATA 'JiyeClub'
foreach ($scope in 'User','Machine') {
    if (!$env:JAVA_HOME) { $env:JAVA_HOME=[Environment]::GetEnvironmentVariable('JAVA_HOME',$scope) }
    if (!$env:CATALINA_HOME) { $env:CATALINA_HOME=[Environment]::GetEnvironmentVariable('CATALINA_HOME',$scope) }
}
if ($Action -in 'Start','Stop','Restart','Build','Prepare','Setup','Test') {
    if (!(Test-Path -LiteralPath "$env:JAVA_HOME\bin\javac.exe")) { throw 'Set JAVA_HOME to a JDK 17 or later installation.' }
    if (!(Test-Path -LiteralPath "$env:CATALINA_HOME\bin\catalina.bat")) { throw 'Set CATALINA_HOME to a Tomcat 9 installation.' }
}
$env:JRE_HOME=$env:JAVA_HOME
$testMode=$Action -eq 'Test'
$port=if($testMode){18088}else{8080}
$stopPort=if($testMode){18085}else{18005}
$folder=if($testMode){'check-server'}else{'server'}
$checkName='jiyeqa'+[guid]::NewGuid().ToString('N').Substring(0,16)
$profile=if($testMode){$checkName+'.properties'}else{'app.properties'}
$live=Join-Path $runtime $folder
$env:CATALINA_BASE=$live
$env:CATALINA_OPTS='-Djiye.config="'+(Join-Path $runtime $profile)+'" -Dorg.apache.catalina.startup.EXIT_ON_INIT_FAILURE=true'
$cat=Join-Path $env:CATALINA_HOME 'bin\catalina.bat'
$localUrl="http://127.0.0.1:$port/club/"
$startUrl="http://localhost:$port/club/index.jsp"
$docBase=Join-Path $project 'src\main\webapp'
function Test-JiyeListener([int]$Number) {
    $tcp=New-Object System.Net.Sockets.TcpClient
    try { return $tcp.ConnectAsync('127.0.0.1',$Number).Wait(250) -and $tcp.Connected }
    catch { return $false } finally { $tcp.Dispose() }
}
function Test-JiyeApplication {
    try {
        $web=[Net.WebRequest]::Create($localUrl+'session')
        $web.Timeout=5000
        $web.Proxy=$null
        $response=$web.GetResponse()
        try { return [int]$response.StatusCode -eq 200 -and $response.ContentType.Contains('application/json') }
        finally { $response.Close() }
    } catch { return $false }
}
function Stop-JiyeWeb {
    if (!(Test-JiyeListener $stopPort) -or !(Test-Path -LiteralPath "$live\conf\server.xml")) {
        Write-Host "No launcher-managed server to stop. Use VS Code Stop Server if you used the extension."
        return
    }
    & $cat stop | Out-Null
    if ($LASTEXITCODE -ne 0) {throw 'Tomcat did not accept shutdown.'}
    for ($i=0; $i -lt 40; $i++) {
        Start-Sleep -Milliseconds 250
        if (!(Test-JiyeListener $port)) {Write-Host 'Jiye Tomcat stopped.'; return}
    }
    throw 'Please check the Tomcat log before restarting.'
}
function Start-JiyeWeb {
    if ((Test-JiyeListener $port) -or (Test-JiyeListener $stopPort)) {
        if (!$testMode -and (Test-JiyeApplication)) {Write-Host "Already running: $startUrl"; return}
        throw "Port $port or $stopPort is in use. Stop the existing Tomcat first."
    }
    foreach ($name in 'conf','logs','temp','work','webapps') {
        New-Item -ItemType Directory -Force -Path (Join-Path $live $name) | Out-Null
    }
    foreach ($name in 'catalina.properties','context.xml','web.xml','logging.properties') {
        Copy-Item -LiteralPath "$env:CATALINA_HOME\conf\$name" -Destination "$live\conf" -Force
    }
    $doc=[System.Security.SecurityElement]::Escape($docBase.Replace('\','/'))
    $token=[guid]::NewGuid().ToString('N')
    $xml=@"
<Server port="$stopPort" address="127.0.0.1" shutdown="$token">
  <Service name="Catalina">
    <Connector address="127.0.0.1" port="$port" protocol="HTTP/1.1" URIEncoding="UTF-8" />
    <Engine name="Catalina" defaultHost="localhost">
      <Host name="localhost" appBase="webapps" autoDeploy="false" deployOnStartup="false">
        <Context path="/club" docBase="$doc">
          <CookieProcessor sameSiteCookies="lax" />
          <Manager pathname="" />
        </Context>
      </Host>
    </Engine>
  </Service>
</Server>
"@
    [IO.File]::WriteAllText("$live\conf\server.xml",$xml,[Text.UTF8Encoding]::new($false))
    $runArgs='/d /s /c ""'+$cat+'" run"'
    $process=Start-Process -FilePath $env:ComSpec -ArgumentList $runArgs -WindowStyle Hidden -PassThru -WorkingDirectory $live -RedirectStandardOutput "$live\out.log" -RedirectStandardError "$live\error.log"
    for($i=0; $i -lt 50; $i++) {
        Start-Sleep -Milliseconds 450
        if ($process.HasExited) {break}
        if ((Test-JiyeListener $port) -and (Test-JiyeApplication)) { Write-Host "Ready: $startUrl"; return }
    }
    throw "Could not start Jiye. Check $live\error.log"
}
switch($Action) {
    'Setup' { & "$PSScriptRoot\setup.ps1"; return }
    'Build' { & "$PSScriptRoot\build.ps1" -War; return }
    'Db' { & "$PSScriptRoot\database.ps1" Start; return }
    'StopDb' { & "$PSScriptRoot\database.ps1" Stop; return }
    'Console' { & "$PSScriptRoot\database.ps1" Console; return }
    'Backup' { & "$PSScriptRoot\database.ps1" Backup; return }
    'Verify' { & "$PSScriptRoot\database.ps1" Verify; return }
    'Stop' { Stop-JiyeWeb; return }
    'Status' {
        & "$PSScriptRoot\database.ps1" Status
        if (Test-JiyeApplication) {Write-Output "Ready: $startUrl"} else {Write-Output 'Jiye Web is stopped or unavailable.'}
        return
    }
    'Prepare' {
        & "$PSScriptRoot\database.ps1" Start
        & "$PSScriptRoot\build.ps1"
        Write-Host 'Use Start Server in VS Code now.'
        return
    }
    'Test' {
        if ((Test-JiyeListener $port) -or (Test-JiyeListener $stopPort)) {throw 'The private test port is busy.'}
        & "$PSScriptRoot\setup.ps1" -Mode CreateCheck -CheckName $checkName
        try {
            Start-JiyeWeb
            & node.exe "$project\tests\integration.mjs" $checkName
            if ($LASTEXITCODE -ne 0) {throw 'Jiye integration checks failed.'}
        } finally {
            try { Stop-JiyeWeb }
            finally { & "$PSScriptRoot\setup.ps1" -Mode FinishCheck -CheckName $checkName }
        }
        return
    }
    'Restart' { Stop-JiyeWeb }
}
if (!(Test-Path -LiteralPath "$runtime\app.properties")) { & "$PSScriptRoot\setup.ps1" }
& "$PSScriptRoot\database.ps1" Start
if (!(Test-Path -LiteralPath "$docBase\WEB-INF\classes\cn\jiye\ApiServlet.class") -or $Action -eq 'Restart') {
    & "$PSScriptRoot\build.ps1"
}
Start-JiyeWeb
