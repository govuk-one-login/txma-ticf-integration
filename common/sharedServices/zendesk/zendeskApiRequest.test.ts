import { vi } from 'vitest'
import * as mockHttpsRequestUtils from '../../utils/tests/mocks/httpsRequestUtils'
import {
  ALL_ZENDESK_SECRETS,
  TEST_ZENDESK_ACCESS_TOKEN
} from '../../utils/tests/testConstants'
import { HttpsRequestError } from '../http/httpsRequestUtils'
import { logger } from '../logger'
import { makeZendeskApiRequest, ZENDESK_OAUTH_SCOPE } from './zendeskApiRequest'

vi.mock('../http/httpsRequestUtils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../http/httpsRequestUtils')>()),
  makeHttpsRequest: vi.fn()
}))

vi.mock('./zendeskAccessToken', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./zendeskAccessToken')>()),
  getZendeskAccessToken: vi.fn(),
  clearZendeskAccessTokenCache: vi.fn()
}))

const options = { method: 'GET', path: '/api/v2/tickets/1.json' }
const NEW_ACCESS_TOKEN = 'myNewZendeskAccessToken'

const httpsError = (statusCode: number, body: unknown) =>
  new HttpsRequestError(`status ${statusCode}`, statusCode, body)

const requestSentWithToken = (accessToken: string) => ({
  method: 'GET',
  path: '/api/v2/tickets/1.json',
  hostname: ALL_ZENDESK_SECRETS.zendeskHostName,
  headers: { Authorization: `Bearer ${accessToken}` }
})

describe('makeZendeskApiRequest', () => {
  beforeEach(() => {
    vi.spyOn(logger, 'warn')
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('sends the request with a Bearer token from the TICF OAuth client', async () => {
    // Unit Test
    mockHttpsRequestUtils.givenAccessTokenAvailable()
    mockHttpsRequestUtils.givenSuccessfulApiCall({ ok: true })

    const result = await makeZendeskApiRequest(ALL_ZENDESK_SECRETS, options)

    expect(result).toEqual({ ok: true })
    expect(
      mockHttpsRequestUtils.mockGetZendeskAccessToken
    ).toHaveBeenCalledWith({
      hostname: ALL_ZENDESK_SECRETS.zendeskHostName,
      clientId: ALL_ZENDESK_SECRETS.zendeskOAuthClientId,
      clientSecret: ALL_ZENDESK_SECRETS.zendeskOAuthClientSecret,
      scope: ZENDESK_OAUTH_SCOPE
    })
    expect(mockHttpsRequestUtils.mockMakeHttpsRequest).toHaveBeenCalledWith(
      requestSentWithToken(TEST_ZENDESK_ACCESS_TOKEN),
      undefined
    )
  })

  it('keeps existing headers and post data', async () => {
    // Unit Test
    mockHttpsRequestUtils.givenAccessTokenAvailable()
    mockHttpsRequestUtils.givenSuccessfulApiCall()
    const postData = { ticket: { status: 'closed' } }

    await makeZendeskApiRequest(
      ALL_ZENDESK_SECRETS,
      {
        method: 'PUT',
        path: '/api/v2/tickets/1',
        headers: { 'Content-Type': 'application/json' }
      },
      postData
    )

    expect(mockHttpsRequestUtils.mockMakeHttpsRequest).toHaveBeenCalledWith(
      {
        method: 'PUT',
        path: '/api/v2/tickets/1',
        hostname: ALL_ZENDESK_SECRETS.zendeskHostName,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${TEST_ZENDESK_ACCESS_TOKEN}`
        }
      },
      postData
    )
  })

  it('refreshes the token and retries once when Zendesk returns 401 invalid_token', async () => {
    // Unit Test
    mockHttpsRequestUtils.mockGetZendeskAccessToken
      .mockResolvedValueOnce(TEST_ZENDESK_ACCESS_TOKEN)
      .mockResolvedValueOnce(NEW_ACCESS_TOKEN)
    mockHttpsRequestUtils.mockMakeHttpsRequest
      .mockRejectedValueOnce(httpsError(401, { error: 'invalid_token' }))
      .mockResolvedValueOnce({ ok: true })

    const result = await makeZendeskApiRequest(ALL_ZENDESK_SECRETS, options)

    expect(result).toEqual({ ok: true })
    expect(
      mockHttpsRequestUtils.mockClearZendeskAccessTokenCache
    ).toHaveBeenCalledTimes(1)
    expect(mockHttpsRequestUtils.mockMakeHttpsRequest).toHaveBeenCalledTimes(2)
    expect(mockHttpsRequestUtils.mockMakeHttpsRequest).toHaveBeenLastCalledWith(
      requestSentWithToken(NEW_ACCESS_TOKEN),
      undefined
    )
    expect(logger.warn).toHaveBeenCalledWith(
      'Zendesk access token rejected, requesting a new token'
    )
  })

  it('only retries once if the new token is also rejected', async () => {
    // Unit Test
    mockHttpsRequestUtils.givenAccessTokenAvailable()
    const invalidToken = httpsError(401, { error: 'invalid_token' })
    mockHttpsRequestUtils.mockMakeHttpsRequest.mockRejectedValue(invalidToken)

    await expect(
      makeZendeskApiRequest(ALL_ZENDESK_SECRETS, options)
    ).rejects.toBe(invalidToken)
    expect(mockHttpsRequestUtils.mockMakeHttpsRequest).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['401 without invalid_token', httpsError(401, { error: 'Forbidden' })],
    ['403', httpsError(403, { error: 'Forbidden' })],
    ['500', httpsError(500, {})],
    ['a non-HTTP error', new Error('socket hang up')]
  ])('does not retry on %s', async (_description, error) => {
    // Unit Test
    mockHttpsRequestUtils.givenAccessTokenAvailable()
    mockHttpsRequestUtils.mockMakeHttpsRequest.mockRejectedValue(error)

    await expect(
      makeZendeskApiRequest(ALL_ZENDESK_SECRETS, options)
    ).rejects.toBe(error)
    expect(mockHttpsRequestUtils.mockMakeHttpsRequest).toHaveBeenCalledTimes(1)
    expect(
      mockHttpsRequestUtils.mockClearZendeskAccessTokenCache
    ).not.toHaveBeenCalled()
  })

  it('surfaces token request failures without calling the API', async () => {
    // Unit Test
    mockHttpsRequestUtils.mockGetZendeskAccessToken.mockRejectedValue(
      new Error('Zendesk OAuth token request failed with status 401')
    )

    await expect(
      makeZendeskApiRequest(ALL_ZENDESK_SECRETS, options)
    ).rejects.toThrow('Zendesk OAuth token request failed with status 401')
    expect(mockHttpsRequestUtils.mockMakeHttpsRequest).not.toHaveBeenCalled()
  })
})
