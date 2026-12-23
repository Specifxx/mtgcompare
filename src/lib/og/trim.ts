// A product's photo with the white around the product cut away, for a picture that shows several products together. TCGplayer leaves some
// photos tight and pads others to a square: drawn as they come, a box and the bundle beside it would stand there at two sizes.
import { decode, encode } from "jpeg-js";

/** A JPEG as a data URI, with its size in pixels. */
export interface Photo {
  src: string;
  width: number;
  height: number;
}

const WHITE = 240; // a JPEG's white is seldom exactly 255
const MARGIN = 4; // what stays around the product

export function trimmed(jpeg: Buffer): Photo {
  const { width, height, data } = decode(jpeg, { useTArray: true });
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      if (Math.min(data[i], data[i + 1], data[i + 2]) >= WHITE) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) throw new Error("a white photo shows no product");
  left = Math.max(0, left - MARGIN);
  top = Math.max(0, top - MARGIN);
  const w = Math.min(width, right + 1 + MARGIN) - left;
  const h = Math.min(height, bottom + 1 + MARGIN) - top;
  const kept = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const from = ((top + y) * width + left) * 4;
    kept.set(data.subarray(from, from + w * 4), y * w * 4);
  }
  return { src: `data:image/jpeg;base64,${encode({ width: w, height: h, data: kept }, 92).data.toString("base64")}`, width: w, height: h };
}

/** TCGplayer's photo at 400 pixels, trimmed; null when it does not come in time or cannot be read. */
export async function productPhoto(url: string, timeoutMs = 6000): Promise<Photo | null> {
  try {
    const res = await fetch(url.replace(/_in_\d+x\d+\.jpg$/, "_in_400x400.jpg"), { signal: AbortSignal.timeout(timeoutMs) });
    return res.ok ? trimmed(Buffer.from(await res.arrayBuffer())) : null;
  } catch {
    return null;
  }
}
