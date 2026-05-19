# Model Context Protocol — librarycomponents

Servidor MCP que expone la documentación de componentes del repositorio interno. Soporta dos modos:

- **HTTP (Vercel)**: deploy serverless, cero instalación por usuario.
- **stdio (local)**: para desarrollo y debugging.

## Variables de entorno

Ver [`.env.example`](./.env.example). Necesarias siempre:

| Variable             | Descripción                                     |
| -------------------- | ----------------------------------------------- |
| `GITHUB_TOKEN`       | PAT con acceso de lectura al repo de docs.      |
| `GITHUB_REPO_OWNER`  | Owner del repo (ej: `edmachina`).               |
| `GITHUB_REPO_NAME`   | Nombre del repo (ej: `frontend_component_library`). |
| `GITHUB_BRANCH`      | Branch a leer (ej: `main`).                     |
| `MCP_SHARED_SECRET`  | (Opcional, solo Vercel) shared secret para auth de clientes. |

---

## Uso local (stdio)

1. Instalar dependencias:
   ```bash
   npm install
   ```

2. Copiar `.env.example` a `.env` y completar valores.

3. Probar con el inspector:
   ```bash
   npm run local
   ```

4. Configurar en Claude Code:
   ```jsonc
   "mcp": {
     "servers": {
       "librarycomponents": {
         "command": "npx",
         "args": ["-y", "tsx", "/ruta/absoluta/a/main.ts"],
         "env": {
           "GITHUB_TOKEN": "...",
           "GITHUB_REPO_OWNER": "...",
           "GITHUB_REPO_NAME": "...",
           "GITHUB_BRANCH": "main"
         }
       }
     }
   }
   ```

---

## Deploy a Vercel (HTTP)

### Primera vez

1. Instalar Vercel CLI:
   ```bash
   npm i -g vercel
   ```

2. Linkear el proyecto:
   ```bash
   vercel link
   ```

3. Configurar las env vars en el dashboard de Vercel (Project → Settings → Environment Variables):
   - `GITHUB_TOKEN`
   - `GITHUB_REPO_OWNER`
   - `GITHUB_REPO_NAME`
   - `GITHUB_BRANCH`
   - `MCP_SHARED_SECRET` (opcional pero **recomendado** — generar con `openssl rand -hex 32`)

4. Deploy:
   ```bash
   npm run vercel-deploy
   ```

### Probar localmente con Vercel

```bash
npm run vercel-dev
```

El endpoint queda en `http://localhost:3000/mcp`.

### Configuración en Claude Code (después del deploy)

```bash
claude mcp add --transport http librarycomponents \
  https://<tu-dominio>.vercel.app/mcp \
  --header "Authorization: Bearer <MCP_SHARED_SECRET>"
```

O en `.mcp.json` del repo del equipo:

```jsonc
{
  "mcpServers": {
    "librarycomponents": {
      "url": "https://<tu-dominio>.vercel.app/mcp",
      "headers": {
        "Authorization": "Bearer <MCP_SHARED_SECRET>"
      }
    }
  }
}
```

---

## Arquitectura

```
library/
├── api/
│   └── mcp.ts          ← Vercel Function (HTTP transport, stateless)
├── lib/
│   ├── github.ts       ← Lógica Octokit + render del árbol
│   └── server.ts       ← buildServer() — registra las tools del MCP
├── main.ts             ← Entrypoint stdio (dev local)
├── vercel.json         ← Rewrites: /mcp → /api/mcp
└── tsconfig.json
```

La lógica de tools vive en `lib/server.ts` y se comparte entre el transport stdio (`main.ts`) y el HTTP (`api/mcp.ts`).
