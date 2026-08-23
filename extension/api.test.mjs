import { describe, it, expect, vi, beforeEach } from 'vitest'
import { saveBookmark } from './api.js'

beforeEach(() => {
  global.fetch = vi.fn()
})

it('构造正确的 payload 并使用默认端口 3000', async () => {
  global.fetch.mockResolvedValue({ ok: true, status: 201, json: async () => ({ id: 1 }) })
  const r = await saveBookmark({ port: 3000, token: '', url: 'http://x.com', title: 'X', description: 'd' })
  expect(global.fetch).toHaveBeenCalledWith(
    'http://localhost:3000/api/bookmarks',
    expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://x.com', title: 'X', description: 'd', tags: [], collections: [] }),
    }),
  )
  expect(r).toEqual({ id: 1 })
})

it('带 token 时附加 Authorization 头且端口可配置', async () => {
  global.fetch.mockResolvedValue({ ok: true, status: 201, json: async () => ({ id: 2 }) })
  await saveBookmark({ port: 8080, token: 'sec', url: 'u', title: 't' })
  expect(global.fetch).toHaveBeenCalledWith(
    'http://localhost:8080/api/bookmarks',
    expect.objectContaining({
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer sec' },
    }),
  )
})

it('title 缺省回退到 url', async () => {
  global.fetch.mockResolvedValue({ ok: true, status: 201, json: async () => ({}) })
  await saveBookmark({ port: 3000, token: '', url: 'http://only.url', title: '' })
  const arg = global.fetch.mock.calls[0][1]
  expect(JSON.parse(arg.body).title).toBe('http://only.url')
})

it('非 2xx 响应抛错', async () => {
  global.fetch.mockResolvedValue({ ok: false, status: 401, json: async () => ({}) })
  await expect(saveBookmark({ port: 3000, token: 'bad', url: 'u', title: 't' })).rejects.toThrow('HTTP 401')
})
