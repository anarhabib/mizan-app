// Local preview of the built catalog: static assets from dist/, everything
// else through the same _worker.js that Cloudflare Pages runs.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const { default: worker } = await import(
  new URL("../dist/_worker.js", import.meta.url)
);
const port = Number(process.env.PORT ?? "4000");
const env = {
  API_ORIGIN: process.env.API_ORIGIN ?? "http://127.0.0.1:3001",
  CATALOG_PROXY_SECRET: process.env.CATALOG_PROXY_SECRET,
};
const types = {
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
    if (url.pathname.startsWith("/assets/")) {
      const file = normalize(join(dist, url.pathname));
      if (!file.startsWith(dist)) throw new Error("Outside dist");
      const body = await readFile(file).catch(() => null);
      if (!body) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {
        "Content-Type": types[extname(file)] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      });
      res.end(body);
      return;
    }
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers))
      if (typeof value === "string") headers.set(key, value);
    headers.set("cf-connecting-ip", req.socket.remoteAddress ?? "local");
    const response = await worker.fetch(
      new Request(url, { method: req.method, headers }),
      env,
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log(`Catalog preview on http://127.0.0.1:${port}`),
);
