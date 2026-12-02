/**
 * Zero-dependency Akool REST OpenAPI v3 Client (https://openapi.akool.com).
 * Supports both x-api-key header and OAuth Bearer token minting via /api/open/v3/getToken.
 */

export const AKOOL_BASE_URL = "https://openapi.akool.com";

export class AkoolApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.name = "AkoolApiError";
    this.status = status;
    this.body = body;
  }
}

export class AkoolClient {
  constructor({ apiKey, bearerToken, baseUrl = AKOOL_BASE_URL, fetchImpl = globalThis.fetch } = {}) {
    if (!apiKey && !bearerToken) {
      throw new Error("Either AKOOL_API_KEY or AKOOL_BEARER_TOKEN is required");
    }
    this.apiKey = apiKey?.trim() || "";
    this.bearerToken = bearerToken?.trim() || "";
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.fetchImpl = fetchImpl;
  }

  async request(method, path, { query, body } = {}) {
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
      }
    }
    const headers = { Accept: "application/json" };
    if (this.apiKey) headers["x-api-key"] = this.apiKey;
    else headers.Authorization = `Bearer ${this.bearerToken}`;

    const init = { method, headers };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }

    const res = await this.fetchImpl(url.toString(), init);
    const text = await res.text();
    let parsed;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }
    if (!res.ok) {
      throw new AkoolApiError(`Akool API ${method} ${path} failed with HTTP ${res.status}`, res.status, parsed);
    }
    return parsed;
  }

  listLanguages() {
    return this.request("GET", "/api/open/v3/language/list");
  }

  createVideoTranslation({ videoUrl, language, lipSync = true, speakerNum, webhookUrl } = {}) {
    if (!videoUrl || !language) throw new Error("videoUrl and language are required");
    const payload = { url: videoUrl, language, lipsync: Boolean(lipSync) };
    if (speakerNum !== undefined) payload.speaker_num = speakerNum;
    if (webhookUrl) payload.webhookUrl = webhookUrl;
    return this.request("POST", "/api/open/v3/content/video/createbytranslate", { body: payload });
  }

  createTalkingPhoto({ talkingPhotoUrl, audioUrl, webhookUrl } = {}) {
    if (!talkingPhotoUrl || !audioUrl) throw new Error("talkingPhotoUrl and audioUrl are required");
    const payload = { talking_photo_url: talkingPhotoUrl, audio_url: audioUrl };
    if (webhookUrl) payload.webhookUrl = webhookUrl;
    return this.request("POST", "/api/open/v3/content/video/createbytalkingphoto", { body: payload });
  }

  getVideoStatus({ videoModelId } = {}) {
    if (!videoModelId) throw new Error("videoModelId is required");
    return this.request("GET", "/api/open/v3/content/video/infobymodelid", {
      query: { video_model_id: videoModelId },
    });
  }

  getAvatarDetail({ avatarId } = {}) {
    if (!avatarId) throw new Error("avatarId is required");
    return this.request("GET", "/api/open/v3/avatar/detail", { query: { avatar_id: avatarId } });
  }
}
