# Akool REST v3 MCP Server (Zero-Dependency PoC)

A clean-room, zero-dependency Node.js (`>= 20`) Model Context Protocol (MCP) server wrapping the official **Akool REST OpenAPI v3** (`https://openapi.akool.com`).

## Included Tools (5)
- `akool_list_languages` — List supported target languages (`GET /api/open/v3/language/list`)
- `akool_create_video_translation` — Submit async video translation & lip-sync job (`POST /api/open/v3/content/video/createbytranslate`)
- `akool_create_talking_photo` — Animate portrait photo with audio (`POST /api/open/v3/content/video/createbytalkingphoto`)
- `akool_get_video_status` — Poll async job & retrieve generated asset URL (`GET /api/open/v3/content/video/infobymodelid`)
- `akool_get_avatar_detail` — Fetch avatar metadata (`GET /api/open/v3/avatar/detail`)

## Verification
```bash
npm test
```
