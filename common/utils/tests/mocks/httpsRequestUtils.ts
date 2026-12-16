import { type MockedFunction } from 'vitest'
import { makeHttpsRequest } from '../../../sharedServices/http/httpsRequestUtils'
import {
  clearZendeskAccessTokenCache,
  getZendeskAccessToken
} from '../../../sharedServices/zendesk/zendeskAccessToken'
import { TEST_ZENDESK_ACCESS_TOKEN } from '../testConstants'

export const mockMakeHttpsRequest =
  makeHttpsRequest as unknown as MockedFunction<typeof makeHttpsRequest>

export const mockGetZendeskAccessToken =
  getZendeskAccessToken as MockedFunction<typeof getZendeskAccessToken>

export const mockClearZendeskAccessTokenCache =
  clearZendeskAccessTokenCache as MockedFunction<
    typeof clearZendeskAccessTokenCache
  >

const givenApiCallResult = (result: Record<string, unknown> | Error) => {
  mockMakeHttpsRequest.mockImplementation(async () => {
    if (result instanceof Error) throw result
    return result
  })
}

export const givenSuccessfulApiCall = (
  response: Record<string, unknown> = { theReturnData: '123' }
) => {
  givenApiCallResult(response)
}

export const givenUnsuccessfulApiCall = () => {
  givenApiCallResult(new Error('There was an error.'))
}

export const givenAccessTokenAvailable = () => {
  mockGetZendeskAccessToken.mockResolvedValue(TEST_ZENDESK_ACCESS_TOKEN)
}
