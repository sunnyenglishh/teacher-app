import { promises as fs } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_MODELS = new Set([
  "scientist.glb",
  "aryabhata.glb",
  "danda_sir.glb",
  "meethi_madam.glb",
  "gappu_robot.glb",
  "guddi_elephant.glb",
  "sheru_lion.glb",
  "lab.glb",
]);

interface CachedModel {
  raw: Buffer;
  etag: string;
}

const modelCache = new Map<string, CachedModel>();

async function getModel(fileName: string): Promise<CachedModel> {
  const existing = modelCache.get(fileName);
  if (existing) return existing;

  const filePath = path.join(process.cwd(), "public", "models", fileName);
  const [raw, stat] = await Promise.all([fs.readFile(filePath), fs.stat(filePath)]);
  const etag = `W/"${raw.length.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;

  const entry: CachedModel = { raw, etag };
  modelCache.set(fileName, entry);
  return entry;
}

/**
 * Serves allowlisted read-only GLB files from memory with immutable Cache-Control headers.
 * Leaves HTTP Content-Encoding (gzip/br) to Next.js's built-in compression middleware
 * so responses are never double-encoded.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ name: string }> }
): Promise<NextResponse> {
  const { name } = await context.params;
  if (!ALLOWED_MODELS.has(name)) {
    return NextResponse.json({ error: "Model not found" }, { status: 404 });
  }

  let entry: CachedModel;
  try {
    entry = await getModel(name);
  } catch {
    return NextResponse.json({ error: "Model unavailable" }, { status: 404 });
  }

  const ifNoneMatch = req.headers.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch === entry.etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: entry.etag,
        "Cache-Control": "public, max-age=31536000, immutable",
        Vary: "Accept-Encoding",
      },
    });
  }

  return new NextResponse(new Uint8Array(entry.raw), {
    status: 200,
    headers: {
      "Content-Type": "model/gltf-binary",
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: entry.etag,
      Vary: "Accept-Encoding",
      "X-Raw-Bytes": String(entry.raw.length),
    },
  });
}
