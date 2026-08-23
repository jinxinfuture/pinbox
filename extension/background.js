import { saveBookmark } from './api.js'

const SETTINGS_DEFAULTS = { port: 3000, token: '' }

function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(SETTINGS_DEFAULTS, (v) => resolve(v))
  })
}

// 读取当前页用户选中的文字（用于作为书签描述）
async function getSelectionText(tabId) {
  try {
    const [inj] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => (window.getSelection ? window.getSelection().toString() : ''),
    })
    return inj && inj.result ? inj.result : ''
  } catch (e) {
    return ''
  }
}

function notify(ok) {
  try {
    chrome.notifications.create({
      type: 'basic',
      title: 'Pinbox',
      message: ok ? '已保存到 Pinbox ✓' : '保存失败（服务未启动或地址错误）',
    })
  } catch (e) {
    /* 忽略通知异常 */
  }
}

function safeSave(opts) {
  return saveBookmark(opts)
    .then(() => true)
    .catch(() => false)
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'save-to-pinbox',
    title: '保存到 Pinbox',
    contexts: ['page', 'selection', 'link'],
  })
})

// 右键菜单：在网页/选中文字/链接上右键 -> 保存到 Pinbox
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab) return
  let url = tab.url
  let title = tab.title
  let description = info.selectionText || ''
  if (info.linkUrl) {
    url = info.linkUrl
    title = info.linkText || info.linkUrl
  }
  const s = await getSettings()
  const ok = await safeSave({ port: s.port, token: s.token, url, title, description })
  notify(ok)
})

// 快捷键 Ctrl+Shift+Y：保存当前活动标签页（带选中文字）
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'save-current-tab') return
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab) return
  const sel = await getSelectionText(tab.id)
  const s = await getSettings()
  const ok = await safeSave({ port: s.port, token: s.token, url: tab.url, title: tab.title, description: sel })
  notify(ok)
})
