// 与 Pinbox 后端交互的纯逻辑层，便于在 Node 下单测（无需 Chrome API）。

/**
 * 保存一条书签到 Pinbox。
 * @param {object} opts
 * @param {number} opts.port 后端端口，默认 3000
 * @param {string} opts.token 可选 Bearer token（未开启鉴权时留空）
 * @param {string} opts.url 书签 URL（必填）
 * @param {string} opts.title 标题
 * @param {string} [opts.description] 描述（可来自网页选中文字）
 * @returns {Promise<object>} 后端返回的书签对象
 */
export async function saveBookmark({ port = 3000, token = '', url, title, description = '' }) {
  const payload = {
    url,
    title: title || url,
    description: description || '',
    tags: [],
    collections: [],
  }
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = 'Bearer ' + token
  const res = await fetch(`http://localhost:${port}/api/bookmarks`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error('HTTP ' + res.status)
  }
  return res.json()
}
