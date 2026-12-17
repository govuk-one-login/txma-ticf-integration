import { findTransferBatchJobIds } from '../sharedServices/aws/s3Control/findTransferBatchJobIds'
import { convertDateRangeToIndividualDateArray } from '../utils/dateUtils'
import { generateInitiateCopyAndDecryptPayload } from './generateInitiateCopyAndDecryptPayload'
import { sendManualAuditDataRequestPayloadToInitiateQueue } from './sendManualAuditDataRequestPayloadToInitiateQueue'

export interface initiateCopyAndDecryptActionTypes {
  zendeskId: string
  dates?: string[]
  daterange?: string[]
}

export const initiateCopyAndDecryptAction = async (
  options: initiateCopyAndDecryptActionTypes
) => {
  const parsedDates: string[] = []
  parsedDates.push(
    ...convertDateRangeToIndividualDateArray(options.daterange ?? [])
  )
  parsedDates.push(...(options.dates ?? []))
  const parsedDatesDeduplicated = Array.from(new Set(parsedDates))
  const payload = generateInitiateCopyAndDecryptPayload(
    parsedDatesDeduplicated,
    options.zendeskId
  )
  // allow for a small amount of clock skew between this machine and AWS
  const requestedAt = new Date(Date.now() - 10_000)
  await sendManualAuditDataRequestPayloadToInitiateQueue(payload)
  console.log(
    `Request sent for ${payload.zendeskId}. Waiting for S3 batch job to be created...`
  )

  const jobIds = await findTransferBatchJobIds(payload.zendeskId, requestedAt)
  if (jobIds.length > 0) {
    console.log(`S3 batch operation job id(s): ${jobIds.join(', ')}`)
  } else {
    console.log(
      'No S3 batch job found yet. If the data is in Glacier, the job is only created once the restore completes. Otherwise check the processDataRequest lambda logs.'
    )
  }
}
