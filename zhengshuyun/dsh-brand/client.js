/** 注册整数云工作区的品牌、工具入口和账号界面。 */
window.__ModuleLoader__.load({
  id: '@zhengshuyun/dsh-brand',
  meta() {
    return {
      stylesheets: {
        'brand.css': {
          text: () => `
            .zhengshuyun-brand-text { white-space: nowrap; font-weight: 500; }
            .zhengshuyun-brand-mark { display: block; flex: none; }
            .zhengshuyun-sidebar-shortcuts {
              display: flex;
              flex-direction: column;
            }
            .zhengshuyun-toolbox-menu-anchor {
              display: flex;
              flex-direction: column;
            }
            .zhengshuyun-sidebar-shortcut {
              display: flex;
              align-items: center;
              gap: var(--dsh-sidebar-label-gap);
              box-sizing: border-box;
              width: 100%;
              min-height: 32px;
              margin: 0;
              padding: 5px calc(var(--dsh-sidebar-row-padding) - var(--dsh-sidebar-paint-inset));
              border: 0;
              border-inline: var(--dsh-sidebar-paint-inset) solid transparent;
              border-radius: var(--dsw-radius-md);
              background: transparent;
              background-clip: padding-box;
              color: var(--dsw-alias-label-primary);
              font: inherit;
              line-height: 22px;
              text-align: left;
              text-decoration: none;
              cursor: pointer;
            }
            .zhengshuyun-sidebar-shortcuts[data-wide='false'] .zhengshuyun-sidebar-shortcut {
              justify-content: center;
              width: 36px;
              height: 36px;
              padding: 0;
              border-inline: 0;
            }
            @media (hover: hover) {
              .zhengshuyun-sidebar-shortcut:hover { background-color: var(--dsw-alias-interactive-bg-hover); }
            }
            .zhengshuyun-sidebar-shortcut[aria-expanded='true'] {
              background-color: var(--dsw-alias-interactive-bg-hover);
            }
            .zhengshuyun-sidebar-shortcut:focus-visible {
              outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
              outline-offset: -2px;
            }
            .zhengshuyun-sidebar-shortcut > svg { flex: none; }
            .zhengshuyun-sidebar-shortcut-label {
              flex: 1;
              min-width: 0;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }
            .zhengshuyun-sidebar-brand {
              display: inline-flex;
              align-items: center;
              gap: 7px;
              height: 24px;
              margin-inline-start: 2px;
            }
            .zhengshuyun-brand-wordmark { display: block; flex: none; }
            .zhengshuyun-brand-badge {
              display: inline-flex;
              align-items: center;
              flex: none;
              box-sizing: border-box;
              height: 18px;
              padding: 0 5px 0 6px;
              border-radius: var(--dsw-radius-xs);
              background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent);
              color: color-mix(in srgb, var(--dsw-alias-label-primary) 42%, var(--dsw-alias-label-secondary));
              font-size: 10px;
              line-height: 1;
              letter-spacing: 0.06em;
              white-space: nowrap;
            }
            .zhengshuyun-home-title {
              display: none;
              font-size: clamp(22px, 2.5vw, 28px);
              font-weight: 500;
              line-height: 1.3;
              text-align: center;
              text-wrap: balance;
            }
            /* 默认标题带有预览徽标。只替换默认标题，保留工作流自带的标题。 */
            [data-conversation-region='composer'] div:has(
              > span > [data-slot='conversation.hero.brand.mark'] .zhengshuyun-home-title
            ):has(> span > span + span) {
              & > span + span, & .zhengshuyun-brand-text { display: none; }
              & > span:first-child { max-width: 100%; }
              & .zhengshuyun-home-title { display: block; }
            }
            .zhengshuyun-account-launcher {
              display: flex;
              align-items: center;
              gap: 6px;
              flex: 1;
              min-width: 0;
            }
            .zhengshuyun-account-launcher[data-inset='true'] { margin-inline: 2px; }
            .zhengshuyun-account-menu-anchor { flex: 1; min-width: 0; width: 100%; }
            .zhengshuyun-account-trigger {
              user-select: none;
              display: flex;
              align-items: center;
              gap: 8px;
              box-sizing: border-box;
              width: 100%;
              height: 44px;
              padding: 6px;
              border: 0;
              border-radius: var(--dsw-radius-md);
              background: transparent;
              color: var(--dsw-alias-label-primary);
              font: inherit;
              font-size: 14px;
              line-height: 20px;
              text-align: left;
              cursor: pointer;
            }
            .zhengshuyun-account-trigger[data-collapsed='true'] {
              justify-content: center;
              gap: 0;
              width: 36px;
              height: 36px;
              padding: 0;
            }
            @media (hover: hover) {
              .zhengshuyun-account-trigger:hover { background-color: var(--dsw-alias-interactive-bg-hover); }
            }
            .zhengshuyun-account-trigger[aria-expanded='true'] {
              background-color: var(--dsw-alias-interactive-bg-hover);
            }
            .zhengshuyun-account-trigger:focus-visible {
              outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
              outline-offset: -2px;
            }
            .zhengshuyun-account-trigger > svg { flex: none; }
            .zhengshuyun-account-trigger-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            .zhengshuyun-account-trigger-avatar {
              display: flex;
              align-items: center;
              justify-content: center;
              flex: none;
              width: 24px;
              height: 24px;
              border-radius: 50%;
              corner-shape: round;
              color: var(--dsw-alias-label-tertiary);
              background: var(--dsw-alias-bg-skeleton);
            }
            .zhengshuyun-account {
              display: flex;
              flex-direction: column;
              gap: 24px;
              min-height: 100%;
              box-sizing: border-box;
              padding: 10px 0 8px;
              color: var(--dsw-alias-label-primary);
              font-size: 13px;
              line-height: 20px;
            }
            .zhengshuyun-account-group {
              display: flex;
              flex-direction: column;
              gap: 10px;
              min-width: 0;
            }
            .zhengshuyun-account-group-title {
              margin: 0;
              color: var(--dsw-alias-label-primary);
              font-size: 13px;
              line-height: 22px;
              font-weight: 500;
            }
            .zhengshuyun-account-card {
              display: grid;
              gap: 12px;
              padding: 16px 20px;
              border: 0.5px solid var(--dsw-alias-settings-card-stroke);
              border-radius: var(--dsw-radius-xl);
              background: var(--dsw-alias-settings-card-fill);
            }
            .zhengshuyun-account-profile {
              display: flex;
              align-items: center;
              flex-wrap: wrap;
              gap: 12px 14px;
              min-width: 0;
            }
            .zhengshuyun-account-profile-actions {
              display: flex;
              align-items: center;
              gap: 8px;
              flex: none;
              margin-inline-start: auto;
            }
            .zhengshuyun-account-avatar {
              display: grid;
              place-items: center;
              flex: none;
              box-sizing: border-box;
              width: 44px;
              height: 44px;
              border: 0.5px solid var(--dsw-alias-border-l2);
              border-radius: 50%;
              corner-shape: round;
              overflow: hidden;
              background: var(--dsw-alias-bg-module-platform);
              color: var(--dsw-alias-label-tertiary);
            }
            .zhengshuyun-account-avatar img, .zhengshuyun-account-trigger-avatar img {
              display: block;
              width: 100%;
              height: 100%;
              border-radius: 50%;
              corner-shape: round;
              object-fit: cover;
            }
            .zhengshuyun-account-identity {
              display: grid;
              gap: 2px;
              min-width: 0;
            }
            .zhengshuyun-account-title {
              font-size: 15px;
              line-height: 22px;
              font-weight: 500;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-account-contact {
              color: var(--dsw-alias-label-tertiary);
              font-size: 13px;
              line-height: 18px;
              font-variant-numeric: tabular-nums;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-account-wallet-row {
              display: flex;
              align-items: center;
              justify-content: space-between;
              flex-wrap: wrap;
              gap: 10px 16px;
              min-height: 36px;
            }
            .zhengshuyun-account-amount {
              display: inline-flex;
              align-items: baseline;
              font-size: 28px;
              line-height: 34px;
              font-weight: 500;
              font-variant-numeric: tabular-nums;
              letter-spacing: -0.02em;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-account-currency {
              margin-inline-end: 2px;
              color: var(--dsw-alias-label-secondary);
              font-size: 18px;
              line-height: 24px;
              font-weight: 400;
              letter-spacing: 0;
            }
            .zhengshuyun-account-amount[data-empty='true'] { color: var(--dsw-alias-label-tertiary); }
            .zhengshuyun-account-skeleton {
              display: block;
              width: 112px;
              height: 30px;
              margin: 2px 0;
              border-radius: var(--dsw-radius-sm);
              background: var(--dsw-alias-bg-skeleton);
            }
            .zhengshuyun-account-skeleton-line {
              width: 120px;
              height: 18px;
              margin: 2px 0;
            }
            .zhengshuyun-account-wallet-actions {
              display: flex;
              align-items: center;
              gap: 8px;
              flex: none;
              margin-inline-start: auto;
            }
            .zhengshuyun-account-topup { min-width: 72px; font-weight: 500; }
            .zhengshuyun-account-key-row {
              display: flex;
              align-items: center;
              gap: 8px;
              min-width: 0;
            }
            .zhengshuyun-account-key-row > button { flex: none; }
            .zhengshuyun-account-key-anchor { display: block; flex: 1; min-width: 0; }
            .zhengshuyun-account-key-trigger {
              display: flex;
              align-items: center;
              gap: 8px;
              box-sizing: border-box;
              width: 100%;
              height: 36px;
              padding: 0 10px 0 12px;
              border: 0.5px solid var(--dsw-alias-border-l2);
              border-radius: var(--dsw-radius-md);
              background: var(--dsw-alias-bg-module-platform);
              color: var(--dsw-alias-label-primary);
              font: inherit;
              text-align: start;
              cursor: pointer;
              transition: background-color var(--ds-transition-duration-fast) var(--ds-ease-in-out),
                border-color var(--ds-transition-duration-fast) var(--ds-ease-in-out);
            }
            @media (hover: hover) {
              .zhengshuyun-account-key-trigger:hover:not([aria-disabled='true']) {
                background: var(--dsw-alias-interactive-bg-hover);
                border-color: var(--dsw-alias-border-l3);
              }
            }
            .zhengshuyun-account-key-trigger[aria-expanded='true'] {
              background: var(--dsw-alias-interactive-bg-hover);
              border-color: var(--dsw-alias-border-l4);
            }
            .zhengshuyun-account-key-trigger:focus-visible {
              outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
              outline-offset: 2px;
            }
            .zhengshuyun-account-key-trigger[aria-disabled='true'] { cursor: default; opacity: 0.6; }
            .zhengshuyun-account-key-name {
              flex: 1;
              min-width: 0;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
              font-size: 14px;
              line-height: 20px;
              font-weight: 500;
            }
            .zhengshuyun-account-key-name[data-muted='true'] {
              color: var(--dsw-alias-label-tertiary);
              font-weight: 400;
            }
            .zhengshuyun-account-key-quota {
              display: inline-flex;
              align-items: baseline;
              gap: 4px;
              flex: none;
              color: var(--dsw-alias-label-tertiary);
              font-size: 12px;
              line-height: 18px;
              white-space: nowrap;
            }
            .zhengshuyun-account-key-amount {
              color: var(--dsw-alias-label-secondary);
              font-weight: 500;
              font-variant-numeric: tabular-nums;
            }
            .zhengshuyun-account-key-chevron {
              display: inline-flex;
              flex: none;
              color: var(--dsw-alias-label-tertiary);
            }
            .zhengshuyun-account-key-menu { overflow-wrap: anywhere; }
            .zhengshuyun-account-key-option {
              display: flex;
              align-items: baseline;
              justify-content: space-between;
              gap: 12px;
              min-width: 0;
            }
            .zhengshuyun-account-key-option-name {
              flex: 1;
              min-width: 0;
              white-space: normal;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-account-key-meta {
              flex: none;
              color: var(--dsw-alias-label-tertiary);
              font-size: 12px;
              line-height: 18px;
              font-variant-numeric: tabular-nums;
              white-space: nowrap;
            }
            .zhengshuyun-account-key-error {
              min-width: 0;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-account-alert {
              display: flex;
              align-items: center;
              gap: 8px;
              padding: 9px 12px;
              border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 22%, transparent);
              border-radius: var(--dsw-radius-md);
              background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent);
              color: var(--dsw-alias-state-error-primary);
              font-size: 12px;
              line-height: 18px;
            }
            .zhengshuyun-account-alert-icon {
              display: inline-flex;
              flex: none;
            }
            .zhengshuyun-account-alert-text {
              flex: 1;
              min-width: 0;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-account-alert > button {
              flex: none;
              background: var(--dsw-alias-settings-card-fill);
            }
            @media (hover: hover) {
              .zhengshuyun-account-alert > button:hover:not(:disabled) {
                background: var(--dsw-alias-bg-module-platform);
              }
            }
            button.zhengshuyun-account-danger-outline {
              color: var(--dsw-alias-state-error-primary);
              --dsh-button-outline-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 32%, transparent);
            }
            @media (hover: hover) {
              button.zhengshuyun-account-danger-outline:hover:not(:disabled) {
                background: var(--dsw-alias-interactive-bg-hover-danger);
              }
            }
            .zhengshuyun-account-signed-out {
              flex: 1;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              gap: 16px;
              padding: 32px 16px;
              text-align: center;
            }
            .zhengshuyun-account-signed-out-avatar {
              display: grid;
              place-items: center;
              width: 48px;
              height: 48px;
              border: 0.5px solid var(--dsw-alias-border-l2);
              border-radius: 50%;
              corner-shape: round;
              background: var(--dsw-alias-bg-module-platform);
              color: var(--dsw-alias-label-tertiary);
            }
            .zhengshuyun-account-signed-out-copy {
              display: grid;
              gap: 4px;
            }
            .zhengshuyun-account-signed-out-cta { min-width: 96px; font-weight: 500; }
            .zhengshuyun-account-actions {
              display: flex;
              justify-content: flex-end;
              flex-wrap: wrap;
              gap: 8px;
              margin-inline-start: auto;
            }
            button.zhengshuyun-account-danger { color: var(--dsw-alias-state-error-primary); }
            .zhengshuyun-current-version {
              padding: 16px 0;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-update-row {
              display: flex;
              align-items: center;
              gap: 8px;
              padding: 16px 0;
            }
            .zhengshuyun-update-row-text {
              flex: 1;
              min-width: 0;
              display: flex;
              flex-direction: column;
              gap: 4px;
              padding-right: 48px;
            }
            @media (max-width: 767px) {
              html:not([data-windows-titlebar]):not([data-platform='darwin']) .zhengshuyun-update-row-text {
                padding-right: 16px;
              }
            }
            .zhengshuyun-update-row-title {
              font-size: 14px;
              font-weight: 400;
              line-height: 22px;
              color: var(--dsw-alias-label-primary);
            }
            .zhengshuyun-update-row-description {
              font-size: 12px;
              font-weight: 400;
              line-height: 18px;
              color: var(--dsw-alias-label-tertiary);
            }
            .zhengshuyun-update-row > button { flex: none; }
            .zhengshuyun-update-detail {
              margin: 0;
              color: var(--dsw-alias-label-secondary);
              font-size: 13px;
              line-height: 20px;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-update-error { color: var(--dsw-alias-state-error-primary); }
            .zhengshuyun-release-modal[role="dialog"] {
              width: min(456px, 100%);
              max-height: 100%;
            }
            .zhengshuyun-release-content {
              overflow-y: auto;
              overscroll-behavior: contain;
            }
            .zhengshuyun-release-notes {
              padding: 16px;
              margin-bottom: 16px;
              border-radius: 14px;
              background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent);
              color: var(--dsw-alias-label-primary);
              font-size: 14px;
              line-height: 22px;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-release-notes h3 {
              margin: 0 0 8px;
              font-size: inherit;
              font-weight: 600;
            }
            .zhengshuyun-release-notes ul {
              display: grid;
              gap: 8px;
              margin: 0;
              padding-inline-start: 18px;
              list-style: disc;
            }
            .zhengshuyun-release-notes li::marker {
              color: var(--dsw-alias-state-business-primary);
            }
            .zhengshuyun-update-progress-modal {
              padding: 24px;
              gap: 20px;
            }
            .zhengshuyun-update-progress-heading {
              display: grid;
              gap: 8px;
            }
            .zhengshuyun-update-progress-title {
              margin: 0;
              color: var(--dsw-alias-label-primary);
              font-size: 16px;
              line-height: 24px;
              font-weight: 500;
            }
            .zhengshuyun-update-progress-info {
              display: grid;
              gap: 8px;
            }
            .zhengshuyun-update-progress-meta {
              display: flex;
              justify-content: space-between;
              flex-wrap: wrap;
              gap: 4px 12px;
              font-variant-numeric: tabular-nums;
            }
            .zhengshuyun-update-progress-bar {
              display: block;
              width: 100%;
              height: 6px;
              border: 0;
              appearance: none;
              accent-color: var(--dsw-alias-button-primary-fill);
            }
            .zhengshuyun-update-progress-bar::-webkit-progress-bar {
              background: var(--dsw-alias-border-l2);
              border-radius: 9px;
            }
            .zhengshuyun-update-progress-bar::-webkit-progress-value {
              background: var(--dsw-alias-button-primary-fill);
              border-radius: 9px;
            }
            .zhengshuyun-update-progress-actions {
              display: flex;
              justify-content: flex-end;
              flex-wrap: wrap;
              gap: 8px;
            }
            .zhengshuyun-update-shortcut {
              display: inline-grid;
              grid-template-columns: 14px max-content;
              align-items: center;
              column-gap: 4px;
              flex: none;
              height: 28px;
              padding: 0 8px;
              box-sizing: border-box;
              border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 20%, transparent);
              border-radius: var(--dsw-radius-sm);
              color: var(--dsw-alias-brand-primary-new-colorprimary-new-color);
              background: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 8%, transparent);
              font-family: inherit;
              font-size: 12px;
              font-weight: 500;
              line-height: 18px;
              text-align: left;
              white-space: nowrap;
              cursor: pointer;
            }
            .zhengshuyun-update-shortcut[data-rail='true'] {
              display: inline-flex;
              align-items: center;
              justify-content: center;
              width: 36px;
              height: 36px;
              padding: 0;
              border-radius: var(--dsw-radius-md);
            }
            @media (hover: hover) {
              .zhengshuyun-update-shortcut:hover {
                background: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 14%, transparent);
              }
            }
            .zhengshuyun-update-shortcut:focus-visible {
              outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
              outline-offset: -2px;
            }
            .zhengshuyun-update-shortcut > svg { flex: none; }
          `,
        },
      },
    }
  },
  factory(require) {
    const { createElement, Fragment, useEffect, useRef, useState } = require('react')
    const { createSnapshotStore } = require('@deepseek-ai/dsh-client-store')
    const {
      Button, Menu, Modal, Tag, Toast, Tooltip, ICON_REGULAR_STROKE,
      IconChevronsUpDownOutlineRegular, IconDataOutlineRegular, IconDownloadOutlineRegular,
      IconEnhanceOutlineRegular, IconHubOutlineRegular,
      IconInfoOutlineRegular, IconLayersOutlineRegular,
      IconRefreshOutlineRegular, IconQuestionOutlineRegular, IconSettingsOutlineRegular, IconSkillOutlineRegular,
      IconUserOutlineRegular, IconUserOutlineMedium,
      IconUsersOutlineRegular, IconWarningOutlineRegular,
    } = require('@deepseek-ai/dsh-client-ui-primitives')
    const locale = 'zhengshuyunBrand'
    const messages = {
      zh: {
        name: '整数云', badge: 'HARNESS', homeTitle: '今天想做什么？', toolbox: '工具箱',
        skills: '技能市场', canvas: '无限画布', leaderboard: '模型榜单', toolboxHome: '全部工具',
        softwareCustomization: '定制服务',
      },
      en: {
        name: '整数云', badge: 'HARNESS', homeTitle: 'What would you like to do today?', toolbox: 'Toolbox',
        skills: 'Skills marketplace', canvas: 'Infinite Canvas', leaderboard: 'Model leaderboard', toolboxHome: 'All tools',
        softwareCustomization: 'Custom services',
      },
    }
    const toolboxLinks = [
      { id: 'skills', url: 'https://zhengshuyun.com/tools/skills', icon: IconSkillOutlineRegular },
      { id: 'canvas', url: 'https://zhengshuyun.com/tools/canvas', icon: IconLayersOutlineRegular },
      { id: 'leaderboard', url: 'https://zhengshuyun.com/ai/leaderboard', icon: IconDataOutlineRegular },
      { id: 'toolboxHome', url: 'https://zhengshuyun.com/tools', icon: IconHubOutlineRegular, separatorBefore: true },
      { id: 'softwareCustomization', url: 'https://zhengshuyun.com/software', icon: IconEnhanceOutlineRegular },
    ]
    const accountLocale = 'zhengshuyunAccount'
    const accountPath = '/api/zhengshuyun/account'
    const desktopUpdatePath = '/api/zhengshuyun/desktop-update'
    const desktopDownloadPath = '/api/zhengshuyun/desktop-update-download'
    const desktopUpdateIntervalMs = 10 * 60_000
    const desktopDownloadPollMs = 250
    const referralUrl = 'https://zhengshuyun.com/console/referral'
    const docsUrl = 'https://zhengshuyun.com/docs'
    const contactUrl = 'https://zhengshuyun.com/contact'
    const aboutUrl = 'https://zhengshuyun.com/about'
    const accountMessages = {
      zh: {
        menu: '账号菜单', settings: '设置', checkUpdates: '检查更新',
        checkUpdatesDescription: '检查并获取整数云桌面端最新版本',
        checkUpdatesFailed: '检查更新失败，请稍后重试',
        updateChecking: '正在检查更新…', updateCurrent: '已是最新版本',
        updateCurrentVersion: '当前版本 {version}', updateAvailable: '发现新版本 {version}',
        updateReleaseNotes: '本次更新',
        updateDownloadHint: '下载完成后，点击「打开所在文件夹」找到安装包，手动安装。',
        updateDownload: '下载更新', updateLater: '稍后', updateDownloading: '正在下载更新…',
        updateDownloadFailed: '安装包下载失败，请重试', updateDownloaded: '安装包已下载',
        updateMarkFailed: '无法为安装包写入下载来源标记，请改用浏览器下载。',
        updateSaveFailed: '安装包保存失败，请检查下载文件夹的权限和剩余空间。',
        updateBrowserDownload: '去官网下载',
        updateDownloadPreparing: '正在准备下载…', updateSaving: '正在保存安装包…',
        updateCancelDownload: '取消下载', updateCancelling: '正在取消下载…',
        updateCancelTitle: '要取消下载吗？', updateCancelHint: '已下载的部分将被删除，下次需要重新下载',
        updateContinueDownload: '继续下载', updateConfirmCancelDownload: '确认取消下载',
        updateDownloadCancelled: '下载已取消', updateDownloadAgain: '重新下载',
        updateDownloadObsolete: '官网安装包已更新，请重新检查版本',
        updateProgress: '安装包下载进度', updateReceived: '已下载 {received} MB',
        updateTransferred: '{received} MB / {total} MB', updateProgressUnavailable: '暂时无法获取进度，正在重连',
        updateInstallLater: '稍后安装', updateContinueInstall: '继续安装…',
        updateRestartHint: '安装时应用会退出，完成后自动重启。你也可以稍后安装。',
        updateDmgHint: '退出后会打开安装包，请将应用拖入「应用程序」文件夹，替换旧版本后重新打开。',
        updateVerifying: '正在验证安装包…', updatePreparingInstall: '正在准备安装…',
        updateInvalid: '无法验证更新来源或文件完整性，已停止更新。请重新检查或前往官网下载。',
        updateReadyHint: '版本 {version} 已准备好，点击查看安装选项',
        updateReveal: '打开所在文件夹', updateRevealFailed: '无法打开所在文件夹，请按上方路径查找安装包。',
        updateShortcutDownload: '立即更新', updateShortcutInstall: '去安装',
        updateShortcutDownloadHint: '发现新版本 {version}，点击下载更新',
        updateShortcutInstallHint: '已下载 {version}，点击打开安装包所在文件夹',
        referral: '邀请奖励', helpDocs: '帮助文档',
        contactSupport: '联系客服', aboutUs: '关于我们', close: '关闭', cancel: '取消',
        nav: '账号', signIn: '登录', signingIn: '正在登录…', signInFailed: '登录未完成，请重试',
        signedIn: '已登录整数云', signedOut: '未登录', signInHint: '登录后可查看余额和用量',
        openLogin: '在浏览器中打开登录页',
        loading: '加载中…', accountUnavailable: '账号加载失败', walletUnavailable: '钱包余额加载失败',
        accountBalance: '账户余额',
        usage: '查询用量', topUp: '充值', retry: '重试',
        signOut: '退出登录', switchAccount: '切换账号', cancelLogin: '取消登录',
        confirmSignOut: '退出后，使用当前账号的整数云模型需要重新登录',
        confirmSwitch: '将先退出当前账号，再打开浏览器登录另一个账号',
        signOutFailed: '退出失败，请重试', cancelFailed: '取消登录失败，请重试',
        retryModels: '重试连接', manageKey: '管理密钥',
        modelRetry: '整数云模型连接失败',
        modelBalance: '钱包余额不足，请充值后重试',
        modelQuota: '当前 API 密钥额度不足，请调整额度或切换密钥',
        noModels: '当前密钥没有可用的工具调用模型，请检查授权或切换密钥',
        selectModel: '原默认模型已不可用，请在新对话中选择模型',
        cleanupFailed: '本机登录凭据未清理完成', retryLogout: '重试退出',
        apiKey: 'API 密钥', keyBalance: '密钥余额', unlimitedKey: '不限额',
        noKey: '未选择密钥', switchingKey: '正在切换…',
        defaultKey: '默认密钥', ownedKeys: '我的密钥', assignedKeys: '他人分配',
        disabledKey: '已停用', expiredKey: '已过期', unknownKey: '已选密钥',
        keyListFailed: 'API 密钥列表加载失败', selectedKeyUnavailable: '当前 API 密钥不可用，请切换密钥',
        switchKeyFailed: '切换失败：', switchKeyRetry: '请重试',
        reauthenticate: '重新登录', reauthenticateKeySwitch: '重新登录会先退出当前账号，并打开浏览器',
        switchKeyUnavailable: '密钥不可用',
        switchKeyNoModels: '无可用的工具调用模型',
        switchKeySignedOut: '登录已失效', switchKeyTimeout: '请求超时',
      },
      en: {
        menu: 'Account menu', settings: 'Settings', checkUpdates: 'Check for updates',
        checkUpdatesDescription: 'Check for the latest Integer Cloud desktop release',
        checkUpdatesFailed: 'Could not check for updates. Try again.',
        updateChecking: 'Checking for updates…', updateCurrent: 'You’re up to date',
        updateCurrentVersion: 'Current version {version}', updateAvailable: 'Version {version} is available',
        updateReleaseNotes: 'What’s new',
        updateDownloadHint: 'When the download finishes, choose Show in folder to find and run the installer.',
        updateDownload: 'Download update', updateLater: 'Later', updateDownloading: 'Downloading update…',
        updateDownloadFailed: 'Could not download the installer. Try again.', updateDownloaded: 'Installer downloaded',
        updateMarkFailed: 'Could not mark the installer as downloaded from the internet. Download it in your browser.',
        updateSaveFailed: 'Could not save the installer. Check Downloads folder permissions and free space.',
        updateBrowserDownload: 'Download from website',
        updateDownloadPreparing: 'Preparing download…', updateSaving: 'Saving installer…',
        updateCancelDownload: 'Cancel download', updateCancelling: 'Cancelling download…',
        updateCancelTitle: 'Cancel this download?', updateCancelHint: 'The partial download will be deleted. You can download the installer again later.',
        updateContinueDownload: 'Continue downloading', updateConfirmCancelDownload: 'Confirm cancellation',
        updateDownloadCancelled: 'Download cancelled', updateDownloadAgain: 'Download again',
        updateDownloadObsolete: 'The installer has changed. Check for updates again.',
        updateProgress: 'Installer download progress', updateReceived: '{received} MB downloaded',
        updateTransferred: '{received} MB / {total} MB', updateProgressUnavailable: 'Could not get progress. Reconnecting…',
        updateInstallLater: 'Install later', updateContinueInstall: 'Continue installation…',
        updateRestartHint: 'The app will quit and reopen automatically after installation. You can also install later.',
        updateDmgHint: 'After the app quits, drag it from the disk image to Applications, replace the previous version, then reopen it.',
        updateVerifying: 'Verifying installer…', updatePreparingInstall: 'Preparing installation…',
        updateInvalid: 'The update could not be verified. Check again or download the installer from the website.',
        updateReadyHint: 'Version {version} is ready. Click for installation options.',
        updateReveal: 'Show in folder', updateRevealFailed: 'Could not open the folder. Use the path above to find the installer.',
        updateShortcutDownload: 'Update', updateShortcutInstall: 'Install',
        updateShortcutDownloadHint: 'Version {version} is available. Click to download.',
        updateShortcutInstallHint: 'Version {version} downloaded. Click to show in folder.',
        referral: 'Referral rewards', helpDocs: 'Documentation',
        contactSupport: 'Contact support', aboutUs: 'About us', close: 'Close', cancel: 'Cancel',
        nav: 'Account', signIn: 'Sign in', signingIn: 'Signing in…', signInFailed: 'Sign-in did not complete. Try again.',
        signedIn: 'Signed in', signedOut: 'Signed out', signInHint: 'Sign in to view your balance and usage',
        openLogin: 'Open sign-in page in browser',
        loading: 'Loading…', accountUnavailable: 'Could not load the account', walletUnavailable: 'Could not load the wallet balance',
        accountBalance: 'Account balance',
        usage: 'View usage', topUp: 'Top up', retry: 'Retry',
        signOut: 'Sign out', switchAccount: 'Switch account', cancelLogin: 'Cancel sign-in',
        confirmSignOut: 'Sign back in to use this account’s Integer Cloud models again.',
        confirmSwitch: 'The app signs out of this account, then opens the browser to sign in to another account.',
        signOutFailed: 'Could not sign out. Try again.', cancelFailed: 'Could not cancel sign-in. Try again.',
        retryModels: 'Retry connection', manageKey: 'Manage keys',
        modelRetry: 'Could not connect to Integer Cloud models',
        modelBalance: 'Your wallet balance is too low. Top up and try again.',
        modelQuota: 'This API key is out of credit. Adjust its limit or switch keys.',
        noModels: 'This key has no models with tool support. Check access or switch keys.',
        selectModel: 'Your default model is unavailable. Choose a model in a new conversation.',
        cleanupFailed: 'Could not remove local credentials.', retryLogout: 'Retry sign-out',
        apiKey: 'API key', keyBalance: 'Key balance', unlimitedKey: 'Unlimited',
        noKey: 'No key selected', switchingKey: 'Switching…',
        defaultKey: 'Default key', ownedKeys: 'My keys', assignedKeys: 'Assigned by others',
        disabledKey: 'Disabled', expiredKey: 'Expired', unknownKey: 'Selected key',
        keyListFailed: 'Could not load API keys', selectedKeyUnavailable: 'The current API key is unavailable. Switch keys to continue.',
        switchKeyFailed: 'Switch failed: ', switchKeyRetry: 'Try again.',
        reauthenticate: 'Sign in again', reauthenticateKeySwitch: 'The app signs out of this account and opens the browser.',
        switchKeyUnavailable: 'Key unavailable.',
        switchKeyNoModels: 'No models with tool support.',
        switchKeySignedOut: 'Sign-in expired.', switchKeyTimeout: 'Request timed out.',
      },
    }
    const keySwitchReasons = {
      key: 'switchKeyUnavailable', 'no-models': 'switchKeyNoModels',
      'signed-out': 'switchKeySignedOut', timeout: 'switchKeyTimeout',
    }

    async function requestAccount(query, init) {
      const response = await fetch(`${accountPath}${query}`, { ...init, redirect: 'error' })
      if (!response.ok) throw new Error(`整数云账号请求失败（${response.status}）`)
      return response.json()
    }

    /** 左下角和账号页共用同一份登录状态及操作。 */
    function createAccountOperations(accountView, action, signal) {
      let revision = 0
      let cancelling = false
      const waitForAttempt = id => requestAccount(`?wait=${encodeURIComponent(id)}`, { signal })

      function publish({ status, account, modelStatus }, profileFailed = false) {
        const signOutReason = status === 'signed-out' ? modelStatus : undefined
        const nextAccount = status === 'credential-stored' ? account : undefined
        const failed = status === 'credential-stored' && nextAccount === undefined && profileFailed
        const current = accountView.getSnapshot()
        if (current.status === status && current.profileFailed === failed && current.signOutReason === signOutReason
          && current.account?.name === nextAccount?.name
          && current.account?.contact === nextAccount?.contact
          && current.account?.avatarUrl === nextAccount?.avatarUrl) return
        accountView.set({ status, account: nextAccount, profileFailed: failed, signOutReason })
      }

      async function refreshAccount(snapshot) {
        if (signal.aborted || action.getSnapshot().busy) return
        const current = ++revision
        try {
          let state = snapshot ?? await requestAccount('', { signal })
          if (signal.aborted || current !== revision) return
          // 凭据变更通知早于账号资料发布，等这次登录完成再取资料。
          if (state.attempt?.phase === 'committing') {
            state = await waitForAttempt(state.attempt.id)
            if (signal.aborted || current !== revision) return
          }
          if (state.status !== 'credential-stored' || state.account !== undefined) {
            publish(state)
            return
          }
          // 首次启动时服务端尚未加载账号资料，先保留已登录状态再补拉资料，避免重复闪切。
          publish({ status: 'credential-stored', account: accountView.getSnapshot().account })
          const profile = await requestAccount('?profile', { signal })
          if (!signal.aborted && current === revision) {
            publish(profile, profile.status === 'credential-stored' && profile.account === undefined)
          }
        } catch (error) {
          if (signal.aborted || current !== revision) return
          console.warn('整数云账号资料加载失败', error)
          const snapshot = accountView.getSnapshot()
          if (snapshot.status === 'credential-stored' && snapshot.account === undefined) {
            publish(snapshot, true)
          }
        }
      }

      function syncAccount(snapshot) {
        if (signal.aborted || action.getSnapshot().busy) return
        if (snapshot?.status === 'signed-out') {
          publish(snapshot)
        } else if (snapshot?.account !== undefined) {
          publish({ status: 'credential-stored', account: snapshot.account })
        }
      }

      async function run(busy, query, failure, confirmation) {
        if (signal.aborted || action.getSnapshot().busy) return
        revision += 1
        action.set({ busy, confirmation })
        try {
          let state = await requestAccount(query, { method: 'POST', signal })
          if (signal.aborted) return
          publish(state)
          if (state.modelStatus === 'cleanup-failed') {
            action.set({ error: 'cleanupFailed' })
            return
          }
          if (busy === 'login') {
            const { attempt } = state
            if (attempt?.phase === 'waiting-browser' || attempt?.phase === 'exchanging' || attempt?.phase === 'committing') {
              action.set({ busy, attempt })
              if (attempt.phase === 'waiting-browser' && attempt.authorizeUrl) openExternal(attempt.authorizeUrl)
              state = await waitForAttempt(attempt.id)
              if (signal.aborted) return
              publish(state)
              if (state.attempt?.phase !== 'cancelled' && state.status !== 'credential-stored') throw new Error('Integer Cloud sign-in did not complete')
            } else if (state.status !== 'credential-stored') throw new Error('Integer Cloud sign-in did not start')
          }
          action.set({})
          if (busy === 'login' && state.status === 'credential-stored' && state.account === undefined) await refreshAccount(state)
        } catch (_error) {
          if (!signal.aborted) action.set({ error: failure, confirmation })
        }
      }

      return {
        refreshAccount,
        syncAccount,
        async switchKey(choice) {
          if (signal.aborted || action.getSnapshot().busy) return undefined
          action.set({ busy: 'key' })
          try {
            return await requestAccount('?key', {
              method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(choice),
            })
          } finally {
            if (!signal.aborted) action.set({})
          }
        },
        signIn: () => run('login', '', 'signInFailed'),
        reauthenticate: () => run('login', '?switch', 'signInFailed'),
        retryModels: () => run('retry', '?retry', 'modelRetry'),
        retryLogout: () => run('logout', '?logout', 'signOutFailed'),
        requestConfirmation: confirmation => {
          if (!action.getSnapshot().busy) action.set({ confirmation })
        },
        dismiss: () => {
          if (!action.getSnapshot().busy) action.set({})
        },
        confirm: () => {
          const { confirmation } = action.getSnapshot()
          if (confirmation === 'switch') return run('login', '?switch', 'signInFailed')
          if (confirmation === 'logout') return run('logout', '?logout', 'signOutFailed', confirmation)
        },
        async cancel() {
          const current = action.getSnapshot()
          if (current.busy !== 'login' || !current.attempt?.id || cancelling) return
          cancelling = true
          try {
            await requestAccount(`?cancel=${encodeURIComponent(current.attempt.id)}`, { method: 'POST', signal })
          } catch (_error) {
            if (!signal.aborted && action.getSnapshot().attempt === current.attempt) action.set({ ...current, error: 'cancelFailed' })
          } finally {
            cancelling = false
          }
        },
      }
    }

    function AccountAvatar({ account, size }) {
      const [failedUrl, setFailedUrl] = useState()
      const url = account?.avatarUrl
      return url && url !== failedUrl
        ? createElement('img', { src: url, alt: '', referrerPolicy: 'no-referrer', onError: () => setFailedUrl(url) })
        : createElement(IconUserOutlineMedium, { size })
    }

    function AccountDialogs({ action, operations, t }) {
      const { confirmation, busy, attempt, error } = action
      if (confirmation !== undefined) {
        const switching = confirmation === 'switch'
        const label = switching ? 'switchAccount' : 'signOut'
        return createElement(Modal, {
          open: true, title: t(label), closeLabel: t('close'), onClose: operations.dismiss,
          description: t(switching ? 'confirmSwitch' : 'confirmSignOut'),
          footer: createElement('div', { className: 'zhengshuyun-account-actions' },
            createElement(Button, { variant: 'outline', disabled: busy, 'data-modal-autofocus': true, onClick: operations.dismiss }, t('cancel')),
            createElement(Button, {
              variant: 'outline', className: switching ? undefined : 'zhengshuyun-account-danger',
              disabled: busy, onClick: operations.confirm,
            }, t(label)),
          ),
        }, error && createElement('span', { role: 'alert' }, t(error)))
      }
      if (busy === 'login') {
        return createElement(Modal, {
          open: true, title: t('signingIn'), closeLabel: t('close'), onClose: operations.cancel,
          footer: createElement('div', { className: 'zhengshuyun-account-actions' },
            attempt?.authorizeUrl && createElement(Button, { variant: 'outline', onClick: () => openExternal(attempt.authorizeUrl) }, t('openLogin')),
            createElement(Button, { variant: 'outline', disabled: !attempt?.id, onClick: operations.cancel }, t('cancelLogin')),
          ),
        }, error && createElement('span', { role: 'alert' }, t(error)))
      }
      return error ? createElement(Toast, { text: t(error), onDone: operations.dismiss }) : null
    }

    function openExternal(url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }

    function SidebarShortcuts({ wide, t }) {
      const [open, setOpen] = useState(false)
      const label = t('toolbox')
      const items = toolboxLinks.flatMap(entry => [
        ...(entry.separatorBefore ? [{ type: 'separator', id: `${entry.id}-separator` }] : []),
        { id: entry.id, icon: createElement(entry.icon, { size: 16 }), label: t(entry.id) },
      ])
      const anchor = createElement(Tooltip, { label, disabled: wide || open, delayMs: 500, portal: true },
        createElement('button', {
          type: 'button', className: 'zhengshuyun-sidebar-shortcut',
          'aria-label': label, 'aria-haspopup': 'menu', 'aria-expanded': open,
          onClick: () => { setOpen(value => !value) },
        },
        createElement(IconHubOutlineRegular, { size: wide ? 16 : 18, 'aria-hidden': true }),
        wide && createElement('span', { className: 'zhengshuyun-sidebar-shortcut-label' }, label)),
      )
      return createElement('div', { className: 'zhengshuyun-sidebar-shortcuts', 'data-wide': wide },
        createElement(Menu, {
          open, portal: true, autoFocus: true, minWidthFromAnchor: true,
          className: 'zhengshuyun-toolbox-menu-anchor',
          anchor, items,
          onClose: () => { setOpen(false) },
          onSelect: id => {
            setOpen(false)
            const entry = toolboxLinks.find(item => item.id === id)
            if (entry !== undefined) openExternal(entry.url)
          },
        }),
      )
    }

    function resolveDesktopUpdates() {
      const updates = window.dshDesktop?.protocolVersion === 1 ? window.dshDesktop.updates : undefined
      return typeof updates?.open === 'function' ? updates : undefined
    }

    function desktopDownloadInProgress(phase) {
      return phase === 'installing' || phase === 'starting' || phase === 'downloading' || phase === 'cancelling' || phase === 'saving'
    }

    // 只展示主进程发布的状态，用户操作带回原清单标识，不能指定下载地址或安装路径。
    function createSignedUpdateOperations(view, hint, updates) {
      const bridge = updates.brand
      const announced = createSnapshotStore(null, { persist: { name: 'zhengshuyun-desktop-update-announced' } })
      let disposed = false
      let received = false
      let unsubscribe
      let stopMenu
      let current
      let checking = false
      let busy = false

      function render(state, manual = false) {
        if (disposed) return
        current = state
        const { version, phase, release, invalidPackage } = state
        const id = release?.id
        const ready = phase === 'ready' || (state.failedOperation === 'install' && !invalidPackage)
        const open = view.getSnapshot()
        if (ready) {
          hint.set({ phase: 'saved', version, id, signed: true })
          if (manual || open?.phase !== 'saved') view.set({ phase: 'saved', version, id })
        } else if (phase === 'available' && release) {
          hint.set({ phase, version, id })
          if (state.cancelled && !manual) view.set({ phase: 'cancelled', version })
          else if (manual || open?.phase === 'available' || open?.phase === 'starting'
            || (!open && version !== announced.getSnapshot())) {
            announced.set(version)
            view.set({ phase, release: { version, releaseNotes: release.releaseNotes } })
          }
        } else if (phase === 'downloading' || phase === 'verifying') {
          hint.set(undefined)
          const total = release?.size
          const received = total * (state.percent ?? 0) / 100
          view.set({ phase: phase === 'verifying' ? 'saving' : phase, version, id, received, total })
        } else if (phase === 'installing') {
          hint.set(undefined)
          view.set({ phase, version })
        } else if (phase === 'error') {
          hint.set(undefined)
          if (manual || open || state.failedOperation === 'download' || state.failedOperation === 'install') {
            view.set({ phase: 'check-failed', invalidPackage, downloadFailed: state.failedOperation === 'download' })
          }
        } else if (phase === 'idle') {
          hint.set(undefined)
          if (manual || open?.phase === 'available' || open?.phase === 'starting') view.set({ phase: 'current' })
        }
      }

      async function run(action, pending) {
        if (disposed || busy) return
        busy = true
        if (pending) view.set(pending)
        try {
          await action()
        } catch (error) {
          if (!disposed) view.set({ phase: 'check-failed' })
          console.warn(error)
        } finally {
          busy = false
        }
      }

      function check() {
        if (busy || checking || desktopDownloadInProgress(view.getSnapshot()?.phase)) return
        checking = true
        view.set({ phase: 'checking' })
        return run(async () => {
          try {
            await bridge.check()
            const state = await updates.status()
            if (checking) render(state, true)
          } finally {
            checking = false
          }
        })
      }

      function download(version) {
        if (current?.version !== version || !current?.release) return check()
        const id = current.release.id
        // 传输期间必须能取消，不能等待下载 Promise 才释放按钮。
        return run(() => bridge.download(id), { phase: 'starting', version })
      }

      return {
        signed: true, dmg: bridge.dmg, check, download,
        cancelDownload: state => run(() => bridge.cancel(state.id), { ...state, phase: 'cancelling' }),
        install: state => run(() => bridge.requestInstall(state.id)),
        triggerShortcut() {
          if (hint.getSnapshot()?.phase === 'saved') render(current, true)
          else if (current) void download(current.version)
        },
        start() {
          stopMenu = bridge.onShow(check)
          unsubscribe = updates.subscribe(state => {
            received = true
            if (state.phase === 'downloading') busy = false
            render(state)
          })
          void updates.status().then(state => { if (!received) render(state) }).catch(error => console.warn(error))
        },
        dismiss() {
          if (desktopDownloadInProgress(view.getSnapshot()?.phase)) return
          checking = false
          view.set(undefined)
        },
        dispose() {
          disposed = true
          unsubscribe?.()
          stopMenu?.()
        },
      }
    }

    function createDesktopUpdateOperations(view, hint, revealFile) {
      const lifetime = new AbortController()
      const announced = createSnapshotStore(null, { persist: { name: 'zhengshuyun-desktop-update-announced' } })
      const dismissedDownload = createSnapshotStore(null, { persist: { name: 'zhengshuyun-desktop-download-dismissed' } })
      let timer
      let checking
      let manualCheck = false
      let progressTimer
      let progressRequest
      let downloadRevision = 0
      let changingDownload = false
      let checkedVersion
      let downloadState = null

      function sameHint(left, right) {
        if (left === right) return true
        if (left === undefined || right === undefined) return false
        return left.phase === right.phase && left.version === right.version
          && left.id === right.id && left.path === right.path
      }

      function syncHint() {
        let next
        if (checkedVersion === null) {
          next = undefined
        } else if (typeof checkedVersion === 'string') {
          if (downloadState?.phase === 'saved' && downloadState.version === checkedVersion) {
            next = { phase: 'saved', id: downloadState.id, version: downloadState.version, path: downloadState.path }
          } else if (downloadState?.phase === 'download-failed' && downloadState.obsolete && downloadState.version === checkedVersion) {
            next = undefined
          } else {
            next = { phase: 'available', version: checkedVersion }
          }
        } else if (downloadState?.phase === 'saved') {
          next = { phase: 'saved', id: downloadState.id, version: downloadState.version, path: downloadState.path }
        } else if (downloadState !== null && !(downloadState.phase === 'download-failed' && downloadState.obsolete)
          && downloadState.version !== undefined) {
          next = { phase: 'available', version: downloadState.version }
        }
        if (!sameHint(hint.getSnapshot(), next)) hint.set(next)
      }

      function showRelease(release) {
        announced.set(release.version)
        view.set({ phase: 'available', release })
      }

      function check(manual = false) {
        if (lifetime.signal.aborted) return
        if (manual) {
          const current = view.getSnapshot()
          if (desktopDownloadInProgress(current?.phase)) return
          if (current?.id !== undefined) dismissedDownload.set(current.id)
          manualCheck = true
          view.set({ phase: 'checking' })
        }
        if (checking !== undefined) return checking
        clearTimeout(timer)
        checking = (async () => {
          try {
            const response = await fetch(desktopUpdatePath, { signal: lifetime.signal, redirect: 'error', cache: 'no-store' })
            if (!response.ok) throw new Error(`整数云版本检查失败（${response.status}）`)
            const release = await response.json()
            if (lifetime.signal.aborted) return
            checkedVersion = release === null ? null : release.version
            syncHint()
            if (desktopDownloadInProgress(view.getSnapshot()?.phase)) return
            if (manualCheck) {
              if (release === null) view.set({ phase: 'current' })
              else showRelease(release)
            } else if (release !== null && release.version !== announced.getSnapshot() && view.getSnapshot() === undefined) {
              showRelease(release)
            }
          } catch (error) {
            if (lifetime.signal.aborted) return
            if (manualCheck && !desktopDownloadInProgress(view.getSnapshot()?.phase)) view.set({ phase: 'check-failed' })
            console.warn(error)
          } finally {
            checking = undefined
            manualCheck = false
            if (!lifetime.signal.aborted) timer = setTimeout(check, desktopUpdateIntervalMs)
          }
        })()
        return checking
      }

      async function requestDownload(command) {
        const init = {
          signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(5_000)]),
          redirect: 'error', cache: 'no-store',
        }
        if (command !== undefined) {
          init.method = 'POST'
          init.headers = { 'content-type': 'application/json' }
          init.body = JSON.stringify(command)
        }
        const response = await fetch(desktopDownloadPath, init)
        if (!response.ok) throw new Error(`整数云安装包请求失败（${response.status}）`)
        return response.json()
      }

      function showDownload(state) {
        downloadState = state
        syncHint()
        const previous = view.getSnapshot()
        if (state === null || state.id === dismissedDownload.getSnapshot()) {
          if (desktopDownloadInProgress(previous?.phase)) view.set({ phase: 'download-failed', version: previous.version })
          return
        }
        if (state.id === previous?.id && state.phase === previous.phase
          && !desktopDownloadInProgress(state.phase)) return
        view.set(state)
      }

      function scheduleProgress() {
        clearTimeout(progressTimer)
        if (!lifetime.signal.aborted && !document.hidden && desktopDownloadInProgress(view.getSnapshot()?.phase)) {
          progressTimer = setTimeout(refreshDownload, desktopDownloadPollMs)
        }
      }

      function refreshDownload() {
        if (lifetime.signal.aborted || changingDownload) return
        if (progressRequest !== undefined) return progressRequest
        const revision = downloadRevision
        progressRequest = (async () => {
          try {
            const state = await requestDownload()
            if (!lifetime.signal.aborted && revision === downloadRevision) showDownload(state)
          } catch (error) {
            const previous = view.getSnapshot()
            if (!lifetime.signal.aborted && revision === downloadRevision
              && desktopDownloadInProgress(previous?.phase) && !previous.progressUnavailable) {
              view.set({ ...previous, progressUnavailable: true })
              console.warn(error)
            }
          } finally {
            progressRequest = undefined
            scheduleProgress()
          }
        })()
        return progressRequest
      }

      function onVisibilityChange() {
        if (document.hidden) clearTimeout(progressTimer)
        else void refreshDownload()
      }

      async function changeDownload(command, pending, fallbackState, isRecovered) {
        if (changingDownload || lifetime.signal.aborted) return
        changingDownload = true
        downloadRevision += 1
        clearTimeout(progressTimer)
        view.set(pending)
        try {
          const state = await requestDownload(command)
          if (!lifetime.signal.aborted) showDownload(state)
        } catch (error) {
          if (lifetime.signal.aborted) return
          console.warn(error)
          let recovered = false
          try {
            const current = await requestDownload()
            if (lifetime.signal.aborted) return
            if (isRecovered(current)) {
              showDownload(current)
              recovered = true
            }
          } catch (probeError) {
            if (lifetime.signal.aborted) return
            console.warn(probeError)
          }
          // 探测不到对应下载状态时回到可操作状态，避免停留在无按钮且不可关闭的过渡态。
          if (!recovered) view.set(fallbackState)
        } finally {
          changingDownload = false
          scheduleProgress()
        }
      }

      function download(version) {
        const previous = view.getSnapshot()
        if (desktopDownloadInProgress(previous?.phase)) return
        if (previous?.id !== undefined) dismissedDownload.set(previous.id)
        const previousDownloadId = downloadState?.id
        return changeDownload(
          { action: 'start', version },
          { phase: 'starting', version },
          { phase: 'download-failed', version },
          current => current !== null && current.version === version
            && current.id !== previousDownloadId && current.id !== dismissedDownload.getSnapshot(),
        )
      }

      function cancelDownload(state) {
        return changeDownload(
          { action: 'cancel', id: state.id },
          { ...state, phase: 'cancelling' },
          { ...state, progressUnavailable: true },
          current => current !== null && current.id === state.id,
        )
      }

      async function reveal(saved) {
        try {
          await revealFile(saved.path)
        } catch (error) {
          if (!lifetime.signal.aborted && view.getSnapshot() === saved) view.set({ ...saved, revealFailed: true })
          console.warn(error)
        }
      }

      async function openSaved(saved) {
        try {
          await revealFile(saved.path)
        } catch (error) {
          if (!lifetime.signal.aborted) view.set({ ...saved, revealFailed: true })
          console.warn(error)
        }
      }

      function triggerShortcut() {
        const current = hint.getSnapshot()
        if (current === undefined || desktopDownloadInProgress(view.getSnapshot()?.phase)) return
        if (current.phase === 'saved') return openSaved(current)
        return download(current.version)
      }

      return {
        check, download, cancelDownload, reveal, triggerShortcut,
        start() {
          document.addEventListener('visibilitychange', onVisibilityChange)
          void Promise.resolve(refreshDownload()).then(() => check())
        },
        dismiss() {
          const current = view.getSnapshot()
          if (desktopDownloadInProgress(current?.phase)) return
          if (current?.id !== undefined) dismissedDownload.set(current.id)
          manualCheck = false
          view.set(undefined)
        },
        dispose() {
          lifetime.abort()
          document.removeEventListener('visibilitychange', onVisibilityChange)
          clearTimeout(timer)
          clearTimeout(progressTimer)
        },
      }
    }

    const updateMegabytes = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })

    function DesktopDownloadProgress({ state, operations, t }) {
      const [confirming, setConfirming] = useState(false)
      const active = state.phase === 'downloading'
      const confirm = active && confirming
      const titleKeys = {
        starting: 'updateDownloadPreparing', downloading: 'updateDownloading',
        cancelling: 'updateCancelling', saving: operations.signed ? 'updateVerifying' : 'updateSaving',
        installing: 'updatePreparingInstall',
      }
      const title = t(confirm ? 'updateCancelTitle' : titleKeys[state.phase])
      const rendered = state.received ?? 0
      const received = updateMegabytes.format(rendered / 1_000_000)
      const total = state.total
      const percent = total == null ? undefined : Math.min(100, Math.floor(rendered * 100 / total))
      const amount = percent === undefined ? t('updateReceived', { received })
        : t('updateTransferred', { received, total: updateMegabytes.format(total / 1_000_000) })
      return createElement(Modal, {
        open: true, headless: true, title, onClose: operations.dismiss, className: 'zhengshuyun-update-progress-modal',
      },
      createElement('div', { className: 'zhengshuyun-update-progress-heading' },
        createElement('h2', { className: 'zhengshuyun-update-progress-title' }, title),
        createElement('p', { className: 'zhengshuyun-update-detail' },
          t(confirm ? 'updateCancelHint' : 'updateAvailable', { version: state.version })),
      ),
      state.phase !== 'installing' && createElement('div', { className: 'zhengshuyun-update-progress-info' },
        createElement('progress', {
          className: 'zhengshuyun-update-progress-bar', max: 100, value: percent, 'aria-label': t('updateProgress'),
        }),
        createElement('div', { className: 'zhengshuyun-update-detail zhengshuyun-update-progress-meta' },
          createElement('span', null, amount),
          percent !== undefined && createElement('span', null, `${percent}%`),
        ),
        state.progressUnavailable && createElement('p', { className: 'zhengshuyun-update-detail', role: 'status' },
          t('updateProgressUnavailable')),
      ),
      active && createElement('div', { className: 'zhengshuyun-update-progress-actions' },
        createElement(Button, { variant: 'outline', 'data-modal-autofocus': true, onClick: () => setConfirming(!confirming) },
          t(confirm ? 'updateContinueDownload' : 'updateCancelDownload')),
        confirm && createElement(Button, {
          variant: 'outline', className: 'zhengshuyun-account-danger',
          onClick: () => {
            setConfirming(false)
            void operations.cancelDownload(state)
          },
        }, t('updateConfirmCancelDownload')),
      ))
    }

    function DesktopUpdateDialog({ t, version, operations, useUpdate }) {
      const state = useUpdate(value => value)
      if (state === undefined) return null
      if (desktopDownloadInProgress(state.phase)) {
        return createElement(DesktopDownloadProgress, { state, operations, t })
      }
      const currentVersion = t('updateCurrentVersion', { version })
      const notes = state.phase === 'available' ? state.release.releaseNotes : undefined
      const hasNotes = notes?.length > 0
      let title
      let description
      let detail
      let error
      let action
      let dismissLabel = t('close')
      switch (state.phase) {
        case 'checking':
          title = t('updateChecking')
          break
        case 'current':
          title = t('updateCurrent')
          description = currentVersion
          break
        case 'check-failed': {
          title = t(state.downloadFailed ? 'updateDownload' : 'checkUpdates')
          const failed = state.downloadFailed ? 'updateDownloadFailed' : 'checkUpdatesFailed'
          error = t(state.invalidPackage ? 'updateInvalid' : failed)
          action = { label: t('retry'), run: () => { void operations.check(true) } }
          break
        }
        case 'available':
          dismissLabel = t('updateLater')
          title = t('updateAvailable', { version: state.release.version })
          description = currentVersion
          detail = operations.signed ? t(operations.dmg ? 'updateDmgHint' : 'updateRestartHint') : t('updateDownloadHint')
          action = { label: t('updateDownload'), run: () => { void operations.download(state.release.version) } }
          break
        case 'download-failed':
          title = t('updateAvailable', { version: state.version })
          if (state.obsolete) error = t('updateDownloadObsolete')
          else if (state.step === 'mark') error = t('updateMarkFailed')
          else if (state.step === 'save') error = t('updateSaveFailed')
          else error = t('updateDownloadFailed')
          if (state.code) error += ` (${state.code})`
          action = state.obsolete ? { label: t('checkUpdates'), run: () => { void operations.check(true) } }
            : { label: t('retry'), run: () => { void operations.download(state.version) } }
          break
        case 'cancelled':
          title = t('updateDownloadCancelled')
          action = { label: t('updateDownloadAgain'), run: () => { void operations.download(state.version) } }
          break
        case 'saved':
          dismissLabel = t('updateInstallLater')
          title = t('updateDownloaded')
          if (operations.signed) {
            detail = t(operations.dmg ? 'updateDmgHint' : 'updateRestartHint')
            action = { label: t('updateContinueInstall'), run: () => { void operations.install(state) } }
            break
          }
          detail = state.path
          if (state.revealFailed) error = t('updateRevealFailed')
          action = { label: t('updateReveal'), run: () => { void operations.reveal(state) } }
          break
      }
      return createElement(Modal, {
        open: true, title, description, closeLabel: t('close'), onClose: operations.dismiss,
        className: hasNotes ? 'zhengshuyun-release-modal' : undefined,
        contentClassName: hasNotes ? 'zhengshuyun-release-content' : undefined,
        footer: createElement(Fragment, null,
          createElement(Button, { variant: 'outline', 'data-modal-autofocus': true, onClick: operations.dismiss },
            dismissLabel),
          ((state.phase === 'download-failed' && !state.obsolete) || (operations.signed && state.phase === 'check-failed')) && createElement(Button, {
            variant: 'outline', onClick: () => openExternal('https://zhengshuyun.com/harness'),
          }, t('updateBrowserDownload')),
          action && createElement(Button, { variant: 'primary', onClick: action.run }, action.label),
        ),
      }, hasNotes && createElement('section', { className: 'zhengshuyun-release-notes' },
        createElement('h3', null, t('updateReleaseNotes')),
        createElement('ul', null, notes.map(note => createElement('li', { key: note }, note))),
      ),
      detail && createElement('p', { className: 'zhengshuyun-update-detail' }, detail),
      error && createElement('p', { className: 'zhengshuyun-update-detail zhengshuyun-update-error', role: 'alert' }, error))
    }

    function DesktopVersionRow({ t, version }) {
      return createElement('div', { className: 'zhengshuyun-current-version zhengshuyun-update-row-title' },
        t('general.currentVersion', { version }))
    }

    function DesktopUpdateRow({ openUpdateCheck, t }) {
      const [checkError, setCheckError] = useState(0)
      const triggerCheck = () => {
        void openUpdateCheck().catch(() => { setCheckError(seq => seq + 1) })
      }
      return createElement(Fragment, null,
        createElement('div', { className: 'zhengshuyun-update-row' },
          createElement('div', { className: 'zhengshuyun-update-row-text' },
            createElement('div', { className: 'zhengshuyun-update-row-title' }, t('checkUpdates')),
            createElement('div', { className: 'zhengshuyun-update-row-description' }, t('checkUpdatesDescription')),
          ),
          createElement(Button, { variant: 'outline', onClick: triggerCheck }, t('checkUpdates')),
        ),
        checkError > 0 && createElement(Toast, {
          key: checkError, text: t('checkUpdatesFailed'), onDone: () => setCheckError(0),
        }),
      )
    }

    function DesktopUpdateShortcut({ hint, rail, onTrigger, t }) {
      if (hint === undefined) return null
      const saved = hint.phase === 'saved'
      const label = t(saved ? 'updateShortcutInstall' : 'updateShortcutDownload')
      const installHint = hint.signed ? 'updateReadyHint' : 'updateShortcutInstallHint'
      const tooltip = t(saved ? installHint : 'updateShortcutDownloadHint', { version: hint.version })
      return createElement(Tooltip, { label: tooltip, side: rail ? 'right' : 'top', portal: true },
        createElement('button', {
          type: 'button',
          className: 'zhengshuyun-update-shortcut',
          'data-rail': rail || undefined,
          'aria-label': tooltip,
          onClick: () => { void onTrigger() },
        },
        createElement(IconDownloadOutlineRegular, { size: rail ? 16 : 14 }),
        !rail && createElement('span', null, label)))
    }

    function DesktopUpdateRailShortcut({ wide, useUpdateHint, onTrigger, t }) {
      const hint = useUpdateHint(value => value)
      if (wide || hint === undefined) return null
      return createElement(DesktopUpdateShortcut, { hint, rail: true, onTrigger, t })
    }

    function AccountLauncher({ wide, settingsOpen, settingsShortcut, openSettings, operations, openUpdateCheck, onUpdateShortcut, useAccount, useAction, useUpdateHint, t }) {
      const view = useAccount(value => value)
      const action = useAction(value => value)
      const updateHint = useUpdateHint(value => value)
      const signedIn = view.status === 'credential-stored'
      const [open, setOpen] = useState(false)
      const [updateCheckError, setUpdateCheckError] = useState(0)
      const trigger = useRef(null)
      const settingsWasOpen = useRef(false)
      useEffect(() => {
        if (settingsOpen && !settingsWasOpen.current) void operations.refreshAccount()
        settingsWasOpen.current = settingsOpen
      }, [operations, settingsOpen])

      const triggerLabel = view.status === 'loading'
        ? ''
        : signedIn
          ? (view.account?.name ?? (view.profileFailed ? t('signedIn') : ''))
          : t('signedOut')
      const triggerButton = createElement('button', {
        ref: trigger, type: 'button', className: 'zhengshuyun-account-trigger',
        'data-collapsed': !wide, 'data-signed-in': signedIn,
        'aria-label': triggerLabel || t('menu'), 'aria-haspopup': 'menu', 'aria-expanded': open,
        onClick: () => {
          if (!open) void operations.refreshAccount()
          setOpen(value => !value)
        },
      }, createElement('span', { className: 'zhengshuyun-account-trigger-avatar', 'aria-hidden': true },
        createElement(AccountAvatar, { account: signedIn ? view.account : undefined, size: 16 })),
      wide && createElement('span', { className: 'zhengshuyun-account-trigger-label' }, triggerLabel))
      const anchor = createElement(Tooltip, {
        disabled: wide || open, label: triggerLabel || t('menu'), side: 'right', portal: true,
      }, triggerButton)
      return createElement('div', { className: 'zhengshuyun-account-launcher', 'data-inset': wide },
        createElement(Menu, {
          open, side: 'top', portal: true, autoFocus: true, className: 'zhengshuyun-account-menu-anchor',
          anchor,
          items: [
            { id: 'account', label: t('nav'), icon: createElement(IconUserOutlineRegular, { size: 14 }) },
            { id: 'settings', label: t('settings'), icon: createElement(IconSettingsOutlineRegular, { size: 14 }),
              ...(settingsShortcut === undefined ? {} : { shortcut: settingsShortcut }) },
            ...(openUpdateCheck !== undefined
              ? [{ id: 'check-updates', label: t('checkUpdates'), icon: createElement(IconRefreshOutlineRegular, { size: 14 }) }]
              : []),
            { type: 'separator', id: 'links-separator' },
            { id: 'referral', label: t('referral'), icon: createElement(GiftIcon) },
            { id: 'help-docs', label: t('helpDocs'), icon: createElement(IconQuestionOutlineRegular, { size: 14 }) },
            { id: 'contact-support', label: t('contactSupport'), icon: createElement(IconUsersOutlineRegular, { size: 14 }) },
            { id: 'about-us', label: t('aboutUs'), icon: createElement(IconInfoOutlineRegular, { size: 14 }) },
            { type: 'separator', id: 'auth-separator' },
            ...(signedIn
              ? [{ id: 'signout', label: t('signOut'), icon: createElement(LogoutIcon), danger: true, disabled: !!action.busy }]
              : [{ id: 'signin', label: t('signIn'), icon: createElement(LoginIcon), disabled: !!action.busy }]),
          ],
          onClose: () => setOpen(false),
          onSelect: id => {
            setOpen(false)
            trigger.current?.focus()
            if (id === 'account') openSettings('account')
            else if (id === 'settings') openSettings('general')
            else if (id === 'check-updates') {
              void openUpdateCheck().catch(() => { setUpdateCheckError(seq => seq + 1) })
            }
            else if (id === 'referral') openExternal(referralUrl)
            else if (id === 'help-docs') openExternal(docsUrl)
            else if (id === 'contact-support') openExternal(contactUrl)
            else if (id === 'about-us') openExternal(aboutUrl)
            else if (id === 'signin') void operations.signIn()
            else operations.requestConfirmation('logout')
          },
        }),
        createElement(AccountDialogs, { action, operations, t }),
        wide && onUpdateShortcut !== undefined && createElement(DesktopUpdateShortcut, {
          hint: updateHint, rail: false, onTrigger: onUpdateShortcut, t,
        }),
        updateCheckError > 0 && createElement(Toast, {
          key: updateCheckError, text: t('checkUpdatesFailed'), onDone: () => setUpdateCheckError(0),
        }),
      )
    }

    function GiftIcon() {
      return createElement('svg', {
        width: 14, height: 14, viewBox: '-.5 -.5 17 17', fill: 'none',
        'aria-hidden': true, strokeWidth: ICON_REGULAR_STROKE,
      }, createElement('path', {
        vectorEffect: 'non-scaling-stroke', stroke: 'currentColor', strokeLinejoin: 'round',
        d: 'M2 6.5H14V9H2V6.5ZM3 9V13.5C3 14.05 3.45 14.5 4 14.5H12C12.55 14.5 13 14.05 13 13.5V9M8 6.5V14.5M8 6.5C8 4.4 6.8 2.5 5.2 2.5C4.1 2.5 3.5 3.3 3.5 4.2C3.5 5.6 5.2 6.5 8 6.5ZM8 6.5C8 4.4 9.2 2.5 10.8 2.5C11.9 2.5 12.5 3.3 12.5 4.2C12.5 5.6 10.8 6.5 8 6.5Z',
      }))
    }

    function LoginIcon() {
      return createElement('svg', {
        width: 14, height: 14, viewBox: '-.5 -.5 17 17', fill: 'none',
        'aria-hidden': true, strokeWidth: ICON_REGULAR_STROKE,
      }, createElement('path', {
        vectorEffect: 'non-scaling-stroke', stroke: 'currentColor', strokeLinejoin: 'round',
        d: 'M10.5 1.5H13C13.83 1.5 14.5 2.17 14.5 3V13C14.5 13.83 13.83 14.5 13 14.5H10.5M1.5 8H11M7 4L11 8L7 12',
      }))
    }

    function LogoutIcon() {
      return createElement('svg', {
        width: 14, height: 14, viewBox: '-.5 -.5 17 17', fill: 'none',
        'aria-hidden': true, strokeWidth: ICON_REGULAR_STROKE,
      }, createElement('path', {
        vectorEffect: 'non-scaling-stroke', stroke: 'currentColor', strokeLinejoin: 'round',
        d: 'M5.5 1.5H3C2.17 1.5 1.5 2.17 1.5 3V13C1.5 13.83 2.17 14.5 3 14.5H5.5M5 8H14.5M10.5 4L14.5 8L10.5 12',
      }))
    }

    function AccountAlert({ message, action }) {
      return createElement('div', { className: 'zhengshuyun-account-alert' },
        createElement('span', { className: 'zhengshuyun-account-alert-icon', 'aria-hidden': true },
          createElement(IconWarningOutlineRegular, { size: 14 })),
        createElement('span', { role: 'status', className: 'zhengshuyun-account-alert-text' }, message),
        action,
      )
    }

    function formatCurrency(value, currency) {
      return new Intl.NumberFormat(document.documentElement.lang || 'zh-CN', {
        style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
      }).format(value)
    }

    function renderHeroAmount(amount, currency) {
      return new Intl.NumberFormat(document.documentElement.lang || 'zh-CN', {
        style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
      }).formatToParts(amount).map((part, index) =>
        part.type === 'currency'
          ? createElement('span', { key: index, className: 'zhengshuyun-account-currency' }, part.value)
          : createElement(Fragment, { key: index }, part.value))
    }

    function KeyCard({ t, operations, busy, manageKeyUrl }) {
      const [view, setView] = useState()
      const [open, setOpen] = useState(false)
      const [loading, setLoading] = useState(true)
      const [loadFailed, setLoadFailed] = useState(false)
      const [switchError, setSwitchError] = useState()
      const [feedbackFocused, setFeedbackFocused] = useState(false)
      const [revision, setRevision] = useState(0)
      const keyTrigger = useRef(null)
      const refreshing = busy === 'retry'
      const authBusy = busy === 'login' || busy === 'logout'
      const needsSignIn = switchError?.status === 'signed-out'
      const reload = () => {
        setLoading(true)
        setLoadFailed(false)
        setRevision(value => value + 1)
      }

      useEffect(() => {
        if (refreshing || authBusy) return
        const controller = new AbortController()
        const { signal } = controller
        setLoading(true)
        setLoadFailed(false)
        requestAccount('?keys', { signal }).then(result => {
          if (signal.aborted) return
          if (result.status === 'signed-out') return operations.syncAccount(result)
          setView(previous => ({ ...previous, ...result, keys: result.keys ?? previous?.keys }))
          setLoadFailed(result.keyOptionsStatus !== 'ready')
        }).catch(() => {
          if (!signal.aborted) setLoadFailed(true)
        }).finally(() => {
          if (!signal.aborted) setLoading(false)
        })
        return () => controller.abort()
      }, [revision, refreshing, authBusy, operations])

      useEffect(() => {
        if (switchError === undefined || needsSignIn || feedbackFocused) return
        const timer = setTimeout(() => setSwitchError(undefined), 5_000)
        return () => clearTimeout(timer)
      }, [switchError, needsSignIn, feedbackFocused])

      const current = view?.activeKey
      const keys = view?.keys ?? []
      const keyId = key => key.source === 'default' ? 'default' : `${key.source}:${key.id}`
      const selected = current === undefined ? undefined : keys.find(key => keyId(key) === keyId(current))
      const defaultKey = {
        source: 'default',
        status: 'ready',
        ...keys.find(key => key.source === 'default'),
        name: t('defaultKey'),
      }
      const assigned = new Map()
      for (const key of keys) {
        if (key.source !== 'assigned') continue
        const owner = key.ownerName?.trim() ?? ''
        const group = assigned.get(owner)
        if (group === undefined) assigned.set(owner, [key])
        else group.push(key)
      }
      const groups = [
        { id: 'owned', label: t('ownedKeys'), keys: [defaultKey, ...keys.filter(key => key.source === 'owned')] },
        ...Array.from(assigned, ([owner, ownerKeys]) => ({
          id: `assigned-group:${owner}`, label: owner || t('assignedKeys'), keys: ownerKeys,
        })),
      ]
      const reason = key => key?.status === 'disabled' ? t('disabledKey') : key?.status === 'expired' ? t('expiredKey') : undefined
      const title = current?.source === 'default' ? defaultKey.name : selected?.name ?? t('unknownKey')
      const quotaText = key => typeof key?.quotaBalance === 'string'
        ? formatCurrency(key.quotaBalance, 'CNY')
        : key?.quotaBalance === null ? t('unlimitedKey') : undefined
      const label = key => {
        const meta = reason(key) ?? quotaText(key)
        return createElement('span', { className: 'zhengshuyun-account-key-option' },
          createElement('span', { className: 'zhengshuyun-account-key-option-name' }, key.name),
          meta && createElement('span', { className: 'zhengshuyun-account-key-meta' }, meta),
        )
      }
      const items = []
      for (const group of groups) {
        if (group.keys.length === 0) continue
        items.push({ type: 'label', id: group.id, text: group.label })
        items.push(...group.keys.map(key => ({ id: keyId(key), label: label(key), disabled: key.status !== 'ready' })))
      }

      async function select(id) {
        setOpen(false)
        setSwitchError(undefined)
        setFeedbackFocused(false)
        const choice = id === 'default' ? defaultKey : keys.find(key => keyId(key) === id)
        if (choice === undefined || (current !== undefined && keyId(current) === id)) return
        try {
          const result = await operations.switchKey({ source: choice.source, id: choice.id })
          if (result?.switchStatus === 'ready') {
            setView(previous => ({ ...previous, ...result }))
            reload()
          } else if (result?.status === 'signed-out') {
            operations.syncAccount(result)
          } else {
            setSwitchError({ id, message: result?.switchMessage, status: result?.switchStatus })
          }
        } catch (_error) {
          setSwitchError({ id })
        }
      }

      const keyLoading = view === undefined && loading
      const switching = busy === 'key'
      const quotaBalance = selected?.id === current?.id ? selected?.quotaBalance : undefined
      const limitedBalance = typeof quotaBalance === 'string'
        ? formatCurrency(quotaBalance, 'CNY')
        : undefined
      const unlimited = quotaBalance === null
      const switchErrorText = switchError
        && t('switchKeyFailed') + (switchError.message ?? t(keySwitchReasons[switchError.status] ?? 'switchKeyRetry'))
      const dismissSwitchError = () => setSwitchError(undefined)
      const name = switching ? t('switchingKey') : keyLoading ? t('loading') : current === undefined ? t('noKey') : title
      const detail = reason(selected)
      const modelMessage = {
        retry: 'modelRetry', key: 'selectedKeyUnavailable', 'no-models': 'noModels',
        balance: 'modelBalance', quota: 'modelQuota', 'select-model': 'selectModel',
      }[view?.modelStatus]
      return createElement('div', { className: 'zhengshuyun-account-group' },
        createElement('h3', { className: 'zhengshuyun-account-group-title' }, t('apiKey')),
        createElement('div', { className: 'zhengshuyun-account-card' },
          createElement('div', { className: 'zhengshuyun-account-key-row' },
            createElement(Menu, {
              open, portal: true, align: 'start', minWidthFromAnchor: true, autoFocus: !loading,
              className: 'zhengshuyun-account-key-anchor',
              listClassName: 'zhengshuyun-account-key-menu',
              items: loading ? [{ type: 'label', id: 'loading', text: t('loading') }] : items,
              selectedId: current && keyId(current),
              anchor: createElement('button', {
                type: 'button',
                ref: keyTrigger,
                className: 'zhengshuyun-account-key-trigger',
                'aria-haspopup': 'menu',
                'aria-expanded': open,
                'aria-disabled': !!busy || keyLoading,
                onClick: () => {
                  if (busy || keyLoading) return
                  if (!open) reload()
                  setOpen(!open)
                },
              },
                createElement('span', {
                  className: 'zhengshuyun-account-key-name',
                  'data-muted': switching || keyLoading || current === undefined,
                }, name),
                detail && createElement(Tag, { tone: selected?.status === 'expired' ? 'warning' : 'danger' }, detail),
                !switching && !keyLoading && limitedBalance !== undefined && createElement('span', {
                  className: 'zhengshuyun-account-key-quota', title: t('keyBalance'),
                },
                  createElement('span', null, t('keyBalance')),
                  createElement('span', { className: 'zhengshuyun-account-key-amount' }, limitedBalance),
                ),
                !switching && !keyLoading && unlimited && !detail && createElement(Tag, { tone: 'outline' }, t('unlimitedKey')),
                createElement('span', { className: 'zhengshuyun-account-key-chevron', 'aria-hidden': true },
                  createElement(IconChevronsUpDownOutlineRegular, { size: 14 })),
              ),
              onClose: () => setOpen(false),
              onSelect: id => { if (!busy && !loading) void select(id) },
            }),
            (view?.links?.keyUrl ?? manageKeyUrl) && createElement(Button, {
              variant: 'outline',
              onClick: () => openExternal(view?.links?.keyUrl ?? manageKeyUrl),
            }, t('manageKey')),
          ),
          switchError && !needsSignIn && createElement('div', {
            onFocus: () => setFeedbackFocused(true), onBlur: () => setFeedbackFocused(false),
          }, createElement(AccountAlert, {
            message: switchErrorText,
            action: switchError.status === 'timeout' && createElement(Button, {
              variant: 'outline', size: 'sm', disabled: !!busy,
              onClick: () => {
                keyTrigger.current?.focus()
                void select(switchError.id)
              },
            }, t('retry')),
          })),
          loadFailed && createElement(AccountAlert, {
            message: t('keyListFailed'),
            action: createElement(Button, { variant: 'outline', size: 'sm', onClick: reload, disabled: !!busy }, t('retry')),
          }),
          modelMessage && createElement(AccountAlert, {
            message: t(modelMessage),
            action: ['retry', 'key', 'no-models'].includes(view.modelStatus) && createElement(Button, {
              variant: 'outline', size: 'sm', disabled: !!busy,
              onClick: () => { void operations.retryModels() },
            }, t('retryModels')),
          }),
          needsSignIn && createElement(Modal, {
            open: true, title: t('reauthenticate'), closeLabel: t('close'), onClose: dismissSwitchError,
            description: t('reauthenticateKeySwitch'),
            footer: createElement(Button, {
              variant: 'primary', 'data-modal-autofocus': true,
              onClick: () => { dismissSwitchError(); void operations.reauthenticate() },
            }, t('reauthenticate')),
          }, createElement('div', { className: 'zhengshuyun-account-key-error' }, switchErrorText)),
        ),
      )
    }

    function AccountSection({ t, operations, useAccount, useAction }) {
      const view = useAccount(value => value)
      const action = useAction(value => value)
      const [snapshot, setSnapshot] = useState()
      const [failed, setFailed] = useState(false)
      const [revision, setRevision] = useState(0)
      const retry = () => setRevision(value => value + 1)
      const authBusy = action.busy === 'login' || action.busy === 'logout'

      useEffect(() => {
        if (view.status !== 'credential-stored' || authBusy) return
        const controller = new AbortController()
        const { signal } = controller
        setFailed(false)
        setSnapshot(undefined)
        requestAccount('?wallet', { signal }).then(value => {
          if (signal.aborted) return
          operations.syncAccount(value)
          setSnapshot(value)
        }).catch(() => {
          if (!signal.aborted) setFailed(true)
        })
        return () => { controller.abort() }
      }, [view.status, revision, authBusy, operations])

      const page = (...children) => createElement('section', { className: 'zhengshuyun-account', 'aria-label': t('nav') }, ...children)

      if (view.status === 'loading') {
        return page(
          createElement('div', { className: 'zhengshuyun-account-card', role: 'status', 'aria-label': t('loading') },
            createElement('div', { className: 'zhengshuyun-account-profile' },
              createElement('span', { className: 'zhengshuyun-account-avatar', 'aria-hidden': true }),
              createElement('div', { className: 'zhengshuyun-account-identity' },
                createElement('span', { className: 'zhengshuyun-account-skeleton zhengshuyun-account-skeleton-line' }),
              ),
            ),
          ),
        )
      }

      const signedOut = view.status !== 'credential-stored' || snapshot?.status === 'signed-out'
      if (signedOut) {
        const cleanup = view.signOutReason === 'cleanup-failed'
        const expired = view.signOutReason === 'expired'
        return page(
          createElement('div', { className: 'zhengshuyun-account-signed-out' },
            createElement('span', { className: 'zhengshuyun-account-signed-out-avatar', 'aria-hidden': true },
              createElement(IconUserOutlineMedium, { size: 22 })),
            createElement('div', { className: 'zhengshuyun-account-signed-out-copy' },
              createElement('div', { className: 'zhengshuyun-account-title' }, t(cleanup ? 'cleanupFailed' : expired ? 'switchKeySignedOut' : 'signedOut')),
              !cleanup && createElement('div', { className: 'zhengshuyun-account-contact' }, t('signInHint')),
            ),
            createElement(Button, {
              variant: 'primary', className: 'zhengshuyun-account-signed-out-cta',
              onClick: cleanup ? operations.retryLogout : operations.signIn, disabled: !!action.busy,
            }, t(cleanup ? 'retryLogout' : expired ? 'reauthenticate' : 'signIn')),
          ),
        )
      }

      const account = snapshot?.account ?? view.account
      const name = account?.name ?? (view.profileFailed ? t('signedIn') : undefined)
      const detail = account?.contact
      const profileCard = createElement('div', { className: 'zhengshuyun-account-card' },
        createElement('div', { className: 'zhengshuyun-account-profile' },
          createElement('span', { className: 'zhengshuyun-account-avatar', 'aria-hidden': true },
            createElement(AccountAvatar, { account, size: 20 })),
          createElement('div', { className: 'zhengshuyun-account-identity' },
            name !== undefined
              ? createElement('div', { className: 'zhengshuyun-account-title' }, name)
              : createElement('span', { className: 'zhengshuyun-account-skeleton zhengshuyun-account-skeleton-line', 'aria-label': t('loading') }),
            detail && createElement('div', { className: 'zhengshuyun-account-contact' }, detail),
          ),
          createElement('div', { className: 'zhengshuyun-account-profile-actions' },
            createElement(Button, {
              variant: 'outline',
              onClick: () => operations.requestConfirmation('switch'),
              disabled: !!action.busy,
            }, t('switchAccount')),
            createElement(Button, {
              variant: 'outline',
              className: 'zhengshuyun-account-danger-outline',
              disabled: !!action.busy,
              onClick: () => operations.requestConfirmation('logout'),
            }, t('signOut')),
          ),
        ),
      )

      const links = snapshot?.links
      const wallet = snapshot?.wallet

      const walletCard = createElement('div', { className: 'zhengshuyun-account-group' },
        createElement('h3', { className: 'zhengshuyun-account-group-title' }, t('accountBalance')),
        createElement('div', { className: 'zhengshuyun-account-card' },
          createElement('div', { className: 'zhengshuyun-account-wallet-row' },
            !failed && snapshot === undefined
              ? createElement('span', { className: 'zhengshuyun-account-skeleton', role: 'status', 'aria-label': t('loading') })
              : failed || wallet == null
                ? createElement('span', { className: 'zhengshuyun-account-amount', 'data-empty': 'true' }, '—')
                : createElement('span', { className: 'zhengshuyun-account-amount' },
                  renderHeroAmount(wallet.availableAmount, wallet.currency)),
            links && createElement('div', { className: 'zhengshuyun-account-wallet-actions' },
              createElement(Button, { variant: 'outline', onClick: () => openExternal(links.usageUrl) }, t('usage')),
              createElement(Button, { variant: 'primary', className: 'zhengshuyun-account-topup', onClick: () => openExternal(links.topUpUrl) }, t('topUp')),
            ),
          ),
          failed && createElement(AccountAlert, {
            message: t('accountUnavailable'),
            action: createElement(Button, { variant: 'outline', size: 'sm', onClick: retry }, t('retry')),
          }),
          !failed && snapshot !== undefined && wallet === null && createElement(AccountAlert, {
            message: t('walletUnavailable'),
            action: createElement(Button, { variant: 'outline', size: 'sm', onClick: retry }, t('retry')),
          }),
        ),
      )

      const keyCard = createElement(KeyCard, {
        t, operations, busy: action.busy,
        manageKeyUrl: links?.keyUrl,
      })

      return page(profileCard, walletCard, keyCard)
    }

    // 侧栏使用官网同款字标与 HARNESS 徽标，与左侧实心图标保持视觉份量平衡。
    function SidebarBrandName({ t }) {
      return createElement('span', { className: 'zhengshuyun-sidebar-brand' },
        createElement('svg', {
          className: 'zhengshuyun-brand-wordmark',
          width: 54.35,
          height: 22,
          viewBox: '227 5 420 170',
          fill: 'currentColor',
          'aria-hidden': true,
        }, createElement('path', {
          d: 'M259.53 114.66L259.53 133.77L277.34 133.77L277.34 110.11L233.92 110.11L233.92 96.46L342.08 96.46L342.08 110.11L294.24 110.11L294.24 115.57L334.02 115.57L334.02 127.92L294.24 127.92L294.24 133.77L346.5 133.77L346.5 148.2L229.5 148.2L229.5 133.77L242.89 133.77L242.89 114.66L259.53 114.66ZM227.29 94.51Q234.05 85.28 235.35 75.27L249.39 75.27Q249 80.73 247.57 85.41Q246.14 90.09 243.15 94.51L227.29 94.51ZM229.63 34.06L252.9 34.06L252.9 29.9L268.76 29.9L268.76 34.06L290.73 34.06L290.73 47.97L268.76 47.97L268.76 50.83L288 50.83L288 73.45L268.24 73.45L268.37 94.51L253.29 94.51L253.29 73.45L232.1 73.45L232.1 50.83L252.9 50.83L252.9 47.97L229.63 47.97L229.63 34.06ZM253.68 64.35L253.68 59.8L246.01 59.8L246.01 64.35L253.68 64.35ZM275.26 64.35L275.26 59.8L267.59 59.8L267.59 64.35L275.26 64.35ZM285.53 75.27Q287.48 80.99 288.455 85.28Q289.43 89.57 289.82 93.99L276.17 93.99Q275.13 83.98 271.49 75.27L285.53 75.27ZM290.6 81.51Q301 79.3 308.15 74.62Q302.3 67.08 299.57 58.11Q295.02 60.58 291.25 61.75L291.25 45.89Q294.89 43.94 297.555 40.625Q300.22 37.31 301.39 33.02L344.03 33.02L344.03 48.36L339.74 48.36Q337.79 63.31 328.95 74.62Q336.1 79.3 346.5 81.51L346.5 96.46Q330.12 93.21 318.55 84.63Q306.98 93.21 290.6 96.46L290.6 81.51ZM311.66 48.36Q314 57.72 318.55 64.48Q323.1 57.72 325.44 48.36L311.66 48.36ZM378.59 135.07Q392.37 134.68 401.73 130.39L384.83 121.94L388.99 112.45L378.59 112.45L378.59 98.41L395.1 98.41L398.48 90.74L414.86 90.74L411.48 98.41L445.41 98.41L445.41 112.45L436.57 112.45Q432.54 121.55 427.34 128.05L443.2 136.24L443.2 146.51Q455.29 129.61 462.05 115.7L452.3 87.1L442.55 87.1L443.98 89.83L429.42 89.83Q424.61 79.95 422.53 68.9L418.89 68.9L418.89 88.79L403.81 88.79L403.81 68.9L400.3 68.9Q397.96 80.6 393.41 89.83L378.72 89.83Q384.05 80.21 386.78 68.9L378.59 68.9L378.59 54.08L403.81 54.08L403.81 32.24L418.89 32.24L418.89 54.08L444.11 54.08L444.11 68.9L435.92 68.9Q438 77.48 441.51 84.76Q449.57 59.54 452.3 31.07L468.29 31.07Q467.9 35.88 466.86 43.94L497.8 43.94L497.8 60.84L492.99 60.84Q492.08 73.06 490.13 84.89Q487.4 99.71 483.11 112.19L498.45 148.2L481.68 148.2L473.62 128.96Q470.11 136.11 462.57 148.2L443.2 148.2L443.2 151.32L416.94 138.06Q401.6 149.37 378.59 149.5L378.59 135.07ZM395.88 33.54L400.95 50.96L386.65 50.96L381.71 33.54L395.88 33.54ZM414.34 121.42Q417.72 117.78 420.71 112.45L405.37 112.45L403.81 115.96L414.34 121.42ZM426.69 33.54L440.99 33.54L436.05 50.96L421.88 50.96L426.69 33.54ZM471.02 98.15Q475.96 82.42 477.91 60.84L464.26 60.84L462.57 69.42L471.02 98.15ZM534.31 129.09L543.41 129.09L565.77 89.96L529.5 89.96L529.5 73.32L646.5 73.32L646.5 89.96L585.66 89.96L563.3 129.09L620.37 129.09L612.18 109.85L631.16 109.85L646.5 145.86L534.31 145.86L534.31 129.09ZM538.73 37.05L637.27 37.05L637.27 53.69L538.73 53.69L538.73 37.05Z',
        })),
        createElement('span', { className: 'zhengshuyun-brand-badge' }, t('badge')),
      )
    }

    function BrandText({ t }) {
      return createElement('span', { className: 'zhengshuyun-brand-text', lang: 'zh-CN' }, t('name'))
    }

    function HomeBrand({ t }) {
      return createElement(Fragment, null,
        createElement(BrandText, { t }),
        createElement('span', { className: 'zhengshuyun-home-title', role: 'heading', 'aria-level': 1 }, t('homeTitle')),
      )
    }

    // 实心圆角图标视觉份量比轮廓图形更重，按比例微缩一档使图文与收起态轨道更均衡。
    function SidebarMark({ size }) {
      const markSize = Math.round((size * 11) / 12)
      return createElement('svg', {
        className: 'zhengshuyun-brand-mark',
        width: markSize,
        height: markSize,
        viewBox: '0 0 170 170',
        fill: 'currentColor',
        'aria-hidden': true,
      }, createElement('path', {
        fillRule: 'evenodd',
        d: `M52.2104 170L130.842 170C152.468 170 170 152.468 170 130.842L170 52.2104C170 23.3754 146.625 0 117.79 0L39.1578 0C17.5316 0 0 17.5316 0 39.1578L0 117.79C0 146.625 23.3754 170 52.2104 170Z
          M27.0088 103.586L74.4103 54.8387L99.2936 54.8387L41.1273 117.805C36.2606 123.074 39.9973 131.613 47.1697 131.613L142.353 131.613L142.353 131.669C146.98 132.181 150.578 136.104 150.578 140.867C150.578 145.63 146.98 149.553 142.353 150.064L142.353 150.121L46.6668 150.121C22.4235 150.121 10.1078 120.968 27.0088 103.586Z
          M153.52 117.217L153.547 117.217L153.547 114.476L153.547 114.476L153.547 78.8307L153.433 78.8307L117.902 114.362L117.902 114.476L145.321 114.476L145.321 114.484L153.52 117.217Z
          M145.321 117.169L145.321 117.217L145.466 117.217L145.321 117.169Z
          M142.762 65.7281L95.3608 114.476L70.4775 114.476L128.644 51.5092C133.511 46.2406 129.774 37.7016 122.601 37.7016L27.4185 37.7016L27.4185 37.6452C22.7914 37.1338 19.1926 33.2109 19.1926 28.4476C19.1926 23.6843 22.7914 19.7614 27.4185 19.2501L27.4185 19.1936L123.104 19.1936C147.348 19.1936 159.663 48.3469 142.762 65.7281Z
          M16.4779 51.4119L16.4518 51.4119L16.4518 54.1533L16.4507 54.1533L16.4507 89.7984L16.5648 89.7984L52.0959 54.2673L52.0959 54.1533L24.6776 54.1533L24.6776 54.1448L16.4779 51.4119Z
          M24.6776 51.4604L24.6776 51.4119L24.5317 51.4119L24.6776 51.4604Z`,
      }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(locale, messages))
        ctx.slots.inject('sidebar.brand.mark', () =>
          ctx.slots.inject('sidebar.brand.name', function* () {
            yield ctx.slots.register({ name: 'sidebar.brand.mark' }, SidebarMark)
            yield ctx.slots.register({ name: 'sidebar.brand.name', locale }, SidebarBrandName)
          }))
        ctx.slots.inject('conversation.hero.brand.mark', () =>
          ctx.slots.register({ name: 'conversation.hero.brand.mark', locale }, HomeBrand))
        ctx.slots.inject('sidebar.panellist.shortcuts', () =>
          ctx.slots.register({ name: 'sidebar.panellist.shortcuts', locale }, SidebarShortcuts))
        if (location.protocol !== 'dsh-app:' || location.hostname !== 'app') return
        const desktopVersion = window.__ZHENGSHUYUN_DESKTOP_VERSION__
        if (typeof desktopVersion === 'string') {
          ctx.slots.inject('settings.general.group.updates.item', () => ctx.slots.register({
            name: 'settings.general.group.updates.item', id: 'current-version', priority: -1, order: 101, locale: 'settings',
            inject: () => ({ version: desktopVersion }),
          }, DesktopVersionRow))
        }
        ctx.effect(() => ctx.locale.register(accountLocale, accountMessages))
        const nativeUpdates = resolveDesktopUpdates()
        let openUpdateCheck = nativeUpdates === undefined ? undefined : () => nativeUpdates.open()
        const updateHint = createSnapshotStore(undefined)
        let onUpdateShortcut
        if (nativeUpdates?.brand || window.__ZHENGSHUYUN_DESKTOP_UPDATE_CHECK__ === true) {
          const update = createSnapshotStore(undefined)
          let revealFile
          if (!nativeUpdates?.brand) ctx.inject(['remote', 'remote.desktopFiles'], scope => {
            scope.effect(() => {
              revealFile = path => scope.remote.desktopFiles.open({ path, action: 'reveal' })
              return () => { revealFile = undefined }
            })
          })
          const updateOperations = nativeUpdates?.brand
            ? createSignedUpdateOperations(update, updateHint, nativeUpdates)
            : createDesktopUpdateOperations(update, updateHint, async path => {
              const result = await revealFile?.(path)
              if (!result?.ok) throw new Error('无法打开安装包所在文件夹')
            })
          openUpdateCheck = async () => updateOperations.check(true)
          onUpdateShortcut = () => updateOperations.triggerShortcut()
          ctx.effect(() => {
            updateOperations.start()
            return updateOperations.dispose
          })
          ctx.slots.inject('shell.overlay', () => ctx.slots.register({
            name: 'shell.overlay', id: 'zhengshuyun-desktop-update-dialog', locale: accountLocale,
            inject: () => ({ operations: updateOperations, version: desktopVersion, hooks: { update } }),
          }, DesktopUpdateDialog))
          ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
            name: 'sidebar.footer.action', id: 'zhengshuyun-desktop-update-shortcut', order: 100, locale: accountLocale,
            inject: () => ({ onTrigger: onUpdateShortcut, hooks: { updateHint } }),
          }, DesktopUpdateRailShortcut))
        }
        const account = createSnapshotStore({ status: 'loading' })
        const action = createSnapshotStore({})
        const controller = new AbortController()
        const operations = createAccountOperations(account, action, controller.signal)
        ctx.effect(() => () => { controller.abort() })
        ctx.inject(['remote'], accountCtx => {
          accountCtx.effect(() => accountCtx.remote.$on('credentials/record-updated', key => {
            if (key.startsWith('zhengshuyun-brand/logto-')) void operations.refreshAccount()
          }))
          accountCtx.on('connection/reset', () => { void operations.refreshAccount() })
          void operations.refreshAccount()
        })
        ctx.slots.inject('settings.launcher', () => ctx.slots.register({
          name: 'settings.launcher', priority: -1, locale: accountLocale,
          inject: () => ({ operations, openUpdateCheck, onUpdateShortcut, hooks: { account, action, updateHint } }),
        }, AccountLauncher))
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'account', priority: -1, order: -10,
          label: () => ctx.locale.bind(accountLocale)('nav'), locale: accountLocale,
          inject: () => ({ operations, hooks: { account, action } }),
        }, AccountSection))
        if (openUpdateCheck !== undefined) {
          ctx.slots.inject('settings.general.group.updates.item', () => ctx.slots.register({
            name: 'settings.general.group.updates.item', id: 'zhengshuyun-check-updates', order: 102, locale: accountLocale,
            inject: () => ({ openUpdateCheck }),
          }, DesktopUpdateRow))
        }
      },
    }
  },
})
