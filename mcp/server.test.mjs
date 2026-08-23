import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import http from 'node:http'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'

let mockServer
let mockPort

function makeMock() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x')
    res.setHeader('Content-Type', 'application/json')
    const sample = { id: 1, url: 'https://ex.com/a', title: '示例A', description: 'd', created_at: 't', tags: ['go'], collections: ['技术'] }
    if (url.pathname === '/api/search') {
      res.end(JSON.stringify([sample]))
    } else if (url.pathname === '/api/collections') {
      res.end(JSON.stringify([{ id: 1, name: '技术', parent_id: null }]))
    } else if (url.pathname === '/api/tags') {
      res.end(JSON.stringify(['go', 'news']))
    } else if (url.pathname.startsWith('/api/bookmarks/')) {
      res.end(JSON.stringify(sample))
    } else {
      res.statusCode = 404
      res.end('{}')
    }
  })
}

beforeAll(async () => {
  mockServer = makeMock()
  await new Promise((r) => mockServer.listen(0, r))
  mockPort = mockServer.address().port
  process.env.PINBOX_PORT = String(mockPort)
})

afterAll(() => {
  mockServer.close()
})

async function connectPair() {
  const { buildServer } = await import('./server.mjs')
  const server = buildServer()
  const [clientT, serverT] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test', version: '1' })
  await server.connect(serverT)
  await client.connect(clientT)
  return { server, client }
}

describe('pinbox mcp server', () => {
  it('lists 4 tools', async () => {
    const { client } = await connectPair()
    const list = await client.listTools()
    const names = list.tools.map((t) => t.name)
    expect(names).toContain('search_bookmarks')
    expect(names).toContain('get_bookmark')
    expect(names).toContain('list_collections')
    expect(names).toContain('list_tags')
    await client.close()
  })

  it('search_bookmarks returns trimmed results', async () => {
    const { client } = await connectPair()
    const res = await client.callTool({ name: 'search_bookmarks', arguments: { query: '示例' } })
    const parsed = JSON.parse(res.content[0].text)
    expect(parsed.count).toBe(1)
    expect(parsed.results[0].title).toBe('示例A')
    expect(parsed.results[0].collections).toContain('技术')
    await client.close()
  })

  it('list_tags returns string array', async () => {
    const { client } = await connectPair()
    const res = await client.callTool({ name: 'list_tags', arguments: {} })
    const tags = JSON.parse(res.content[0].text)
    expect(tags).toEqual(['go', 'news'])
    await client.close()
  })
})
