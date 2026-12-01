import { encode } from "uqr";

// Medium error correction survives print wear; a 4-module quiet zone is the
// size scanners expect around a printed code.
export function qrModules(text: string) {
  return encode(text, { ecc: "M", border: 4 }).data;
}

/** One SVG path for all dark modules, so the code renders crisply at any size. */
export function qrPath(modules: boolean[][]) {
  let path = "";
  modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += `M${x} ${y}h1v1h-1z`;
    }),
  );
  return path;
}

export function qrSvg(text: string) {
  const modules = qrModules(text);
  const size = modules.length;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path fill="#000" d="${qrPath(modules)}"/></svg>`;
}

/** A printable PNG: the code, with an optional caption line underneath. */
export async function qrPng(text: string, caption?: string) {
  const modules = qrModules(text);
  const scale = 16;
  const side = modules.length * scale;
  const captionHeight = caption ? 96 : 0;
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side + captionHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000";
  modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) context.fillRect(x * scale, y * scale, scale, scale);
    }),
  );
  if (caption) {
    context.font = "600 40px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(
      caption,
      side / 2,
      side + captionHeight / 2 - 24,
      side - 64,
    );
  }
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("PNG failed"))),
      "image/png",
    ),
  );
}

/** File names stay ASCII so they survive every share target. */
export function qrFileName(name: string, extension: "png" | "svg") {
  const base = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/ə/gi, "e")
    .replace(/ı/g, "i")
    .replace(/[^\w-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 60);
  return `${base || "catalog"}-qr.${extension}`;
}

export function catalogOrigin() {
  const origin = import.meta.env.VITE_CATALOG_ORIGIN as string | undefined;
  return origin?.replace(/\/$/, "") || undefined;
}

export function catalogUrl(path: string) {
  const origin = catalogOrigin();
  return origin
    ? `${origin}${path.startsWith("/") ? path : `/${path}`}`
    : undefined;
}
