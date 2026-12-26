/** 安装包品牌信息及原生窗口使用的产品名称。 */
import type { DesktopLocale } from '../locale.ts'

/**
 * @param brand - 安装包清单中的桌面品牌字段。
 * @returns 主进程可以使用的品牌、数据目录、协议和下载地址。
 */
export function readPackagedBrand(brand: unknown) {
  if (typeof brand !== 'object' || brand === null
    || !('name' in brand) || typeof brand.name !== 'string' || brand.name.trim() === ''
    || !('homeDirectoryName' in brand) || typeof brand.homeDirectoryName !== 'string' || !/^\.[a-z0-9][a-z0-9-]*$/u.test(brand.homeDirectoryName)
    || !('protocol' in brand) || typeof brand.protocol !== 'string' || !/^[a-z][a-z0-9+.-]*$/u.test(brand.protocol)) {
    throw new Error('desktop: invalid packaged brand metadata')
  }
  return {
    name: brand.name,
    homeDirectoryName: brand.homeDirectoryName,
    protocol: brand.protocol,
    englishName: 'englishName' in brand && typeof brand.englishName === 'string' ? brand.englishName : undefined,
    downloadUrl: 'downloadUrl' in brand && typeof brand.downloadUrl === 'string' ? brand.downloadUrl : undefined,
  }
}

/**
 * @param locale - 桌面端语言包。
 * @param name - 安装包或开发环境指定的应用名称。
 * @returns 当前窗口的文案，未指定品牌时保留原文。
 */
export function applicationLocale(locale: DesktopLocale, name: string | undefined): DesktopLocale {
  const { messages } = locale
  const { aboutProduct } = messages
  if (name === undefined) return locale
  return { ...locale, messages: {
    ...messages,
    aboutProduct: name,
    welcomeTitle: name,
    welcomeBrand: name,
    welcomeTaglineBrand: name,
    aboutMenu: messages.aboutMenu.replace(aboutProduct, name),
    hideApplication: messages.hideApplication.replace(aboutProduct, name),
    openApplication: messages.openApplication.replace(aboutProduct, name),
    quitApplication: messages.quitApplication.replace(aboutProduct, name),
    quitTitle: messages.quitTitle.replace(aboutProduct, name),
    updateTitle: messages.updateTitle.replace(aboutProduct, name),
    startupFailed: messages.startupFailed.replace(aboutProduct, name),
  } }
}
