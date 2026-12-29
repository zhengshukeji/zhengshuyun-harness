#!/bin/bash
# 仅在发布标签的签名步骤中还原文件，退出时清理本次任务独占的目录。
set -euo pipefail

[[ "$GITHUB_REF_TYPE" == tag && "$GITHUB_REF_NAME" =~ ^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] ||
  { echo '::error::正式版标签必须为 vX.Y.Z'; exit 1; }
version=${GITHUB_REF_NAME#v}
app_id=$(node -p "require('./zhengshuyun/dsh-brand/desktop-build.mjs').desktopBrand.releaseAppId")
case "$1" in
  mac-arm64|mac-x64)
    arch=${1#mac-}
    [[ "$(node -p 'process.arch')" == "$arch" ]] ||
      { echo '::error::macOS 构建机与打包架构不匹配'; exit 1; }
    ;;
  *) echo '::error::未知的 macOS 构建目标'; exit 1 ;;
esac

: "${MACOS_P12_BASE64:?缺少签名证书}" "${MACOS_P12_PASSWORD:?缺少证书密码}" "${MACOS_P8_BASE64:?缺少公证私钥}"
: "${DSH_DESKTOP_MACOS_SIGNING_IDENTITY:?缺少签名身份}" "${DSH_DESKTOP_MACOS_TEAM_ID:?缺少开发者团队}"
: "${APPLE_API_KEY_ID:?缺少公证密钥 ID}" "${APPLE_API_ISSUER:?缺少公证签发者 ID}"
DSH_PACKAGING_CONFIG_DIR=$(mktemp -d "$RUNNER_TEMP/zhengshuyun-signing.XXXXXXXX")
export DSH_PACKAGING_CONFIG_DIR DSH_PACKAGING_PRESET=production DSH_DESKTOP_BRAND=zhengshuyun
trap 'rm -r -- "$DSH_PACKAGING_CONFIG_DIR"' EXIT
(
  umask 077
  cd "$DSH_PACKAGING_CONFIG_DIR"
  mkdir presets secrets
  printf '%s\n' "DSH_DESKTOP_APP_ID=$app_id" DSH_DESKTOP_AUTO_UPDATE_ENV=production > presets/production.env
  printf '%s' "$MACOS_P12_BASE64" | base64 -D > secrets/developer-id.p12
  printf '%s' "$MACOS_P8_BASE64" | base64 -D > secrets/notarization.p8
  cat > secrets/macos-signing.env <<SETTINGS
DSH_DESKTOP_MACOS_SIGNING_IDENTITY="$DSH_DESKTOP_MACOS_SIGNING_IDENTITY"
DSH_DESKTOP_MACOS_TEAM_ID=$DSH_DESKTOP_MACOS_TEAM_ID
CSC_LINK=developer-id.p12
CSC_KEY_PASSWORD="$MACOS_P12_PASSWORD"
APPLE_API_KEY=notarization.p8
APPLE_API_KEY_ID=$APPLE_API_KEY_ID
APPLE_API_ISSUER=$APPLE_API_ISSUER
SETTINGS
)
unset MACOS_P12_BASE64 MACOS_P8_BASE64 MACOS_P12_PASSWORD

pnpm --dir apps/desktop run package "$1" --check --build-version "$version"
(
  export CUA_DESKTOP_ARCH="$arch"
  helper="$DSH_PACKAGING_CONFIG_DIR/mac-helper"
  pnpm exec tsx scripts/cua-helper/package.ts --out "$helper"
  mkdir "$helper/extracted"
  tar -xzf "$helper/cua-helper.tgz" -C "$helper/extracted"
  pnpm exec tsx scripts/cua-helper/stage.ts --from "$helper/extracted"
)
pnpm --dir apps/desktop run package "$1" --build-version "$version"
