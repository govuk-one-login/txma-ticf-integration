import { getEnv } from '../../../common/utils/helpers'
import { ZendeskApiSecrets } from '../../types/zendeskApiSecrets'
import { checkSecretsSet } from './checkSecrets'
import { retrieveSecrets } from './retrieveSecrets'

export const retrieveZendeskApiSecrets =
  async (): Promise<ZendeskApiSecrets> => {
    const secretName = getEnv('ZENDESK_API_SECRETS_ARN')
    const secrets = await retrieveSecrets(secretName)
    checkSecretsSet(secretName, secrets, [
      'ZENDESK_API_KEY',
      'ZENDESK_API_USER_ID',
      'ZENDESK_API_USER_EMAIL',
      'ZENDESK_HOSTNAME',
      'ZENDESK_OAUTH_CLIENT_ID',
      'ZENDESK_OAUTH_CLIENT_SECRET',
      'ZENDESK_WEBHOOK_SECRET_KEY'
    ])
    return {
      zendeskApiKey: secrets['ZENDESK_API_KEY'],
      zendeskApiUserId: secrets['ZENDESK_API_USER_ID'],
      zendeskApiUserEmail: secrets['ZENDESK_API_USER_EMAIL'],
      zendeskHostName: secrets['ZENDESK_HOSTNAME'],
      zendeskOAuthClientId: secrets['ZENDESK_OAUTH_CLIENT_ID'],
      zendeskOAuthClientSecret: secrets['ZENDESK_OAUTH_CLIENT_SECRET'],
      zendeskWebhookSecretKey: secrets['ZENDESK_WEBHOOK_SECRET_KEY']
    }
  }
