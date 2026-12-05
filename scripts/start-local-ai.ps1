<#
.SYNOPSIS
Starts the Degree Path Copilot development model on IPv4 loopback.
.DESCRIPTION
Stores the Windows x64 CPU runtime and model in this checkout's .local-ai directory.
Use -Download to fetch missing files from the pinned publishers (692 MB total).
Later starts work offline. The server process continues after this launcher exits.
.EXAMPLE
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\start-local-ai.ps1 -Download
.EXAMPLE
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\start-local-ai.ps1
#>
[CmdletBinding()]
param(
    [switch]$Download,
    [ValidateRange(1, 65535)][int]$Port = 3016
)

$ErrorActionPreference = 'Stop'
$root = Join-Path (Split-Path -Parent $PSScriptRoot) '.local-ai'
$modelId = 'qwen2.5-0.5b-instruct'
$modelFile = 'qwen2.5-0.5b-instruct-q8_0.gguf'
$runtime = Join-Path $root 'runtime\b9000'
$executable = Join-Path $runtime 'llama-server.exe'
$cache = Join-Path $root 'cache'
$baseUrl = "http://127.0.0.1:$Port/v1"
$archive = @{
    Path = Join-Path $root 'downloads\llama-b9000-bin-win-cpu-x64.zip'
    Url = 'https://github.com/ggml-org/llama.cpp/releases/download/b9000/llama-b9000-bin-win-cpu-x64.zip'
    Bytes = 15918662
    Sha256 = '8294e287933d3212aa93a32e1ceb800722bede14d9692d405679d4ba77cf05db'
}
$weights = @{
    Path = Join-Path $root "models\$modelFile"
    Url = "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/6dd44a1fb35d11b5d1b28902876ce3cc9e882d0e/$modelFile"
    Bytes = 675710816
    Sha256 = 'ca59ca7f13d0e15a8cfa77bd17e65d24f6844b554a7b6c12e07a5f89ff76844e'
}

