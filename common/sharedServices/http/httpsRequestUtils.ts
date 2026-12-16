import https from 'node:https'

/**
 * Thrown when an HTTPS request completes with a non-2xx status code.
 * Carries the status code and parsed response body so callers can react to
 * specific failures (e.g. a Zendesk 401 with error=invalid_token).
 */
export class HttpsRequestError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly responseBody: unknown
  ) {
    super(message)
    this.name = 'HttpsRequestError'
  }
}

const parseResponseBody = (body: string): unknown => {
  if (body.length === 0) return {}
  try {
    return JSON.parse(body)
  } catch {
    return body
  }
}

export const makeHttpsRequest = async (
  options: https.RequestOptions,
  postData: Record<string, unknown> | undefined = undefined
) => {
  const host = options.hostname ?? options.host
  return new Promise((resolve, reject) => {
    const req = https.request(options, (response) => {
      if (!response?.statusCode)
        return reject(
          new Error(
            `Error making HTTPS request. Response or statusCode undefined. Host:'${host}', path:'${options.path}'.`
          )
        )
      const statusCode = response.statusCode
      const isSuccess = statusCode >= 200 && statusCode < 300

      response.setEncoding('utf-8')
      let chunks = ''

      response.on('data', (chunk) => {
        chunks += chunk
      })

      response.on('end', () => {
        if (!isSuccess) {
          return reject(
            new HttpsRequestError(
              `Error making HTTPS request, response statusCode: '${statusCode}', host:'${host}', path:'${options.path}'`,
              statusCode,
              parseResponseBody(chunks)
            )
          )
        }
        try {
          resolve(chunks.length > 0 ? JSON.parse(chunks) : {})
        } catch (error) {
          reject(
            new Error(
              `Error parsing JSON response: ${
                error instanceof Error ? error.message : JSON.stringify(error)
              }`
            )
          )
        }
      })

      response.on('error', (error) => {
        reject(
          new Error(
            `Request error: ${
              error instanceof Error ? error.message : JSON.stringify(error)
            }`
          )
        )
      })
    })

    if (postData) req.write(JSON.stringify(postData))
    req.end()
  })
}

export const base64Encode = (input: string): string => {
  return 'Basic ' + Buffer.from(input).toString('base64')
}
