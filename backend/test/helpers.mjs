import http from "node:http";

export async function startAppServer(handleRequest) {
  const server = http.createServer((req, res) => {
    void handleRequest(req, res);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    port,
    url: (path) => `http://127.0.0.1:${port}${path}`,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

export async function hit(url, { ip, method = "GET" } = {}) {
  const headers = {};
  if (ip) headers["x-real-ip"] = ip;
  const res = await fetch(url, { method, headers });
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: res.status, headers: res.headers, body };
}
