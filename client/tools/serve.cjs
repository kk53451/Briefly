// Local static-export preview with direct routes and media byte ranges.
/* global __dirname */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../dist");
const qaRoot = path.resolve(__dirname, "../../docs/qa");
const port = Number(process.env.PORT || 8780);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".md": "text/plain; charset=utf-8",
  ".ttf": "font/ttf",
  ".ico": "image/x-icon",
};
http
  .createServer((req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
    } catch {
      res.writeHead(400).end();
      return;
    }
    const isQa = pathname.startsWith("/qa/");
    const base = isQa ? qaRoot : root;
    const relative = isQa ? pathname.slice(4) : pathname === "/" ? "index.html" : pathname.slice(1);
    let file = path.resolve(base, relative);
    if (!file.startsWith(base + path.sep)) {
      res.writeHead(404).end();
      return;
    }
    if (!path.extname(file)) {
      // Expo preserves nested index routes as folders, e.g. /issues/index.html.
      file = fs.existsSync(file) && fs.statSync(file).isDirectory()
        ? path.join(file, "index.html")
        : file + ".html";
    }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res
        .writeHead(404, { "Content-Type": "text/html; charset=utf-8" })
        .end(fs.readFileSync(path.join(root, "+not-found.html")));
      return;
    }
    const size = fs.statSync(file).size;
    const headers = {
      "Content-Type": mime[path.extname(file)] || "application/octet-stream",
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-cache",
    };
    const range = req.headers.range;
    let start = 0,
      end = size - 1;
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!match) {
        res.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
        return;
      }
      start = Number(match[1]);
      end = match[2] ? Math.min(Number(match[2]), size - 1) : end;
      if (start >= size || end < start) {
        res.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
        return;
      }
      headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    }
    headers["Content-Length"] = end - start + 1;
    res.writeHead(range ? 206 : 200, headers);
    if (req.method === "HEAD") res.end();
    else fs.createReadStream(file, { start, end }).pipe(res);
  })
  .listen(port, "127.0.0.1", () =>
    console.log(`Briefly preview: http://127.0.0.1:${port}`),
  );