function Get-VerifiedArtifact($asset) {
    $path = $asset.Path
    $partial = $null
    try {
        if (-not [IO.File]::Exists($path)) {
            if (-not $Download) {
                throw "Missing $path. Use -Download to fetch missing files into $root (runtime 15,918,662 bytes, model 675,710,816 bytes)."
            }
            $partial = "$path.$([guid]::NewGuid()).part"
            $path = $partial
            Write-Host "Downloading $($asset.Bytes) bytes to $($asset.Path)"
            & "$env:SystemRoot\System32\curl.exe" --disable --silent --show-error --fail --location --proto '=https' --proto-redir '=https' --connect-timeout 20 --max-time 600 --max-filesize $asset.Bytes --output $path $asset.Url
            if ($LASTEXITCODE -ne 0) { throw "Download failed for $($asset.Url) (curl $LASTEXITCODE)." }
        }
        if ((Get-Item -LiteralPath $path).Length -ne $asset.Bytes -or
            (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash -ne $asset.Sha256) {
            throw "Size or SHA-256 mismatch for $($asset.Path)."
        }
        if ($partial) { [IO.File]::Move($partial, $asset.Path) }
    } finally {
        if ($partial) { [IO.File]::Delete($partial) }
    }
}

function Expand-Server {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::OpenRead($archive.Path)
    try {
        foreach ($entry in $zip.Entries) {
            if ($entry.FullName -ne $entry.Name -or
                ($entry.Name -ne 'llama-server.exe' -and $entry.Name -notlike '*.dll')) { continue }
            $file = Join-Path $runtime $entry.Name
            if ([IO.File]::Exists($file)) {
                $stream = $entry.Open()
                try { $expected = (Get-FileHash -Algorithm SHA256 -InputStream $stream).Hash }
                finally { $stream.Dispose() }
                if ((Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash -ne $expected) {
                    throw "Runtime file differs from the verified archive: $file"
                }
            } else {
                $partial = "$file.$([guid]::NewGuid()).part"
                try {
                    [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $partial)
                    [IO.File]::Move($partial, $file)
                } finally { [IO.File]::Delete($partial) }
            }
        }
    } finally { $zip.Dispose() }
}

function Test-ModelReady {
    try {
        $health = $client.GetStringAsync("http://127.0.0.1:$Port/health").GetAwaiter().GetResult() | ConvertFrom-Json
        if ($health.status -ne 'ok') { return $false }
        $models = $client.GetStringAsync("$baseUrl/models").GetAwaiter().GetResult() | ConvertFrom-Json
        return (@($models.data.id) -contains $modelId)
    } catch { return $false }
}

if ([Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString() -ne 'X64' -or
    [Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) { throw 'This launcher requires Windows x64.' }

foreach ($directory in $root, "$root\downloads", "$root\models", "$root\runtime", $runtime, $cache) {
    if (Test-Path -LiteralPath $directory) {
        $item = Get-Item -LiteralPath $directory -Force
        if (-not $item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "Expected an ordinary directory at $directory."
        }
    } else { [IO.Directory]::CreateDirectory($directory) | Out-Null }
}

Add-Type -AssemblyName System.Net.Http
$handler = [Net.Http.HttpClientHandler]::new()
$handler.UseProxy = $false
$handler.AllowAutoRedirect = $false
$client = [Net.Http.HttpClient]::new($handler)
$client.Timeout = [TimeSpan]::FromSeconds(3)
$lock = $null
$server = $null
try {
    $lock = [IO.File]::Open((Join-Path $cache 'launcher.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
    $network = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()
    $listeners = @($network.GetActiveTcpListeners() | Where-Object { $_.Port -eq $Port })
    if ($listeners.Count) {
        $ours = Get-Process -Name 'llama-server' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $executable }
        if ($ours -and $listeners.Count -eq 1 -and $listeners[0].Address.Equals([Net.IPAddress]::Loopback) -and (Test-ModelReady)) {
            [pscustomobject]@{ State = 'Already running'; BaseUrl = $baseUrl; ModelId = $modelId }
            return
        }
        throw "Port $Port is in use. Select another loopback port with -Port."
    }

    $missing = @($archive, $weights | Where-Object { -not [IO.File]::Exists($_.Path) })
    $neededBytes = 50MB
    foreach ($asset in $missing) { $neededBytes += $asset.Bytes }
    $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($root))
    if ($drive.AvailableFreeSpace -lt $neededBytes) { throw "Insufficient free space. Need at least $neededBytes bytes." }
    Get-VerifiedArtifact $archive
    Get-VerifiedArtifact $weights
    Expand-Server

    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = $executable
    $start.WorkingDirectory = $root
    $start.Arguments = "--model models\$modelFile --alias $modelId --host 127.0.0.1 --port $Port --ctx-size 8192 --parallel 1 --threads 4 --threads-batch 4 --threads-http 2 --n-gpu-layers 0 --offline --no-webui --log-file server-$Port.log --log-verbosity 2"
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.WindowStyle = [Diagnostics.ProcessWindowStyle]::Hidden
    $start.EnvironmentVariables.Clear()
    $start.EnvironmentVariables['SystemRoot'] = $env:SystemRoot
    $start.EnvironmentVariables['WINDIR'] = $env:SystemRoot
    $start.EnvironmentVariables['PATH'] = Join-Path $env:SystemRoot 'System32'
    $start.EnvironmentVariables['USERPROFILE'] = $root
    foreach ($name in 'TEMP', 'TMP', 'APPDATA', 'LOCALAPPDATA', 'LLAMA_CACHE', 'HF_HOME') {
        $start.EnvironmentVariables[$name] = $cache
    }

    $timer = [Diagnostics.Stopwatch]::StartNew()
    $server = [Diagnostics.Process]::Start($start)
    do {
        if ($server.HasExited) { throw "llama-server exited with code $($server.ExitCode). See $root\server-$Port.log." }
        if (($network.GetActiveTcpListeners().Port -contains $Port) -and (Test-ModelReady)) {
            [pscustomobject]@{ State = 'Started'; BaseUrl = $baseUrl; ModelId = $modelId; ProcessId = $server.Id }
            return
        }
        Start-Sleep -Milliseconds 100
    } while ($timer.Elapsed.TotalSeconds -lt 60)
    throw "The model was not ready within 60 seconds. See $root\server-$Port.log."
} catch {
    if ($server -and -not $server.HasExited) { $server.Kill() }
    throw
} finally {
    if ($lock) { $lock.Dispose() }
    $client.Dispose()
}
