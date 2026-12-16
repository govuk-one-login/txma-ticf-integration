import { zendeskCopy } from '../../../common/constants/zendeskCopy'
import {
  isZendeskTicketResult,
  ZendeskTicket
} from '../../types/zendeskTicketResult'
import { interpolateTemplate } from '../../utils/interpolateTemplate'
import { logger } from '../logger'
import { retrieveZendeskApiSecrets } from '../secrets/retrieveZendeskApiSecrets'
import { makeZendeskApiRequest } from './zendeskApiRequest'

export const getZendeskTicket = async (id: string): Promise<ZendeskTicket> => {
  const secrets = await retrieveZendeskApiSecrets()
  const data = await makeZendeskApiRequest(secrets, {
    method: 'GET',
    path: `/api/v2/tickets/${id}.json`
  })

  if (!isZendeskTicketResult(data)) {
    throw Error(interpolateTemplate('throwNotZendeskTicket', zendeskCopy))
  }
  logger.info('Retrieved Zendesk ticket successfully')
  return data.ticket
}
