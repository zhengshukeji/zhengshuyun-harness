# 仅在 GitHub 托管的临时 Windows 发布机使用。
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
if ($env:GITHUB_REPOSITORY -cne 'zhengshukeji/zhengshuyun-harness' -or $env:GITHUB_EVENT_NAME -cne 'push' -or
    $env:GITHUB_REF -cnotmatch '^refs/tags/v(0|[1-9][0-9]?)\.(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]{0,2})$' -or
    $env:TARGET -cne 'win-x64' -or $env:DSH_DESKTOP_BRAND -cne 'zhengshuyun') {
    throw 'Windows 签名仅接受整数云正式发布标签'
}
if ($env:CERTUM_USERNAME -notmatch '^[^\s|@]+@[^\s|@]+$' -or $env:CERTUM_TOTP_SEED -notmatch '^[A-Z2-7]{16,}={0,6}$') {
    throw '缺少有效的 SimplySign 账户或动态码种子'
}
$version = $env:GITHUB_REF_NAME.Substring(1)
$appId = node -p "require('./zhengshuyun/dsh-brand/desktop-build.mjs').desktopBrand.releaseAppId"
$java = Join-Path $env:JAVA_HOME_21_X64 'bin/java.exe'
$root = Join-Path $env:RUNNER_TEMP 'zhengshuyun-certum'
$jar = Join-Path $root 'jsign.jar'
$cert = Join-Path $root 'publisher.cer'
$config = Join-Path $env:GITHUB_WORKSPACE 'apps/desktop/.env.windows'
if ((Test-Path -LiteralPath $config) -or (Test-Path -LiteralPath $root)) { throw '拒绝覆盖现有的签名配置' }
$tool = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\signtool.exe" -File |
    Sort-Object { [version]$_.Directory.Parent.Name } -Descending | Select-Object -First 1
if (!$tool) { throw '找不到 Windows SDK x64 SignTool' }
$null = New-Item -ItemType Directory -Path $root
try {
    Invoke-WebRequest 'https://github.com/ebourg/jsign/releases/download/7.7/jsign-7.7.jar' -OutFile $jar
    if ((Get-FileHash $jar -Algorithm SHA256).Hash -ne '61045bff112a523422fc0a8aa90b45c3606666608ad07b180809adc25dea4db1') {
        throw 'Jsign 7.7 SHA-256 不匹配'
    }
    & $java "-Djsign.cachedir=$root" -cp $jar "$PSScriptRoot/CertumCertificate.java" $cert
    $leaf = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($cert)
    Write-Host "Certum: $($leaf.Subject) / $($leaf.Thumbprint) / $($leaf.NotAfter.ToUniversalTime().ToString('u'))"
    @(
        "DSH_DESKTOP_APP_ID=$appId"
        "DSH_DESKTOP_WINDOWS_SIGNTOOL=$($tool.FullName)"
        "DSH_DESKTOP_WINDOWS_CER_FILE=$cert"
        "DSH_DESKTOP_WINDOWS_CERTUM_JAR=$jar"
    ) | Set-Content -LiteralPath $config -Encoding utf8NoBOM
    $env:DSH_DESKTOP_WINDOWS_CERTUM_SECRET = "$env:CERTUM_USERNAME|$env:CERTUM_TOTP_SEED"
    $env:CERTUM_USERNAME = $env:CERTUM_TOTP_SEED = $null
    try {
        pnpm --dir apps/desktop run package win-x64 --build-version $version
        if ($LASTEXITCODE -ne 0) { throw "Windows 打包失败，退出码 $LASTEXITCODE" }
    } finally {
        $env:DSH_DESKTOP_WINDOWS_CERTUM_SECRET = $null
    }
    foreach ($file in @("zhengshuyun-harness-$version-win-x64.exe", 'win-unpacked/整数云.exe')) {
        $path = Join-Path $env:ARTIFACTS $file
        $signature = Get-AuthenticodeSignature -LiteralPath $path
        if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate -or
            $signature.SignerCertificate.Thumbprint -ne $leaf.Thumbprint) {
            throw "签名、证书指纹或时间戳验证失败 $file"
        }
        & $tool.FullName verify /pa /all /tw $path
    }
} finally {
    $env:CERTUM_USERNAME = $env:CERTUM_TOTP_SEED = $env:DSH_DESKTOP_WINDOWS_CERTUM_SECRET = $null
    if (Test-Path -LiteralPath $config) { Remove-Item -LiteralPath $config -Force }
    Remove-Item -LiteralPath $root -Recurse -Force
}
