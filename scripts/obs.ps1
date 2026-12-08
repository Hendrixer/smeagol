<#
.SYNOPSIS
  Zero-dependency PowerShell OBS WebSocket v5 client helper.
  Dot-source this file to get Connect-ObsWebSocket, Invoke-ObsRequest, and Close-ObsWebSocket.

.EXAMPLE
  . .\scripts\obs.ps1
  $ws = Connect-ObsWebSocket -Password "YOUR_OBS_WS_PASSWORD"
  Invoke-ObsRequest -Socket $ws -RequestType "GetSceneList"
  Close-ObsWebSocket -Socket $ws
#>

function Get-ObsLocalWebSocketConfig {
    $cfgPath = Join-Path $env:APPDATA "obs-studio\plugin_config\obs-websocket\config.json"
    if (Test-Path $cfgPath) {
        return Get-Content $cfgPath -Raw | ConvertFrom-Json
    }
    return $null
}

function Connect-ObsWebSocket {
    param(
        [string]$Uri = "",
        [string]$Password = ""
    )

    if (-not $Password -and $env:OBS_WS_PASSWORD) { $Password = $env:OBS_WS_PASSWORD }
    if (-not $Uri -or -not $Password) {
        $cfg = Get-ObsLocalWebSocketConfig
        if ($cfg) {
            if (-not $Uri) { $Uri = "ws://127.0.0.1:$($cfg.server_port)" }
            if (-not $Password -and $cfg.auth_required) { $Password = $cfg.server_password }
        }
    }
    if (-not $Uri) { $Uri = "ws://127.0.0.1:4455" }

    $ws = [System.Net.WebSockets.ClientWebSocket]::new()
    $ct = [System.Threading.CancellationToken]::None
    [void]$ws.ConnectAsync([Uri]$Uri, $ct).GetAwaiter().GetResult()

    function Receive-ObsJson {
        param($Socket)
        $ms = [System.IO.MemoryStream]::new()
        $buf = [byte[]]::new(65536)
        $seg = [System.ArraySegment[byte]]::new($buf)
        do {
            $res = $Socket.ReceiveAsync($seg, [System.Threading.CancellationToken]::None).GetAwaiter().GetResult()
            $ms.Write($buf, 0, $res.Count)
        } while (-not $res.EndOfMessage)
        $text = [System.Text.Encoding]::UTF8.GetString($ms.ToArray())
        $ms.Dispose()
        return $text | ConvertFrom-Json
    }

    function Send-ObsJson {
        param($Socket, $Obj)
        $json = $Obj | ConvertTo-Json -Depth 20 -Compress
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
        $seg = [System.ArraySegment[byte]]::new($bytes)
        [void]$Socket.SendAsync($seg, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [System.Threading.CancellationToken]::None).GetAwaiter().GetResult()
    }

    # 1. Hello (op 0)
    $hello = Receive-ObsJson -Socket $ws
    if ($hello.op -ne 0) { throw "Expected Hello (op 0), got op $($hello.op)" }

    $identifyData = @{ rpcVersion = 1 }
    if ($hello.d.authentication) {
        if (-not $Password) { throw "OBS WebSocket requires a password. Pass -Password or set `$env:OBS_WS_PASSWORD." }
        $sha = [System.Security.Cryptography.SHA256]::Create()
        $secretBytes = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($Password + $hello.d.authentication.salt))
        $secret = [Convert]::ToBase64String($secretBytes)
        $authBytes = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($secret + $hello.d.authentication.challenge))
        $auth = [Convert]::ToBase64String($authBytes)
        $identifyData.authentication = $auth
        $sha.Dispose()
    }

    # 2. Identify (op 1)
    Send-ObsJson -Socket $ws -Obj @{ op = 1; d = $identifyData }
    $identified = Receive-ObsJson -Socket $ws
    if ($identified.op -ne 2) { throw "Identify failed: $($identified | ConvertTo-Json -Compress)" }
    return $ws
}

function Invoke-ObsRequest {
    param(
        [Parameter(Mandatory)]$Socket,
        [Parameter(Mandatory)][string]$RequestType,
        [hashtable]$RequestData = $null
    )
    $reqId = [Guid]::NewGuid().ToString()
    $d = @{ requestType = $RequestType; requestId = $reqId }
    if ($null -ne $RequestData) { $d.requestData = $RequestData }

    $json = @{ op = 6; d = $d } | ConvertTo-Json -Depth 20 -Compress
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    $seg = [System.ArraySegment[byte]]::new($bytes)
    [void]$Socket.SendAsync($seg, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [System.Threading.CancellationToken]::None).GetAwaiter().GetResult()

    while ($true) {
        $ms = [System.IO.MemoryStream]::new()
        $buf = [byte[]]::new(65536)
        $rseg = [System.ArraySegment[byte]]::new($buf)
        do {
            $res = $Socket.ReceiveAsync($rseg, [System.Threading.CancellationToken]::None).GetAwaiter().GetResult()
            $ms.Write($buf, 0, $res.Count)
        } while (-not $res.EndOfMessage)
        $msg = ([System.Text.Encoding]::UTF8.GetString($ms.ToArray())) | ConvertFrom-Json
        $ms.Dispose()
        if ($msg.op -eq 7 -and $msg.d.requestId -eq $reqId) {
            if (-not $msg.d.requestStatus.result) {
                throw "OBS RPC '$RequestType' failed ($($msg.d.requestStatus.code)): $($msg.d.requestStatus.comment)"
            }
            return $msg.d.responseData
        }
    }
}

function Close-ObsWebSocket {
    param([Parameter(Mandatory)]$Socket)
    try {
        [void]$Socket.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, "done", [System.Threading.CancellationToken]::None).GetAwaiter().GetResult()
    } catch {}
    $Socket.Dispose()
}
