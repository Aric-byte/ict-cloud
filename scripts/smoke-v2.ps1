#Requires -Version 5.1
# 适配「邮箱本人验证闭环」的本地 8 项冒烟验证（对应 docs/huaweicloud-deploy-evidence.md 第 5 节）
param([int]$Port = 3114)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
$RepoRoot = Split-Path -Parent $PSScriptRoot
$BaseUrl = "http://127.0.0.1:$Port"
$serverProcess = $null
$passCount = 0
$failCount = 0
$envMoved = $false
$envPath = Join-Path $RepoRoot '.env'
$envBackup = Join-Path $RepoRoot '.env.smoke-backup'

function Write-Step([string]$msg) { Write-Host "`n===== $msg =====" -ForegroundColor Cyan }
function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) { $script:failCount += 1; Write-Host "  FAIL  $Message" -ForegroundColor Red }
    else { $script:passCount += 1; Write-Host "  PASS  $Message" -ForegroundColor Green }
}
function Invoke-Json {
    param([string]$Method, [string]$Path, [object]$Body)
    $params = @{ Uri = "$BaseUrl$Path"; Method = $Method; TimeoutSec = 30; UseBasicParsing = $true }
    if ($null -ne $Body) {
        $params.ContentType = 'application/json; charset=utf-8'
        $params.Body = [System.Text.Encoding]::UTF8.GetBytes(($Body | ConvertTo-Json -Depth 10 -Compress))
    }
    try { $response = Invoke-WebRequest @params }
    catch {
        if ($_.Exception.Response) {
            $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
            throw "HTTP ERROR $Method $Path : $($reader.ReadToEnd())"
        }
        throw
    }
    Assert-True ($response.StatusCode -eq 200) "HTTP 200 $Method $Path"
    $parsed = $response.Content | ConvertFrom-Json
    Assert-True ($parsed.code -eq 0) "$Method $Path code=0"
    return $parsed
}
function Assert-NoSecrets {
    param([string]$Text, [string]$Name)
    # 连接串正则拆分拼接，避免被 Secrets Guard 自身误判为真实连接串
    $pgPattern = 'postgresql:' + '//[^:\s/]+:' + '[^@\s]+@'
    $patterns = @('MAAS_API_KEY', 'REDIS_PASSWORD', 'MAIL_PASS', 'SMTP_PASSWORD', $pgPattern)
    foreach ($pattern in $patterns) {
        if ($Text -match $pattern) { throw "FAIL: $Name 暴露疑似凭据字段：$pattern" }
    }
    Write-Host "  PASS  $Name 不含凭据字段" -ForegroundColor Green
    $script:passCount += 1
}

