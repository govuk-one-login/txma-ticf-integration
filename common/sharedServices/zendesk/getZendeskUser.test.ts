import { vi } from 'vitest'
import { TEST_ZENDESK_ACCESS_TOKEN } from '../../../common/utils/tests/testConstants'
import * as mockHttpsRequestUtils from '../../utils/tests/mocks/httpsRequestUtils'
import { givenAllSecretsAvailable } from '../../utils/tests/mocks/retrieveSecretKeys'
import { logger } from '../logger'
import { getZendeskUser } from './getZendeskUser'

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
  user: {
    email: 'example@example.com',
    name: 'test'
  }
}
const userId = 123

describe('get zendesk ticket information', () => {
  beforeEach(() => {
    givenAllSecretsAvailable()
    mockHttpsRequestUtils.givenAccessTokenAvailable()
    vi.spyOn(logger, 'info')
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  test('show user call succeeds', async () => {
    // Unit Test
    mockHttpsRequestUtils.givenSuccessfulApiCall(successResponse)
    const user = await getZendeskUser(userId)

    expectSuccessfulApiCallToBeMade()
    expect(user).toEqual(successResponse.user)
  })

  test('show user call fails', async () => {
    // Unit Test
    mockHttpsRequestUtils.givenUnsuccessfulApiCall()

    const error = async () => {
      await getZendeskUser(userId)
    }
    await expect(error()).rejects.toThrow('There was an error.')
  })

  test('show user call succeeds but returns invalid data format', async () => {
    // Unit Test
    const invalidResponse = {
      user: {
        email: 123, // should be string
        name: true // should be string
      }
    }
    mockHttpsRequestUtils.givenSuccessfulApiCall(invalidResponse)

    const error = async () => {
      await getZendeskUser(userId)
    }
    await expect(error()).rejects.toThrow(
      'The returned data was not a Zendesk user'
    )
  })
})

const expectSuccessfulApiCallToBeMade = () => {
  expect(mockHttpsRequestUtils.mockMakeHttpsRequest.mock.calls.length).toBe(1)
  expect(mockHttpsRequestUtils.mockMakeHttpsRequest).toHaveBeenCalledWith(
    {
      method: 'GET',
      hostname: 'example-host.zendesk.com',
      path: `/api/v2/users/${userId}.json`,
      headers: {
        Authorization: `Bearer ${TEST_ZENDESK_ACCESS_TOKEN}`
      }
    },
    undefined
  )
}
