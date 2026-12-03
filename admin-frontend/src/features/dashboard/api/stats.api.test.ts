import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { getStats } from './stats.api'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { mockStats } from '../../../test/fixtures'

describe('stats.api', () => {
  it('GET /admin/stats hits the correct path and returns the totals', async () => {
    let capturedPath = ''
    server.use(
      http.get(`${API_BASE}/admin/stats`, ({ request }) => {
        capturedPath = new URL(request.url).pathname
        return HttpResponse.json({ data: mockStats })
      }),
    )

    const stats = await getStats()

    expect(capturedPath).toBe('/api/admin/stats')
    expect(stats).toEqual(mockStats)
  })
})
