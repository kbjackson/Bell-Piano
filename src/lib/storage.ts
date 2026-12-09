/**
 * Private object storage. Two drivers:
 *  - "s3": any S3-compatible store (Cloudflare R2 in production). Objects are
 *    private; reads go through short-lived presigned URLs (default 5 minutes).
 *  - "local": filesystem directory for development; files are streamed through
 *    an authenticated route handler.
 */
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { promises as fs } from "fs";
import path from "path";

const driver = process.env.STORAGE_DRIVER ?? "local";
const localDir = path.resolve(process.env.LOCAL_STORAGE_DIR ?? "./.data/uploads");
export const SIGNED_URL_TTL = Number(process.env.SIGNED_URL_TTL_SECONDS ?? 300);

let s3: S3Client | null = null;
function client() {
  if (!s3) {
    s3 = new S3Client({
      region: process.env.S3_REGION ?? "auto",
      endpoint: process.env.S3_ENDPOINT,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
      },
    });
  }
  return s3;
}
const bucket = () => process.env.S3_BUCKET ?? "bell-piano";

function safeLocalPath(key: string) {
  const p = path.resolve(localDir, key);
  if (!p.startsWith(localDir + path.sep)) throw new Error("Invalid storage key");
  return p;
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  if (driver === "s3") {
    await client().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType }));
    return;
  }
  const p = safeLocalPath(key);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, body);
}

export async function deleteObject(key: string) {
  if (driver === "s3") {
    await client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
    return;
  }
  await fs.rm(safeLocalPath(key), { force: true });
}

/** Returns either a presigned URL (s3) or the raw bytes (local). */
export async function readObject(key: string): Promise<{ url: string } | { data: Buffer }> {
  if (driver === "s3") {
    const url = await getSignedUrl(client(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn: SIGNED_URL_TTL });
    return { url };
  }
  return { data: await fs.readFile(safeLocalPath(key)) };
}