try {
    # 清理大小写重复的代理变量（Windows shell 常见 Start-Process 报错根因）
    if ($null -ne $env:HTTPS_PROXY -and $null -ne $env:https_proxy) { Remove-Item Env:https_proxy -ErrorAction SilentlyContinue }
    if ($null -ne $env:HTTP_PROXY -and $null -ne $env:http_proxy) { Remove-Item Env:http_proxy -ErrorAction SilentlyContinue }

    $env:PORT = "$Port"
    $env:NODE_ENV = 'test'
    $env:DATABASE_URL = ''
    $env:REDIS_ENABLED = 'false'
    $env:MAIL_ENABLED = 'false'
    $env:CRON_ENABLED = 'false'
    $env:MAAS_PROVIDER_TYPE = 'NONE'
    $env:MAAS_API_KEY = ''
    $env:PUBLIC_BASE_URL = "http://127.0.0.1:$Port"

    # Node 22 启动时会主动 loadEnvFile 项目根目录 .env，覆盖上述离线变量。
    # 冒烟期间临时移开 .env（不读取、不改动内容），finally 中原样恢复。
    if (Test-Path $envPath) {
        if (Test-Path $envBackup) { throw "备份路径已存在，拒绝覆盖：$envBackup" }
        Move-Item -LiteralPath $envPath -Destination $envBackup -Force
        $envMoved = $true
        Write-Host '  INFO  .env 已临时移开（冒烟结束后自动恢复）' -ForegroundColor DarkGray
    }

    Write-Step "启动本地单端口实例 :$Port"
    $node = (Get-Command node -ErrorAction Stop).Source
    $serverProcess = Start-Process -FilePath $node -ArgumentList 'dist/index.js' `
        -WorkingDirectory (Join-Path $RepoRoot 'server') -PassThru -NoNewWindow
    $ready = $false
    for ($attempt = 0; $attempt -lt 40; $attempt += 1) {
        if ($serverProcess.HasExited) { break }
        try {
            $probe = Invoke-RestMethod -Uri "$BaseUrl/health" -Method Get -TimeoutSec 2
            if ($probe.code -eq 0) { $ready = $true; break }
        } catch { Start-Sleep -Milliseconds 500 }
    }
    if (-not $ready) { throw "服务未能在 $Port 端口启动" }
    Write-Host "  PASS  单端口服务已就绪 $BaseUrl" -ForegroundColor Green

    # 1 健康检查
    Write-Step "1/8 健康检查 GET /health"
    $health = Invoke-Json 'GET' '/health' $null
    Assert-True ($health.data.service -eq 'huaweipulse-agent') 'health.service 正确'
    Assert-True ($health.data.database.driver -eq 'MEMORY') '离线内存仓储降级生效'
    Assert-NoSecrets ($health | ConvertTo-Json -Depth 10) '/health'

    # 2 能力状态
    Write-Step "2/8 能力状态 GET /api/v1/capabilities"
    $caps = Invoke-Json 'GET' '/api/v1/capabilities' $null
    Assert-True ($caps.data.maas.mode -eq 'LOCAL_RULE') 'MaaS 离线降级 LOCAL_RULE'
    Assert-True ($caps.data.mail.mode -eq 'DRY_RUN') 'Mail 离线降级 DRY_RUN'
    Assert-NoSecrets ($caps | ConvertTo-Json -Depth 10) 'capabilities'

    # 3 看板与 SPA 回退
    Write-Step "3/8 看板四视图（静态托管 + SPA 回退）"
    foreach ($route in @('/', '/radar', '/subscriptions', '/deliveries')) {
        $r = Invoke-WebRequest -Uri "$BaseUrl$route" -UseBasicParsing -TimeoutSec 10
        Assert-True ($r.StatusCode -eq 200 -and $r.Content -match '<div id="app"></div>') "GET $route 单端口 SPA 命中"
    }

    # 4 一键采集
    Write-Step "4/8 一键采集 POST /api/v1/items/collect"
    $collect = Invoke-Json 'POST' '/api/v1/items/collect' @{ sourceCode = 'LOCAL_FIXTURE_DEMO' }
    Assert-True ($collect.data.inserted -ge 3) "采集入库 $($collect.data.inserted) 条"
    $items = Invoke-Json 'GET' '/api/v1/items?impactLevel=HIGH' $null
    Assert-True ($items.data.total -ge 1) 'HIGH 动态列表非空'

    # 5 邮箱验证闭环 + 邮件预览
    Write-Step "5/8 邮箱本人验证闭环 + 邮件沙箱预览"
    $sub = Invoke-Json 'POST' '/api/v1/subscriptions' @{
        email = 'smoke@example.com'; techStacks = @('RDS'); minImpactLevel = 'HIGH'; digestFrequency = 'IMMEDIATE'; active = $true
    }
    $subId = [string]$sub.data.id
    $verifyUrl = [string]$sub.data.verificationUrl
    Assert-True ($subId -ne '') '订阅创建返回 ID'
    Assert-True ($verifyUrl -match '/api/v1/subscriptions/verify\?token=') 'DRY_RUN 回传确认链接'

    $beforeDispatch = Invoke-Json 'POST' '/api/v1/deliveries/dispatch' @{}
    Assert-True ($beforeDispatch.data.delivered -eq 0) '未验证订阅不进入任何推送（反骚扰）'

    $token = ($verifyUrl -split 'token=')[1]
    # 确认接口返回 HTML 结果页（非 JSON），单独按 HTTP 200 + 页面文案判定
    $verifyPage = Invoke-WebRequest -Uri "$BaseUrl/api/v1/subscriptions/verify?token=$([System.Uri]::EscapeDataString($token))" -UseBasicParsing -TimeoutSec 15
    Assert-True ($verifyPage.StatusCode -eq 200) '确认链接返回 HTTP 200'
    Assert-True ($verifyPage.Content -match '订阅已确认|确认成功|已确认') '确认页显示订阅已确认'
    $subList = Invoke-Json 'GET' '/api/v1/subscriptions' $null
    $verifiedSub = @($subList.data.subscriptions) | Where-Object { [string]$_.id -eq $subId } | Select-Object -First 1
    Assert-True ($null -ne $verifiedSub -and $null -ne $verifiedSub.verifiedAt) '本人确认后订阅 verifiedAt 已写入'

    $testDelivery = Invoke-Json 'POST' '/api/v1/deliveries/test' @{ subscriptionId = $subId }
    Assert-True ($testDelivery.data.status -eq 'DRY_RUN') '测试简报 status=DRY_RUN'
    Assert-True ($testDelivery.data.htmlPreview -match 'HuaweiPulse Agent') 'HTML 简报完整渲染'
    Assert-True ($testDelivery.data.htmlPreview -notmatch '<script') 'HTML 简报无 script 注入'
    Assert-NoSecrets ([string]$testDelivery.data.htmlPreview) '测试简报 HTML'

    # 6 生态问答（离线规则模式）
    Write-Step "6/8 生态问答 POST /api/v1/ask"
    $answer = Invoke-Json 'POST' '/api/v1/ask' @{ question = 'RDS ModelArts changes?' }
    Assert-True ($answer.data.generationMode -eq 'LOCAL_RULE') '离线问答 generationMode=LOCAL_RULE'
    Assert-True ([string]$answer.data.answer -ne '') '问答正文非空'
    Assert-True (@($answer.data.citations).Count -ge 1) '问答返回引用来源'

    # 7 调度中心
    Write-Step "7/8 调度接口 GET /api/v1/scheduler 与 POST /api/v1/scheduler/run"
    $sched = Invoke-Json 'GET' '/api/v1/scheduler' $null
    Assert-True ($null -ne $sched.data.enabled) '调度状态可读'
    $trigger = Invoke-Json 'POST' '/api/v1/scheduler/run' $null
    Assert-True ($trigger.data.triggered -eq $true) '手动触发返回 triggered=true'

    # 8 安全组（本地静态核验代替云控制台）
    Write-Step "8/8 安全配置静态核验（无云资源，替代云控制台截图）"
    $compose = Get-Content -Raw -LiteralPath (Join-Path $RepoRoot 'docker-compose.yml')
    Assert-True ($compose -match '\$\$REDIS_PASSWORD') 'Redis 认证走环境变量'
    $literalSecret = $compose -match '(?m)^\s*(POSTGRES_PASSWORD|REDIS_PASSWORD|MAIL_PASS|MAAS_API_KEY)\s*:\s*[^\$\s]'
    Assert-True (-not $literalSecret) 'Compose 凭据字段全部为环境变量占位符'
    # Key 名允许出现，只禁止 "KEY=真实值" 形式的行内明文赋值
    $inlineSecret = $compose -match '(?i)(MAAS_API_KEY|MAIL_PASS|REDIS_PASSWORD)\s*=\s*[^<$''"\s]{6,}'
    Assert-True (-not $inlineSecret) 'Compose 无行内明文凭据赋值'

    Write-Host "`n===== SMOKE SUMMARY =====" -ForegroundColor Cyan
    Write-Host "PASS=$passCount FAIL=$failCount" -ForegroundColor $(if ($failCount -eq 0) { 'Green' } else { 'Red' })
    if ($failCount -gt 0) { throw "本地冒烟存在 $failCount 项失败" }
    Write-Host 'ALL LOCAL SMOKE CHECKS PASSED' -ForegroundColor Green
}
finally {
    if ($null -ne $serverProcess -and -not $serverProcess.HasExited) {
        Stop-Process -Id $serverProcess.Id -Force
        Write-Host 'Single-port server stopped.' -ForegroundColor DarkGray
    }
    if ($envMoved) {
        Move-Item -LiteralPath $envBackup -Destination $envPath -Force
        Write-Host '  INFO  .env 已原样恢复' -ForegroundColor DarkGray
    }
}
