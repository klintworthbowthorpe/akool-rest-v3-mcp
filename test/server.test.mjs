import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { AkoolClient } from "../src/akool_client.mjs";
import { AkoolMcpServer, TOOL_DEFINITIONS } from "../src/mcp_server.mjs";

function startMockAkoolApi() {
  const recorded = [];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      let body = null;
      try { body = raw ? JSON.parse(raw) : null; } catch { body = raw; }
      recorded.push({ method: req.method, url: req.url, apiKey: req.headers["x-api-key"], auth: req.headers.authorization, body });

      if (req.headers["x-api-key"] !== "ak_test_key" && req.headers.authorization !== "Bearer ak_tok") {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ code: 1001, msg: "Unauthorized" }));
        return;
      }
      if (req.url === "/api/open/v3/language/list") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ code: 1000, data: { lang_list: [{ lang_code: "de", lang_name: "German" }] } }));
        return;
      }
      if (req.method === "POST" && req.url === "/api/open/v3/content/video/createbytranslate") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ code: 1000, data: { _id: "vid_tr_101", video_status: 1 } }));
        return;
      }
      if (req.method === "POST" && req.url === "/api/open/v3/content/video/createbytalkingphoto") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ code: 1000, data: { _id: "vid_tp_202", video_status: 1 } }));
        return;
      }
      if (req.url.startsWith("/api/open/v3/content/video/infobymodelid")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ code: 1000, data: { video_status: 3, video: "https://cdn.akool.com/out.mp4" } }));
        return;
      }
      if (req.url.startsWith("/api/open/v3/avatar/detail")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ code: 1000, data: { avatar_id: "av_9", name: "Studio Host" } }));
        return;
      }
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
    });
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ baseUrl: `http://127.0.0.1:${port}`, recorded, close: () => new Promise((r) => server.close(r)) });
    });
  });
}

test("AkoolClient requires apiKey or bearerToken", () => {
  assert.throws(() => new AkoolClient({}), /AKOOL_API_KEY/);
  assert.ok(new AkoolClient({ apiKey: "k" }));
  assert.ok(new AkoolClient({ bearerToken: "t" }));
});

test("MCP initialize and tools/list expose 5 Akool REST v3 tools", async () => {
  const mcp = new AkoolMcpServer(new AkoolClient({ apiKey: "k" }));
  const init = await mcp.handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize" });
  assert.equal(init.result.serverInfo.name, "akool-rest-v3-mcp-poc");
  const list = await mcp.handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.equal(list.result.tools.length, TOOL_DEFINITIONS.length);
  assert.equal(list.result.tools.length, 5);
});

test("End-to-end MCP calls for Akool translation, talking photo, status polling, and avatar detail", async () => {
  const mock = await startMockAkoolApi();
  try {
    const mcp = new AkoolMcpServer(new AkoolClient({ apiKey: "ak_test_key", baseUrl: mock.baseUrl }));

    const r1 = await mcp.handleMessage({ jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "akool_list_languages", arguments: {} } });
    assert.equal(JSON.parse(r1.result.content[0].text).data.lang_list[0].lang_code, "de");

    const r2 = await mcp.handleMessage({
      jsonrpc: "2.0", id: 11, method: "tools/call",
      params: { name: "akool_create_video_translation", arguments: { video_url: "https://ex.com/in.mp4", language: "de", lip_sync: true } },
    });
    const vidId = JSON.parse(r2.result.content[0].text).data._id;
    assert.equal(vidId, "vid_tr_101");

    const r3 = await mcp.handleMessage({
      jsonrpc: "2.0", id: 12, method: "tools/call",
      params: { name: "akool_create_talking_photo", arguments: { talking_photo_url: "https://ex.com/p.jpg", audio_url: "https://ex.com/a.mp3" } },
    });
    assert.equal(JSON.parse(r3.result.content[0].text).data._id, "vid_tp_202");

    const r4 = await mcp.handleMessage({
      jsonrpc: "2.0", id: 13, method: "tools/call",
      params: { name: "akool_get_video_status", arguments: { video_model_id: vidId } },
    });
    assert.equal(JSON.parse(r4.result.content[0].text).data.video, "https://cdn.akool.com/out.mp4");

    const r5 = await mcp.handleMessage({
      jsonrpc: "2.0", id: 14, method: "tools/call",
      params: { name: "akool_get_avatar_detail", arguments: { avatar_id: "av_9" } },
    });
    assert.equal(JSON.parse(r5.result.content[0].text).data.name, "Studio Host");
  } finally {
    await mock.close();
  }
});

test("Propagates HTTP 401 cleanly as MCP isError", async () => {
  const mock = await startMockAkoolApi();
  try {
    const mcp = new AkoolMcpServer(new AkoolClient({ apiKey: "bad", baseUrl: mock.baseUrl }));
    const r = await mcp.handleMessage({ jsonrpc: "2.0", id: 20, method: "tools/call", params: { name: "akool_list_languages", arguments: {} } });
    assert.equal(r.result.isError, true);
    assert.equal(JSON.parse(r.result.content[0].text).status, 401);
  } finally {
    await mock.close();
  }
});
