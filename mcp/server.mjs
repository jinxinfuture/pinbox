// Pinbox MCP server — 让 AI agent 检索你本地收藏的书签
//
// 运行:
//   node mcp/server.mjs
//   (需 Pinbox 后端在 localhost 运行，默认端口 3000；可用 PINBOX_PORT 覆盖)
//
// WorkBuddy 配置 (~/.workbuddy/mcp.json):
// {
//   "mcpServers": {
//     "pinbox": {
//       "command": "node",
//       "args": ["/绝对路径/pinbox/mcp/server.mjs"],
//       "env": { "PINBOX_PORT": "3000" }
//     }
//   }
// }
// 若 Pinbox 以 PINBOX_TOKEN 启动，env 再加 "PINBOX_TOKEN": "你的token"
//
// 说明: MCP server 是后端进程，用 Node fetch 调 Pinbox REST API，不受浏览器 CORS 限制。
//       检索时 Pinbox 需处于运行状态。

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { fileURLToPath } from 'url'

// MCP server 只调本地 Pinbox。若环境设了 HTTP(S)_PROXY，Node 22 的 fetch 会把 localhost
// 请求转发给代理导致 ECONNREFUSED。清掉代理变量，确保直连 127.0.0.1。
for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy']) {
  delete process.env[k]
}

function apiBase() {
  const port = process.env.PINBOX_PORT || '3000'
  return `http://127.0.0.1:${port}`
}

// 底层 API 调用；baseUrl 每次从 env 读取，便于测试时指向 mock 服务
export async function callApi(method, path, { baseUrl = apiBase(), token = process.env.PINBOX_TOKEN || '', body } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(baseUrl + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`Pinbox API ${res.status} ${method} ${path}: ${text.slice(0, 200)}`)
  }
  if (res.status === 204) return null
  return res.json()
}

export function buildServer() {
  const server = new McpServer({ name: 'pinbox', version: '0.2.0' })

  server.tool(
    'search_bookmarks',
    "Search the user's locally saved bookmarks in Pinbox. Call this BEFORE a web search when the agent needs a site or topic the user may have bookmarked. Supports free-text plus optional tag / collection filters.",
    {
      query: z.string().optional().describe('Free-text over url, title, description'),
      tag: z.string().optional().describe('Exact tag name filter'),
      collection: z.string().optional().describe('Exact collection (folder) name filter'),
      limit: z.number().int().min(1).max(50).optional().describe('Max results (default 10)'),
    },
    async ({ query, tag, collection, limit }) => {
      const p = new URLSearchParams()
      if (query) p.set('text', query)
      if (tag) p.set('tag', tag)
      if (collection) p.set('collection', collection)
      const rows = await callApi('GET', `/api/search?${p.toString()}`)
      const results = (limit ? rows.slice(0, limit) : rows).map((b) => ({
        id: b.id,
        title: b.title,
        url: b.url,
        description: b.description,
        tags: b.tags ?? [],
        collections: b.collections ?? [],
      }))
      return { content: [{ type: 'text', text: JSON.stringify({ count: results.length, results }, null, 2) }] }
    },
  )

  server.tool(
    'get_bookmark',
    'Get one bookmark by its id.',
    { id: z.number().int().describe('Bookmark id') },
    async ({ id }) => {
      const b = await callApi('GET', `/api/bookmarks/${id}`)
      return { content: [{ type: 'text', text: JSON.stringify(b, null, 2) }] }
    },
  )

  server.tool('list_collections', 'List all collections (folders) in Pinbox.', {}, async () => {
    const cols = await callApi('GET', '/api/collections')
    return { content: [{ type: 'text', text: JSON.stringify(cols, null, 2) }] }
  })

  server.tool('list_tags', 'List all tag names used in Pinbox.', {}, async () => {
    const tags = await callApi('GET', '/api/tags')
    return { content: [{ type: 'text', text: JSON.stringify(tags, null, 2) }] }
  })

  return server
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (invokedDirectly) {
  const server = buildServer()
  const transport = new StdioServerTransport()
  await server.connect(transport)
}
