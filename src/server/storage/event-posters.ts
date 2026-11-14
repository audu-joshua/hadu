import "server-only";
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { parseEnv } from "@neon/env";
import { randomUUID } from "node:crypto";
import neonConfig from "../../../neon";

const bucketName = "event-posters";
const storageEnvKeys = [
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_ENDPOINT_URL_S3",
  "AWS_REGION",
] as const;

let client: S3Client | undefined;

export async function uploadEventPoster(
  userId: string,
  draftId: string,
  contentType: string,
  body: Uint8Array,
) {
  const key = `${encodeURIComponent(userId)}/${draftId}/${randomUUID()}`;
  const storageClient = getStorageClient();

  await storageClient.send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return { key, url: getEventPosterUrl(key) };
}

export async function deleteEventPoster(key: string) {
  await getStorageClient().send(
    new DeleteObjectCommand({ Bucket: bucketName, Key: key }),
  );
}

export function getEventPosterUrl(key: string) {
  const { storage } = parseEnv(neonConfig, ["AWS_ENDPOINT_URL_S3"]);
  const encodedKey = key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${storage.endpoint.replace(/\/$/, "")}/${bucketName}/${encodedKey}`;
}

function getStorageClient() {
  if (!client) {
    const { storage } = parseEnv(neonConfig, storageEnvKeys);
    client = new S3Client({
      region: storage.region,
      endpoint: storage.endpoint,
      credentials: {
        accessKeyId: storage.accessKeyId,
        secretAccessKey: storage.secretAccessKey,
      },
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
    });
  }

  return client;
}
