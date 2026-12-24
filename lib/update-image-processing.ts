// Server only: re-encodes uploaded photos with sharp. Kept apart from lib/update-images.ts so the browser bundle never includes it.
export async function processImage(input: Buffer): Promise<{ full: Buffer; share: Buffer; width: number; height: number }> {
  const sharp = (await import('sharp')).default;
  const base = sharp(input, { failOn: 'error', limitInputPixels: 60_000_000 }).rotate(); // rotate() applies the phone's orientation, and metadata is dropped on output
  const full = await base.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer({ resolveWithObject: true });
  const share = await base.clone().resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
  return { full: full.data, share, width: full.info.width, height: full.info.height };
}
