import { vi } from 'vitest'
import { logger } from '../../../common/sharedServices/logger'
import * as mockHttpsRequestUtils from '../../../common/utils/tests/mocks/httpsRequestUtils'
import { givenAllSecretsAvailable } from '../../../common/utils/tests/mocks/retrieveSecretKeys'
import {
  ALL_ZENDESK_SECRETS,
  TEST_ZENDESK_ACCESS_TOKEN,
  ZENDESK_TICKET_ID,
  ZENDESK_TICKET_ID_AS_NUMBER
} from '../../../common/utils/tests/testConstants'
import { getZendeskTicket } from './getZendeskTicket'
import { ZENDESK_OAUTH_SCOPE } from './zendeskApiRequest'

vi.mock('../secrets/retrieveZendeskApiSecrets', () => ({
  retrieveZendeskApiSecrets: vi.fn()
}))

vi.mock('../http/httpsRequestUtils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../http/httpsRequestUtils')>()),
  makeHttpsRequest: vi.fn()
}))

vi.mock('./zendeskAccessToken', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./zendeskAccessToken')>()),
  getZendeskAccessToken: vi.fn(),
  clearZendeskAccessTokenCache: vi.fn()
}))

const successResponse = {
  ticket: {
    id: ZENDESK_TICKET_ID_AS_NUMBER,
    requester_id: 123,
    custom_fields: [
      {
        id: 123,
        value: 'test'
      }
    ]
  }
}

const invalidResponse = {
  ticket: {
    id: ZENDESK_TICKET_ID_AS_NUMBER,
    requester_id: 123
  }
}

describe('get zendesk ticket information', () => {
  beforeEach(() => {
    givenAllSecretsAvailable()
    mockHttpsRequestUtils.givenAccessTokenAvailable()
    vi.spyOn(logger, 'info')
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  test('show ticket call succeeds', async () => {
    // Unit Test
    mockHttpsRequestUtils.givenSuccessfulApiCall(successResponse)
    const ticket = await getZendeskTicket(ZENDESK_TICKET_ID)

    expectSuccessfulApiCallToBeMade()
    expect(ticket).toEqual(successResponse.ticket)
  })

  test('throws error if response is not a zendesk ticket', async () => {
    // Unit Test
    mockHttpsRequestUtils.givenSuccessfulApiCall(invalidResponse)

    const error = async () => {
      await getZendeskTicket(ZENDESK_TICKET_ID)
    }

    await expect(error()).rejects.toThrow(
      'The returned data was not a Zendesk ticket'
    )
  })

  test('show ticket call fails', async () => {
    // Unit Test
    mockHttpsRequestUtils.givenUnsuccessfulApiCall()

    const error = async () => {
      await getZendeskTicket(ZENDESK_TICKET_ID)
    }
    await expect(error()).rejects.toThrow('There was an error.')
  })
})

const expectSuccessfulApiCallToBeMade = () => {
  expect(mockHttpsRequestUtils.mockGetZendeskAccessToken).toHaveBeenCalledWith({
    hostname: ALL_ZENDESK_SECRETS.zendeskHostName,
    clientId: ALL_ZENDESK_SECRETS.zendeskOAuthClientId,
    clientSecret: ALL_ZENDESK_SECRETS.zendeskOAuthClientSecret,
    scope: ZENDESK_OAUTH_SCOPE
  })
  expect(mockHttpsRequestUtils.mockMakeHttpsRequest.mock.calls.length).toBe(1)
  expect(mockHttpsRequestUtils.mockMakeHttpsRequest).toHaveBeenCalledWith(
    {
      method: 'GET',
      hostname: 'example-host.zendesk.com',
      path: `/api/v2/tickets/${ZENDESK_TICKET_ID}.json`,
      headers: {
        Authorization: `Bearer ${TEST_ZENDESK_ACCESS_TOKEN}`
      }
    },
    undefined
  )
}
