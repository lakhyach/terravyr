import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { requireEnv } from "@/lib/env";

const uploadProviderKeys = [
  "S3_BUCKET",
  "S3_REGION",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const;

export const allowedEvidenceContentTypes = new Set([
  "application/pdf",
  "application/json",
  "text/csv",
  "text/plain",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
]);

export type SignedUploadInput = {
  workspaceId: string;
  fileName: string;
  contentType: string;
  size: number;
};

function storageClient() {
  const env = requireEnv([...uploadProviderKeys], "S3/R2 evidence storage");
  return {
    bucket: env.S3_BUCKET,
    client: new S3Client({
      region: env.S3_REGION,
      endpoint: process.env.S3_ENDPOINT,
      forcePathStyle: Boolean(process.env.S3_ENDPOINT),
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    }),
  };
}

export async function createSignedUpload(input: SignedUploadInput) {
  if (!allowedEvidenceContentTypes.has(input.contentType)) {
    throw new Error(`Unsupported evidence content type: ${input.contentType}`);
  }

  const { bucket, client } = storageClient();
  const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 160);
  const key = `workspaces/${input.workspaceId}/evidence/${crypto.randomUUID()}-${safeName}`;
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: input.contentType,
    ContentLength: input.size,
    Metadata: {
      workspaceId: input.workspaceId,
      originalFileName: safeName,
    },
  });

  const url = await getSignedUrl(client, command, { expiresIn: 15 * 60 });

  return {
    key,
    method: "PUT",
    url,
    headers: {
      "content-type": input.contentType,
    },
  };
}
