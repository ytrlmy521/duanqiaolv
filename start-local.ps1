<#
.SYNOPSIS
    窗鉴本地一键起栈：CV 算法服务 + Java 后端（+ 可选前端构建）。

.DESCRIPTION
    从 .env.local 读取密钥（OSS / VLM / DB / Redis 等）注入进程环境，
    然后按依赖顺序拉起各服务，每个服务在独立 PowerShell 窗口运行便于看日志。
    远程 Postgres / Redis 由 .env.local（或 application.yml 缺省值）指向，无需本地起。

.PARAMETER Services
    要启动的服务，可多选：cv / api / frontend / all。默认 cv,api。
    - cv        : services/cv  uvicorn :8000
    - api       : services/api Spring Boot :8880（profile=local，worker 默认开）
    - frontend  : apps/miniapp 一次性 build:weapp（注入 TARO_APP_API_BASE）
    - all       : 三者全起

.PARAMETER ApiBase
    前端构建时注入的后端基址，默认 http://10.0.63.34:8880（真机同网段可达）。

.PARAMETER EnvFile
    密钥文件路径，默认仓库根 .env.local。

.EXAMPLE
    .\start-local.ps1                      # 起 CV + 后端
    .\start-local.ps1 -Services all        # 起 CV + 后端 + 前端构建
    .\start-local.ps1 -Services frontend   # 只构建前端
    .\start-local.ps1 -Services api -ApiBase http://192.168.1.10:8880
#>
param(
    [ValidateSet("cv", "api", "frontend", "all")]
    [string[]]$Services = @("cv", "api"),

    [string]$ApiBase = "http://10.0.63.34:8880",

    [string]$EnvFile = (Join-Path $PSScriptRoot ".env.local")
)

$ErrorActionPreference = "Stop"

# all → 展开为三个具体服务
if ($Services -contains "all") {
    $Services = @("cv", "api", "frontend")
}

# 选用的 PowerShell 可执行文件（优先 pwsh 7+，回退 Windows PowerShell）
$PwshExe = if (Get-Command pwsh -ErrorAction SilentlyContinue) { "pwsh" } else { "powershell" }

function Import-EnvFile {
    param([string]$Path)

    if (-not (Test-Path -LiteralPath $Path)) {
        Write-Host "未找到 $Path，将使用 application.yml 的缺省值启动（OSS/VLM 等密钥为空时评测链路无法真出分）。" -ForegroundColor Yellow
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
    Write-Host "已从 $Path 注入环境变量。" -ForegroundColor Green
}

# 在独立窗口启动一个常驻服务（子进程继承当前进程环境变量）
function Start-ServiceWindow {
    param(
        [string]$Title,
        [string]$WorkDir,
        [string]$Command
    )
    $inner = "`$Host.UI.RawUI.WindowTitle = '$Title'; Set-Location '$WorkDir'; Write-Host '>>> $Title' -ForegroundColor Cyan; $Command"
    Start-Process $PwshExe -ArgumentList "-NoExit", "-Command", $inner | Out-Null
    Write-Host "[已拉起] $Title  ($WorkDir)" -ForegroundColor Green
}

function Assert-Tool {
    param([string]$Name, [string]$Hint)
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "$Name 不在 PATH。$Hint"
    }
}

# ---- 1. 注入密钥 ----
Import-EnvFile -Path $EnvFile

# ---- 2. 本地起 CV 时，强制后端 CV_BASE_URL 指向本地 8000（覆盖 .env.local 里可能的 docker 值）----
if ($Services -contains "cv") {
    [System.Environment]::SetEnvironmentVariable("CV_BASE_URL", "http://localhost:8000", "Process")
    Write-Host "CV 在本地启动，已将 CV_BASE_URL 覆盖为 http://localhost:8000" -ForegroundColor Green
}

$apiPath = Join-Path $PSScriptRoot "services/api"
$cvPath = Join-Path $PSScriptRoot "services/cv"
$fePath = Join-Path $PSScriptRoot "apps/miniapp"

# ---- 3. 按依赖顺序拉起 ----
# 3a. CV 算法服务（无状态，先起）
if ($Services -contains "cv") {
    Assert-Tool -Name "uv" -Hint "安装见 https://docs.astral.sh/uv/"
    Start-ServiceWindow -Title "窗鉴 CV :8000" -WorkDir $cvPath `
        -Command "uv run uvicorn app.main:app --port 8000 --host 0.0.0.0"
}

# 3b. Java 后端（有状态核心，连远程 PG/Redis + 本地 CV）
if ($Services -contains "api") {
    Assert-Tool -Name "java" -Hint "需要 JDK 17。"
    Assert-Tool -Name "mvn" -Hint "需要 Maven 3.9+。"
    Start-ServiceWindow -Title "窗鉴 API :8880" -WorkDir $apiPath `
        -Command "mvn spring-boot:run '-Dspring-boot.run.profiles=local'"
}

# 3c. 前端一次性构建（在当前窗口前台执行，便于看构建结果）
if ($Services -contains "frontend") {
    Assert-Tool -Name "npm" -Hint "需要 Node 22。"
    [System.Environment]::SetEnvironmentVariable("TARO_APP_API_BASE", $ApiBase, "Process")
    Write-Host "前端构建中，TARO_APP_API_BASE=$ApiBase" -ForegroundColor Cyan
    Push-Location $fePath
    try {
        npm run build:weapp
        Write-Host "前端构建完成，微信开发者工具导入 $fePath\dist（勾选『不校验合法域名』）。" -ForegroundColor Green
    } finally {
        Pop-Location
    }
}

# ---- 4. 汇总提示 ----
Write-Host ""
Write-Host "===== 起栈完成 =====" -ForegroundColor Cyan
if ($Services -contains "cv") { Write-Host "  CV   : http://localhost:8000  (新窗口『窗鉴 CV :8000』)" }
if ($Services -contains "api") { Write-Host "  API  : http://localhost:8880  (新窗口『窗鉴 API :8880』，启动约需数十秒编译)" }
if ($Services -contains "frontend") { Write-Host "  前端 : 已构建到 apps/miniapp/dist，用微信开发者工具导入" }
Write-Host ""
Write-Host "真机调试：手机与本机同网段，防火墙放行 8880/8000，开发者工具勾『不校验合法域名』。" -ForegroundColor Yellow
