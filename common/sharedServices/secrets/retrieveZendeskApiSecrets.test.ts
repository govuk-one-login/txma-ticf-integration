// Under test

import { type MockedFunction, vi } from 'vitest'
import { TEST_ZENDESK_SECRET_ARN } from '../../../common/utils/tests/testConstants'
// Dependencies
import { retrieveSecrets } from './retrieveSecrets'
import { retrieveZendeskApiSecrets } from './retrieveZendeskApiSecrets'

vi.mock('./retrieveSecrets', () => ({
  retrieveSecrets: vi.fn()
}))

const mockRetrieveSecrets = retrieveSecrets as MockedFunction<
  typeof retrieveSecrets
>

const TEST_ZENDESK_API_KEY = 'myZendeskApiKey'
const TEST_ZENDESK_API_USER_ID = 'myZendeskApiUserId'
const TEST_ZENDESK_API_USER_EMAIL = 'myZendeskApiUserEmail'
const TEST_ZENDESK_HOSTNAME = 'example-host.zendesk.com'
const TEST_ZENDESK_OAUTH_CLIENT_ID = 'my_zendesk_oauth_client'
const TEST_ZENDESK_OAUTH_CLIENT_SECRET = 'myZendeskOAuthClientSecret'
const TEST_ZENDESK_WEBHOOK_SECRET_KEY = 'testSecretKey123'

describe('retrieveZendeskApiSecrets', () => {
  const givenSecretKeysSet = (secrets: Record<string, string>) => {
    mockRetrieveSecrets.mockResolvedValue(secrets)
  }
  const allSecretKeys = {
    ZENDESK_API_KEY: TEST_ZENDESK_API_KEY,
    ZENDESK_API_USER_ID: TEST_ZENDESK_API_USER_ID,
    ZENDESK_API_USER_EMAIL: TEST_ZENDESK_API_USER_EMAIL,
    ZENDESK_HOSTNAME: TEST_ZENDESK_HOSTNAME,
    ZENDESK_OAUTH_CLIENT_ID: TEST_ZENDESK_OAUTH_CLIENT_ID,
    ZENDESK_OAUTH_CLIENT_SECRET: TEST_ZENDESK_OAUTH_CLIENT_SECRET,
    ZENDESK_WEBHOOK_SECRET_KEY: TEST_ZENDESK_WEBHOOK_SECRET_KEY
  }

  const givenAllSecretsAvailable = () => {
    givenSecretKeysSet(allSecretKeys)
  }

  it('should return object containing secrets when available', async () => {
    // Unit Test
    givenAllSecretsAvailable()
    const secrets = await retrieveZendeskApiSecrets()
    expect(secrets.zendeskApiKey).toEqual(TEST_ZENDESK_API_KEY)
    expect(secrets.zendeskApiUserEmail).toEqual(TEST_ZENDESK_API_USER_EMAIL)
    expect(secrets.zendeskApiUserId).toEqual(TEST_ZENDESK_API_USER_ID)
    expect(secrets.zendeskHostName).toEqual(TEST_ZENDESK_HOSTNAME)
    expect(secrets.zendeskOAuthClientId).toEqual(TEST_ZENDESK_OAUTH_CLIENT_ID)
    expect(secrets.zendeskOAuthClientSecret).toEqual(
      TEST_ZENDESK_OAUTH_CLIENT_SECRET
    )
    expect(secrets.zendeskWebhookSecretKey).toEqual(
      TEST_ZENDESK_WEBHOOK_SECRET_KEY
    )
    expect(retrieveSecrets).toHaveBeenCalledWith(TEST_ZENDESK_SECRET_ARN)
  })

  const keyList: string[] = [
    'ZENDESK_API_KEY',
    'ZENDESK_API_USER_ID',
    'ZENDESK_API_USER_EMAIL',
    'ZENDESK_HOSTNAME',
    'ZENDESK_OAUTH_CLIENT_ID',
    'ZENDESK_OAUTH_CLIENT_SECRET',
    'ZENDESK_WEBHOOK_SECRET_KEY'
  ]

  keyList.forEach((keyToOmit) => {
    it(`should throw an error when the secret key ${keyToOmit} is not set`, async () => {
      // Unit Test
      const secretCollection: Record<string, string> = { ...allSecretKeys }

      delete secretCollection[keyToOmit]
      givenSecretKeysSet(secretCollection)

      await expect(retrieveZendeskApiSecrets()).rejects.toThrow(
        `Secret with key ${keyToOmit} not set in ${TEST_ZENDESK_SECRET_ARN}`
      )
    })
  })
})
