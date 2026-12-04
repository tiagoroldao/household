# syntax=docker/dockerfile:1

# Debian (glibc) for sharp's and better-sqlite3's native binaries
FROM node:24-bookworm-slim AS base
WORKDIR /app

# A compiler, for better-sqlite3 when no prebuilt binary matches the
# platform (linux/arm64, a new Node release). Only in the build stages.
FROM base AS toolchain
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

FROM toolchain AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN node ace build

FROM toolchain AS production-deps
COPY --from=build /app/build/package.json /app/build/package-lock.json ./
RUN npm ci --omit=dev

FROM base AS production
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3333 \
    LOG_LEVEL=info \
    SESSION_DRIVER=cookie \
    DB_DATABASE=/data/basket.sqlite3 \
    STORAGE_PATH=/data
COPY --from=build /app/build ./
COPY --from=production-deps /app/node_modules ./node_modules
COPY --chmod=755 docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3333
HEALTHCHECK CMD node -e "fetch('http://localhost:3333/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["entrypoint.sh"]
CMD ["node", "bin/server.js"]
