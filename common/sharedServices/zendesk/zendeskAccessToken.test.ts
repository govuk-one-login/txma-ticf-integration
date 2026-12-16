import { vi } from 'vitest'
import {
  clearZendeskAccessTokenCache,
  getZendeskAccessToken,
  isZendeskInvalidTokenResponse,
  TOKEN_EXPIRY_BUFFER_MS,
  ZendeskOAuthClientConfig
} from './zendeskAccessToken'

const config: ZendeskOAuthClientConfig = {
  hostname: 'example-host.zendesk.com',
  clientId: 'my_client',
  clientSecret: 'mySuperSecretValue',
  scope: 'tickets:read tickets:write users:read'
}

const mockFetch = vi.fn()

const tokenResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })

const givenTokenIssued = (accessToken: string, expiresIn = 1800) => {
  mockFetch.mockResolvedValueOnce(
    tokenResponse({
      access_token: accessToken,
      token_type: 'bearer',
      expires_in: expiresIn
    })
  )
}

describe('getZendeskAccessToken', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch)
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-11T10:00:00Z'))
    clearZendeskAccessTokenCache()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    mockFetch.mockReset()
  })

  it('requests a token using the client credentials grant', async () => {
    // Unit Test
    givenTokenIssued('token-1')

    const token = await getZendeskAccessToken(config)

    expect(token).toBe('token-1')
    expect(mockFetch).toHaveBeenCalledTimes(1)
    const [url, init] = mockFetch.mock.calls[0]
    expect(url).toBe('https://example-host.zendesk.com/oauth/tokens')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({
      'Content-Type': 'application/x-www-form-urlencoded'
    })
    expect(Object.fromEntries(init.body as URLSearchParams)).toEqual({
      grant_type: 'client_credentials',
      client_id: 'my_client',
      client_secret: 'mySuperSecretValue',
      scope: 'tickets:read tickets:write users:read'
    })
  })

  it('reuses the cached token while it is still valid', async () => {
    // Unit Test
    givenTokenIssued('token-1')

    await getZendeskAccessToken(config)
    vi.advanceTimersByTime(10 * 60 * 1000)
    const token = await getZendeskAccessToken(config)

    expect(token).toBe('token-1')
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })

  it('requests a new token when the cached one is about to expire', async () => {
    // Unit Test
    givenTokenIssued('token-1', 1800)
    givenTokenIssued('token-2', 1800)

    await getZendeskAccessToken(config)
    vi.advanceTimersByTime(1800 * 1000 - TOKEN_EXPIRY_BUFFER_MS)
    const token = await getZendeskAccessToken(config)

    expect(token).toBe('token-2')
    expect(mockFetch).toHaveBeenCalledTimes(2)
  })

  it('requests a new token after the cache is cleared', async () => {
    // Unit Test
    givenTokenIssued('token-1')
    givenTokenIssued('token-2')

    await getZendeskAccessToken(config)
    clearZendeskAccessTokenCache()
    const token = await getZendeskAccessToken(config)

    expect(token).toBe('token-2')
    expect(mockFetch).toHaveBeenCalledTimes(2)
  })

  it('does not reuse a cached token for a different client', async () => {
    // Unit Test
    givenTokenIssued('token-1')
    givenTokenIssued('token-2')

    await getZendeskAccessToken(config)
    const token = await getZendeskAccessToken({
      ...config,
      clientId: 'another_client'
    })

    expect(token).toBe('token-2')
    expect(mockFetch).toHaveBeenCalledTimes(2)
  })

  it('throws a clear error without secret values when the token request fails', async () => {
    // Unit Test
    mockFetch.mockResolvedValueOnce(
      tokenResponse(
        {
          error: 'invalid_client',
          error_description: 'The client failed to authenticate'
        },
        401
      )
    )

    const error = (await getZendeskAccessToken(config).catch(
      (e: unknown) => e
    )) as Error

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe(
      "Zendesk OAuth token request failed with status 401 (invalid_client) for client 'my_client'"
    )
    expect(error.message).not.toContain(config.clientSecret)
  })

  it('throws when the response has no access token', async () => {
    // Unit Test
    mockFetch.mockResolvedValueOnce(tokenResponse({ token_type: 'bearer' }))

    await expect(getZendeskAccessToken(config)).rejects.toThrow(
      "Zendesk OAuth token response did not include an access token for client 'my_client'"
    )
  })

  it('handles a non-JSON error response', async () => {
    // Unit Test
    mockFetch.mockResolvedValueOnce(
      new Response('Bad gateway', { status: 502 })
    )

    await expect(getZendeskAccessToken(config)).rejects.toThrow(
      "Zendesk OAuth token request failed with status 502 (unknown) for client 'my_client'"
    )
  })

  it('defaults to a 30 minute lifetime when expires_in is missing', async () => {
    // Unit Test
    mockFetch.mockResolvedValueOnce(tokenResponse({ access_token: 'token-1' }))
    givenTokenIssued('token-2')

    await getZendeskAccessToken(config)
    vi.advanceTimersByTime(1800 * 1000 - TOKEN_EXPIRY_BUFFER_MS - 1000)
    expect(await getZendeskAccessToken(config)).toBe('token-1')
    vi.advanceTimersByTime(1000)
    expect(await getZendeskAccessToken(config)).toBe('token-2')
  })
})

describe('isZendeskInvalidTokenResponse', () => {
  it.each([
    [401, { error: 'invalid_token' }, true],
    [401, { error: 'Couldn\u2019t authenticate you' }, false],
    [401, 'invalid_token', false],
    [401, null, false],
    [403, { error: 'invalid_token' }, false],
    [undefined, { error: 'invalid_token' }, false]
  ])('status %s with body %j returns %s', (statusCode, body, expected) => {
    // Unit Test
    expect(isZendeskInvalidTokenResponse(statusCode, body)).toBe(expected)
  })
})
