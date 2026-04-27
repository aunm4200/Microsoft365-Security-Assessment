import { BlobServiceClient } from "@azure/storage-blob";

/**
 * Optional: upload a JSON snapshot to Blob Storage for offline sharing.
 * Returns a time-limited SAS URL in a full implementation; here returns null unless configured.
 */
export async function exportReportToBlob(runId, jsonPayload) {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING;
  const containerName = process.env.AZURE_STORAGE_REPORTS_CONTAINER || "assessment-reports";
  if (!conn) return null;

  const service = BlobServiceClient.fromConnectionString(conn);
  const container = service.getContainerClient(containerName);
  await container.createIfNotExists();

  const blobName = `${runId}.json`;
  const block = container.getBlockBlobClient(blobName);
  const body = JSON.stringify(jsonPayload, null, 2);
  await block.uploadData(Buffer.from(body, "utf8"), {
    blobHTTPHeaders: { blobContentType: "application/json" },
  });

  return block.url;
}
