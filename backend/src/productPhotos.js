import { createHash, randomUUID } from "node:crypto";
import { link, mkdir, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { problem } from "./inventory.js";

export const productPhotoDirectory = fileURLToPath(new URL("../uploads/product-photos/", import.meta.url));
export const maxProductPhotoBytes = 5 * 1024 * 1024;

function jpegDimensions(body) {
  let offset = 2;
  while (offset + 4 < body.length && body[offset] === 255) {
    while (body[offset] === 255) offset++;
    if (offset + 3 >= body.length) break;
    const marker = body[offset++];
    if (marker === 218 || marker === 217) break;
    const length = body.readUInt16BE(offset);
    if (length < 2 || offset + length > body.length) break;
    if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker) && length >= 8) {
      return [body.readUInt16BE(offset + 5), body.readUInt16BE(offset + 3)];
    }
    offset += length;
  }
  return [0, 0];
}

export function productPhotoExtension(body, contentType) {
  if (!Buffer.isBuffer(body) || !body.length || body.length > maxProductPhotoBytes) {
    throw problem(400, "Choose a JPG, PNG, or WebP photo up to 5 MB.");
  }
  const png = body.length >= 45 && body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    && body.toString("ascii", 12, 16) === "IHDR" && body.readUInt32BE(16) > 0 && body.readUInt32BE(20) > 0
    && body.subarray(-12).equals(Buffer.from([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]));
  const jpeg = body.length >= 16 && body[0] === 255 && body[1] === 216 && body[2] === 255
    && body[body.length - 2] === 255 && body[body.length - 1] === 217;
  const webp = body.length >= 20 && body.toString("ascii", 0, 4) === "RIFF"
    && body.toString("ascii", 8, 12) === "WEBP" && body.readUInt32LE(4) === body.length - 8
    && ["VP8 ", "VP8L", "VP8X"].includes(body.toString("ascii", 12, 16));
  const extension = { "image/png": png && "png", "image/jpeg": jpeg && "jpg", "image/webp": webp && "webp" }[contentType];
  if (!extension) throw problem(400, "This file is not a supported photo. Choose a JPG, PNG, or WebP image.");
  let dimensions = [0, 0];
  if (extension === "png") dimensions = [body.readUInt32BE(16), body.readUInt32BE(20)];
  if (extension === "jpg") dimensions = jpegDimensions(body);
  if (extension === "webp") {
    const kind = body.toString("ascii", 12, 16);
    if (kind === "VP8X" && body.length >= 30) dimensions = [body.readUIntLE(24, 3) + 1, body.readUIntLE(27, 3) + 1];
    if (kind === "VP8L" && body.length >= 25 && body[20] === 47) {
      const bits = body.readUInt32LE(21);
      dimensions = [(bits & 16383) + 1, ((bits >>> 14) & 16383) + 1];
    }
    if (kind === "VP8 " && body.length >= 30 && body.subarray(23, 26).equals(Buffer.from([157, 1, 42]))) {
      dimensions = [body.readUInt16LE(26) & 16383, body.readUInt16LE(28) & 16383];
    }
  }
  const [width, height] = dimensions;
  if (!width || !height) throw problem(400, "This photo could not be read. Choose another image.");
  if (width > 10000 || height > 10000 || width * height > 40000000) {
    throw problem(400, "This photo is too large to display. Resize it to 40 megapixels or less, with each side at most 10,000 pixels.");
  }
  return extension;
}

export async function storeProductPhoto(body, contentType, directory = productPhotoDirectory) {
  const extension = productPhotoExtension(body, contentType);
  const filename = `${createHash("sha256").update(body).digest("hex")}.${extension}`;
  await mkdir(directory, { recursive: true });
  // Publish only complete files. Concurrent identical uploads reuse the finished asset.
  const temporary = `${directory}/.${filename}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, body, { flag: "wx" });
    try {
      await link(temporary, `${directory}/${filename}`);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  } finally {
    await unlink(temporary).catch((error) => { if (error.code !== "ENOENT") throw error; });
  }
  return `/product-photos/uploads/${filename}`;
}

export async function uploadProductPhoto(req, res) {
  const photoPath = await storeProductPhoto(req.body, req.get("content-type")?.split(";")[0].trim().toLowerCase());
  res.status(201).json({ photoPath });
}
