import { saveBookmark } from './api.js'

function flash(msg) {
  document.getElementById('msg').textContent = msg
}

async function load() {
  const s = await chrome.storage.local.get({ port: 3000, token: '' })
  document.getElementById('port').value = s.port
  document.getElementById('token').value = s.token
}

document.getElementById('save').onclick = async () => {
  await chrome.storage.local.set({
    port: Number(document.getElementById('port').value) || 3000,
    token: document.getElementById('token').value.trim(),
  })
  flash('设置已保存')
}

document.getElementById('saveCurrent').onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab) return flash('没有活动标签页')
  const s = await chrome.storage.local.get({ port: 3000, token: '' })
  try {
    await saveBookmark({
      port: s.port,
      token: s.token,
      url: tab.url,
      title: tab.title || tab.url,
      description: '',
    })
    flash('已保存 ✓')
  } catch (e) {
    flash('保存失败：' + e.message)
  }
}

load()
