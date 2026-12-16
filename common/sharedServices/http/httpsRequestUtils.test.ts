import https from 'node:https'
import { EventEmitter } from 'events'
import { type MockedFunction, vi } from 'vitest'
import {
  base64Encode,
  HttpsRequestError,
  makeHttpsRequest
} from '../../../common/sharedServices/http/httpsRequestUtils'

vi.mock('node:https')

describe('#base64Encode', () => {
  it('returns the correctly encoded value along with the "Basic " prefix', () => {
    // Unit Test
    const value = 'test.user@example.email.com/token:aBcDe12345F6g7H8i9'
    const encodedValue =
      'Basic ' +
      'dGVzdC51c2VyQGV4YW1wbGUuZW1haWwuY29tL3Rva2VuOmFCY0RlMTIzNDVGNmc3SDhpOQ=='
    expect(base64Encode(value)).toEqual(encodedValue)
  })
})

describe('#makeHttpsRequest', () => {
  let mockRequest: {
    write: ReturnType<typeof vi.fn>
    end: ReturnType<typeof vi.fn>
  }
  let mockResponse: EventEmitter & {
    statusCode?: number
    setEncoding: ReturnType<typeof vi.fn>
  }

  beforeEach(() => {
    mockRequest = {
      write: vi.fn(),
      end: vi.fn()
    }

    mockResponse = Object.assign(new EventEmitter(), {
      statusCode: 200,
      setEncoding: vi.fn()
    })
    ;(https.request as MockedFunction<typeof https.request>).mockImplementation(
      (options, callback) => {
        if (callback && typeof callback === 'function') {
          process.nextTick(() =>
            (callback as (res: typeof mockResponse) => void)(mockResponse)
          )
        }
        return mockRequest as unknown as ReturnType<typeof https.request>
      }
    )
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should make a successful request and return parsed JSON', async () => {
    // Unit Test
    const options = { host: 'example.com', path: '/test' }
    const responseData = { success: true }

    const requestPromise = makeHttpsRequest(options)

    process.nextTick(() => {
      mockResponse.emit('data', JSON.stringify(responseData))
      mockResponse.emit('end')
    })

    const result = await requestPromise
    expect(result).toEqual(responseData)
    expect(mockResponse.setEncoding).toHaveBeenCalledWith('utf-8')
  })

  it('should handle empty response body', async () => {
    // Unit Test
    const options = { host: 'example.com', path: '/test' }

    const requestPromise = makeHttpsRequest(options)

    process.nextTick(() => {
      mockResponse.emit('data', '')
      mockResponse.emit('end')
    })

    const result = await requestPromise
    expect(result).toEqual({})
  })

  it('should send POST data when provided', async () => {
    // Unit Test
    const options = { host: 'example.com', path: '/test', method: 'POST' }
    const postData = { key: 'value' }

    const requestPromise = makeHttpsRequest(options, postData)

    process.nextTick(() => {
      mockResponse.emit('data', '{"success": true}')
      mockResponse.emit('end')
    })

    await requestPromise
    expect(mockRequest.write).toHaveBeenCalledWith(JSON.stringify(postData))
    expect(mockRequest.end).toHaveBeenCalled()
  })

  it('should reject when response statusCode is undefined', async () => {
    // Unit Test
    const options = { host: 'example.com', path: '/test' }
    delete mockResponse.statusCode

    await expect(makeHttpsRequest(options)).rejects.toThrow(
      "Error making HTTPS request. Response or statusCode undefined. Host:'example.com', path:'/test'."
    )
  })

  const endResponseWith = (body: string) => {
    process.nextTick(() => {
      mockResponse.emit('data', body)
      mockResponse.emit('end')
    })
  }

  it('should reject when response statusCode is < 200', async () => {
    // Unit Test
    const options = { host: 'example.com', path: '/test' }
    mockResponse.statusCode = 199

    const requestPromise = makeHttpsRequest(options)
    endResponseWith('')

    await expect(requestPromise).rejects.toThrow(
      "Error making HTTPS request, response statusCode: '199', host:'example.com', path:'/test'"
    )
  })

  it('should reject when response statusCode is >= 300', async () => {
    // Unit Test
    const options = { host: 'example.com', path: '/test' }
    mockResponse.statusCode = 404

    const requestPromise = makeHttpsRequest(options)
    endResponseWith('')

    await expect(requestPromise).rejects.toThrow(
      "Error making HTTPS request, response statusCode: '404', host:'example.com', path:'/test'"
    )
  })

  it('should reject with an HttpsRequestError carrying the status code and parsed body', async () => {
    // Unit Test
    const options = { hostname: 'example.com', path: '/test' }
    const errorBody = { error: 'invalid_token' }
    mockResponse.statusCode = 401

    const requestPromise = makeHttpsRequest(options)
    endResponseWith(JSON.stringify(errorBody))

    const error = await requestPromise.catch((e: unknown) => e)
    expect(error).toBeInstanceOf(HttpsRequestError)
    expect((error as HttpsRequestError).statusCode).toBe(401)
    expect((error as HttpsRequestError).responseBody).toEqual(errorBody)
  })

  it('should include the hostname in the error message when hostname is used', async () => {
    // Unit Test
    const options = { hostname: 'example.com', path: '/test' }
    mockResponse.statusCode = 500

    const requestPromise = makeHttpsRequest(options)
    endResponseWith('not json')

    const error = await requestPromise.catch((e: unknown) => e)
    expect((error as Error).message).toBe(
      "Error making HTTPS request, response statusCode: '500', host:'example.com', path:'/test'"
    )
    expect((error as HttpsRequestError).responseBody).toBe('not json')
  })

  it('should reject when JSON parsing fails', async () => {
    // Unit Test
    const options = { host: 'example.com', path: '/test' }

    const requestPromise = makeHttpsRequest(options)

    process.nextTick(() => {
      mockResponse.emit('data', 'invalid json')
      mockResponse.emit('end')
    })

    await expect(requestPromise).rejects.toThrow('Error parsing JSON response:')
  })

  it('should reject when response emits error', async () => {
    // Unit Test
    const options = { host: 'example.com', path: '/test' }
    const errorMessage = 'Connection failed'

    const requestPromise = makeHttpsRequest(options)

    process.nextTick(() => {
      mockResponse.emit('error', new Error(errorMessage))
    })

    await expect(requestPromise).rejects.toThrow(
      `Request error: ${errorMessage}`
    )
  })

  it('should handle non-Error objects in response error', async () => {
    // Unit Test
    const options = { host: 'example.com', path: '/test' }
    const errorObj = { code: 'ECONNRESET' }

    const requestPromise = makeHttpsRequest(options)

    process.nextTick(() => {
      mockResponse.emit('error', errorObj)
    })

    await expect(requestPromise).rejects.toThrow(
      `Request error: ${JSON.stringify(errorObj)}`
    )
  })
})
