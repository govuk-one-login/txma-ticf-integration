// Zendesk OAuth access tokens using the client credentials grant.
//
// NOTE: This module is intentionally self-contained (fetch only, no repo-specific
// imports) and is copied into txma-event-replay. Keep the two copies in sync:
// txma-event-replay/common/sharedServices/zendesk/zendeskAccessToken.ts
//
// See https://developer.zendesk.com/documentation/authentication/oauth-migration/

export interface ZendeskOAuthClientConfig {
  hostname: string
  clientId: string
  clientSecret: string
  scope: string
}

interface CachedToken {
  accessToken: string
  expiresAtMs: number
  cacheKey: string
}

// Request a new token this long before the current one expires.
export const TOKEN_EXPIRY_BUFFER_MS = 60_000
const TOKEN_REQUEST_TIMEOUT_MS = 10_000
const DEFAULT_EXPIRES_IN_SECONDS = 1800

// Module scope, so the token is reused across invocations of a warm Lambda.
let cachedToken: CachedToken | undefined

const cacheKeyFor = (config: ZendeskOAuthClientConfig) =>
  `${config.hostname}|${config.clientId}|${config.scope}`

export const clearZendeskAccessTokenCache = () => {
  cachedToken = undefined
}

/**
 * True when Zendesk rejected a request because the access token is expired,
 * revoked or otherwise invalid. Only this case should trigger a token refresh;
 * other 401s and 403s are scope or permission problems.
 */
export const isZendeskInvalidTokenResponse = (
  statusCode: number | undefined,
  body: unknown
) =>
  statusCode === 401 &&
  typeof body === 'object' &&
  body !== null &&
  (body as { error?: unknown }).error === 'invalid_token'

export const getZendeskAccessToken = async (
  config: ZendeskOAuthClientConfig
): Promise<string> => {
  const cacheKey = cacheKeyFor(config)
  if (
    cachedToken &&
    cachedToken.cacheKey === cacheKey &&
    Date.now() < cachedToken.expiresAtMs - TOKEN_EXPIRY_BUFFER_MS
  ) {
    return cachedToken.accessToken
  }

  const response = await fetch(`https://${config.hostname}/oauth/tokens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      scope: config.scope
    }),
    signal: AbortSignal.timeout(TOKEN_REQUEST_TIMEOUT_MS)
  })

  const body = (await response.json().catch(() => ({}))) as {
    access_token?: unknown
    expires_in?: unknown
    error?: unknown
  }

  if (!response.ok) {
    // Only the OAuth error code is included; never the request or full body.
    const errorCode = typeof body.error === 'string' ? body.error : 'unknown'
    throw new Error(
      `Zendesk OAuth token request failed with status ${response.status} (${errorCode}) for client '${config.clientId}'`
    )
  }

  if (typeof body.access_token !== 'string' || body.access_token.length === 0) {
    throw new Error(
      `Zendesk OAuth token response did not include an access token for client '${config.clientId}'`
    )
  }

  const expiresInSeconds =
    typeof body.expires_in === 'number' && body.expires_in > 0
      ? body.expires_in
      : DEFAULT_EXPIRES_IN_SECONDS

  cachedToken = {
    accessToken: body.access_token,
    expiresAtMs: Date.now() + expiresInSeconds * 1000,
    cacheKey
  }
  return cachedToken.accessToken
}
