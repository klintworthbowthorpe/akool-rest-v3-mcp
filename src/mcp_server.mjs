/**
 * Zero-dependency MCP JSON-RPC 2.0 Server wrapping Akool REST OpenAPI v3.
 */

export const SERVER_INFO = { name: "akool-rest-v3-mcp-poc", version: "0.1.0" };
export const PROTOCOL_VERSION = "2024-11-05";

export const TOOL_DEFINITIONS = [
  {
    name: "akool_list_languages",
    description: "List supported target languages for Akool Video Translation.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "akool_create_video_translation",
    description: "Submit an async AI video translation & lip-sync job via /api/open/v3/content/video/createbytranslate.",
    inputSchema: {
      type: "object",
      required: ["video_url", "language"],
      properties: {
        video_url: { type: "string" },
        language: { type: "string" },
        lip_sync: { type: "boolean", default: true },
        speaker_num: { type: "integer", minimum: 0 },
        webhook_url: { type: "string" },
      },
    },
  },
  {
    name: "akool_create_talking_photo",
    description: "Animate a portrait photo with audio via /api/open/v3/content/video/createbytalkingphoto.",
    inputSchema: {
      type: "object",
      required: ["talking_photo_url", "audio_url"],
      properties: {
        talking_photo_url: { type: "string" },
        audio_url: { type: "string" },
        webhook_url: { type: "string" },
      },
    },
  },
  {
    name: "akool_get_video_status",
    description: "Poll async Akool video generation status and retrieve output URL (valid 7 days).",
    inputSchema: {
      type: "object",
      required: ["video_model_id"],
      properties: { video_model_id: { type: "string" } },
    },
  },
  {
    name: "akool_get_avatar_detail",
    description: "Retrieve Akool avatar metadata via /api/open/v3/avatar/detail.",
    inputSchema: {
      type: "object",
      required: ["avatar_id"],
      properties: { avatar_id: { type: "string" } },
    },
  },
];

export class AkoolMcpServer {
  constructor(client) {
    this.client = client;
  }

  async handleMessage(msg) {
    if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
      return { jsonrpc: "2.0", id: msg?.id ?? null, error: { code: -32600, message: "Invalid JSON-RPC 2.0" } };
    }
    if (msg.id === undefined && msg.method?.startsWith("notifications/")) return null;
    const { id, method, params = {} } = msg;
    try {
      if (method === "initialize") {
        return {
          jsonrpc: "2.0",
          id,
          result: { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO },
        };
      }
      if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
      if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: TOOL_DEFINITIONS } };
      if (method === "tools/call") {
        const data = await this.dispatchTool(params?.name, params?.arguments || {});
        return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] } };
      }
      return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
    } catch (err) {
      if (method === "tools/call") {
        return {
          jsonrpc: "2.0",
          id,
          result: {
            isError: true,
            content: [{ type: "text", text: JSON.stringify({ error: err.message, status: err.status ?? null, details: err.body ?? null }, null, 2) }],
          },
        };
      }
      return { jsonrpc: "2.0", id, error: { code: -32603, message: err.message } };
    }
  }

  async dispatchTool(name, args) {
    switch (name) {
      case "akool_list_languages":
        return this.client.listLanguages();
      case "akool_create_video_translation":
        return this.client.createVideoTranslation({
          videoUrl: args.video_url,
          language: args.language,
          lipSync: args.lip_sync,
          speakerNum: args.speaker_num,
          webhookUrl: args.webhook_url,
        });
      case "akool_create_talking_photo":
        return this.client.createTalkingPhoto({
          talkingPhotoUrl: args.talking_photo_url,
          audioUrl: args.audio_url,
          webhookUrl: args.webhook_url,
        });
      case "akool_get_video_status":
        return this.client.getVideoStatus({ videoModelId: args.video_model_id });
      case "akool_get_avatar_detail":
        return this.client.getAvatarDetail({ avatarId: args.avatar_id });
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }
}
