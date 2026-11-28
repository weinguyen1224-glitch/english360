# syntax=docker/dockerfile:1.7
# Build context = repo root (bun workspace + lockfile ở root):
#   docker build -f apps/backend/Dockerfile .
ARG BUN_VERSION=1.3.14

FROM oven/bun:${BUN_VERSION}-slim AS base
WORKDIR /app

# ---- manifests: chỉ package.json + lockfile => layer cache bền khi đổi source
FROM base AS manifests
COPY package.json bun.lock ./
COPY apps/backend/package.json apps/backend/
COPY apps/mobile/package.json apps/mobile/

# ---- dev deps + build
# Cần Node THẬT: `nest build` chạy dưới node-fallback của bun KHÔNG rewrite alias @common/* trong dist.
FROM node:22-bookworm-slim AS build
COPY --from=base /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/backend/package.json apps/backend/
COPY apps/mobile/package.json apps/mobile/
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts --filter backend
COPY tsconfig.base.json ./
COPY apps/backend/ apps/backend/
RUN cd apps/backend && bun run build \
    && ! grep -rlE 'require\("@(common|modules|config)/' dist

# ---- prod deps only
FROM manifests AS prod-deps
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts --production --filter backend

# ---- runtime
FROM base AS runtime
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app/apps/backend

# vá CVE debian (base image có thể cũ hơn security repo).
# APT_REFRESH đổi giá trị => layer này chạy lại, không lấy bản cũ từ cache build (CI truyền run_id).
ARG APT_REFRESH=local
RUN echo "apt refresh: ${APT_REFRESH}" && apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*

COPY --from=prod-deps --chown=bun:bun /app/node_modules /app/node_modules
COPY --from=prod-deps --chown=bun:bun /app/apps/backend/node_modules ./node_modules
COPY --from=prod-deps --chown=bun:bun /app/apps/backend/package.json ./package.json
COPY --from=build --chown=bun:bun /app/apps/backend/dist ./dist
COPY --chown=bun:bun docs/index.html /app/docs/index.html

USER bun
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD ["bun", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

# exec-form: bun nhận SIGTERM trực tiếp (app.enableShutdownHooks)
CMD ["bun", "dist/main.js"]
