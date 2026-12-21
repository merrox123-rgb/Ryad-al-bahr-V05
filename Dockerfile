FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY tsconfig.json vite.config.ts mini.html ./
COPY src/ ./src/
COPY mini/guest.mjs mini/guest.d.mts mini/properties.mjs ./mini/
ENV V05_MINI_BUILD=1
RUN npm run build && test ! -e dist/index.html

FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS runtime
ENV NODE_ENV=production V05_MINI_STATIC=1 V05_MINI_HOST=0.0.0.0 V05_MINI_PORT=4305 V05_MINI_DATA_PATH=/data/data.json
WORKDIR /app
COPY package.json package-lock.json ./
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-noto-core && rm -rf /var/lib/apt/lists/* && npm ci --omit=dev --ignore-scripts && npm cache clean --force && mkdir /data && chown node:node /data
ENV XDG_CACHE_HOME=/tmp/cache HOME=/tmp
COPY --from=build /app/node_modules/playwright-core/ ./node_modules/playwright-core/
COPY --from=build /app/dist/ ./dist/
COPY mini/domain.mjs mini/guest.mjs mini/properties.mjs mini/agreement.mjs mini/server.mjs mini/runtime-config.mjs mini/docker-data.mjs mini/evidence.mjs mini/verify-export.mjs mini/owner-auth.mjs mini/owner-auth-db.mjs mini/postgres-storage.mjs mini/postgres-backup.mjs mini/secure-backup.mjs ./mini/
USER node
EXPOSE 4305
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=6 CMD node -e "fetch('http://127.0.0.1:4305/api/mini/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "mini/server.mjs"]
