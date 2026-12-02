/* eslint-disable @typescript-eslint/no-require-imports */
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const types = {
  ".html": "text/html; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".json": "application/json", ".woff2": "font/woff2", ".ico": "image/x-icon",
};

async function startSite(directory, port) {
  const root = await fs.realpath(directory);
  await fs.access(path.join(root, "index.html"));
  const server = http.createServer(async (request, response) => {
    function finish(status, body, type = "text/plain; charset=utf-8") {
      response.writeHead(status, { "content-type": type, "x-content-type-options": "nosniff" });
      response.end(request.method === "HEAD" ? undefined : body);
    }
    const host = request.headers.host;
    const localPort = request.socket.localPort;
    if (host !== `127.0.0.1:${localPort}` && host !== `localhost:${localPort}`) return finish(403, "Forbidden");
    if (request.headers.origin && request.headers.origin !== `http://${host}`) return finish(403, "Forbidden");
    if (!["GET", "HEAD"].includes(request.method)) return finish(405, "Method not allowed");
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, `http://${host}`).pathname); }
    catch { return finish(400, "Invalid path"); }
    if (pathname.includes("\0") || pathname.split("/").some((part) => part.startsWith(".") || part.includes("\\"))) return finish(404, "Not found");
    try {
      const relative = path.extname(pathname) ? pathname : path.join(pathname, "index.html");
      const file = await fs.realpath(path.join(root, relative));
      if (!file.startsWith(root + path.sep)) return finish(404, "Not found");
      return finish(200, await fs.readFile(file), types[path.extname(file)] || "application/octet-stream");
    } catch (error) {
      if (["ENOENT", "EISDIR", "ENOTDIR"].includes(error.code)) return finish(404, "Not found");
      return finish(500, "Unable to read this file");
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return server;
}

module.exports = { startSite };

if (require.main === module) {
  startSite(path.resolve(__dirname, "../out"), Number(process.env.PORT || 3000))
    .then((server) => console.log(`Fretwise is running at http://127.0.0.1:${server.address().port}`))
    .catch((error) => { console.error(error.message); process.exitCode = 1; });
}
