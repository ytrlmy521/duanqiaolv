param(
    [string]$EnvFile = (Join-Path $PSScriptRoot ".env.local")
)

$ErrorActionPreference = "Stop"

function Import-EnvFile {
    param([string]$Path)

    if (-not (Test-Path -LiteralPath $Path)) {
        Write-Host "未找到 $Path，直接使用当前环境变量启动。" -ForegroundColor Yellow
        return
    }

    Get-Content -LiteralPath $Path | ForEach-Object {
        $line = $_.Trim()
        if (-not $line -or $line.StartsWith("#")) {
            return
        }

        if ($line -notmatch '^(?<key>[A-Za-z_][A-Za-z0-9_]*)=(?<value>.*)$') {
            throw "无效的环境变量行: $line"
        }

        $key = $Matches.key
        $value = $Matches.value.Trim()
        if ($value.Length -ge 2 -and $value.StartsWith('"') -and $value.EndsWith('"')) {
            $value = $value.Substring(1, $value.Length - 2)
        }

        [System.Environment]::SetEnvironmentVariable($key, $value, "Process")
    }
}

Import-EnvFile -Path $EnvFile

Push-Location (Join-Path $PSScriptRoot "services/api")
try {
    mvn spring-boot:run "-Dspring-boot.run.profiles=local"
} finally {
    Pop-Location
}
