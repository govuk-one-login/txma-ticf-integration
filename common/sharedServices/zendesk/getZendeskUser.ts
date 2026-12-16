import { isZendeskUserResult, ZendeskUser } from '../../types/zendeskUserResult'
import { logger } from '../logger'
import { retrieveZendeskApiSecrets } from '../secrets/retrieveZendeskApiSecrets'
import { makeZendeskApiRequest } from './zendeskApiRequest'

export const getZendeskUser = async (userId: number): Promise<ZendeskUser> => {
  const secrets = await retrieveZendeskApiSecrets()
  const data = await makeZendeskApiRequest(secrets, {
    method: 'GET',
    path: `/api/v2/users/${userId}.json`
  })

  if (!isZendeskUserResult(data)) {
    throw new Error('The returned data was not a Zendesk user')
  }
  logger.info('Retrieved Zendesk user info successfully')
  return data.user
}
