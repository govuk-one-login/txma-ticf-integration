import https from 'node:https'
import { ZendeskApiSecrets } from '../../types/zendeskApiSecrets'
import { HttpsRequestError, makeHttpsRequest } from '../http/httpsRequestUtils'
import { logger } from '../logger'
import {
  clearZendeskAccessTokenCache,
  getZendeskAccessToken,
  isZendeskInvalidTokenResponse,
  ZendeskOAuthClientConfig
} from './zendeskAccessToken'

// Must stay within the allowed scopes configured on the TICF OAuth client.
export const ZENDESK_OAUTH_SCOPE = 'tickets:read tickets:write users:read'

const oauthConfigFrom = (
  secrets: ZendeskApiSecrets
): ZendeskOAuthClientConfig => ({
  hostname: secrets.zendeskHostName,
  clientId: secrets.zendeskOAuthClientId,
  clientSecret: secrets.zendeskOAuthClientSecret,
  scope: ZENDESK_OAUTH_SCOPE
})

const sendWithToken = async (
  secrets: ZendeskApiSecrets,
  options: https.RequestOptions,
  postData: Record<string, unknown> | undefined,
  accessToken: string
) =>
  makeHttpsRequest(
    {
      ...options,
      hostname: secrets.zendeskHostName,
      headers: { ...options.headers, Authorization: `Bearer ${accessToken}` }
    },
    postData
  )

/**
 * Makes a Zendesk API request authenticated with an OAuth access token.
 * If Zendesk reports the token as invalid, the cached token is discarded and
 * the request is retried once with a new token.
 */
export const makeZendeskApiRequest = async (
  secrets: ZendeskApiSecrets,
  options: Omit<https.RequestOptions, 'hostname' | 'host'>,
  postData: Record<string, unknown> | undefined = undefined
) => {
  const config = oauthConfigFrom(secrets)
  try {
    return await sendWithToken(
      secrets,
      options,
      postData,
      await getZendeskAccessToken(config)
    )
  } catch (error) {
    if (
      !(error instanceof HttpsRequestError) ||
      !isZendeskInvalidTokenResponse(error.statusCode, error.responseBody)
    ) {
      throw error
    }
    logger.warn('Zendesk access token rejected, requesting a new token')
    clearZendeskAccessTokenCache()
    return sendWithToken(
      secrets,
      options,
      postData,
      await getZendeskAccessToken(config)
    )
  }
}
