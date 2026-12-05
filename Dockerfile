# syntax=docker/dockerfile:1
# Any app of the workspace: docker build --build-arg APP=basket .

# Debian (glibc) for sharp's and better-sqlite3's native binaries
FROM node:24-bookworm-slim AS base
WORKDIR /repo

# A compiler, for native modules when no prebuilt binary matches the
# platform. Only in the build stages.
FROM base AS toolchain
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

FROM toolchain AS build
ARG APP
COPY . .
RUN npm ci
RUN npm run build -w @household/kit
RUN cd apps/${APP} && node ace build

# Production dependencies of every workspace (the lockfile is shared)
FROM toolchain AS production-deps
COPY package.json package-lock.json ./
COPY --from=build /repo/packages ./packages
COPY --from=build /repo/apps ./apps
COPY --from=build /repo/templates ./templates
RUN npm ci --omit=dev

FROM base AS production
ARG APP
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3333 \
    LOG_LEVEL=info \
    SESSION_DRIVER=cookie \
    DB_DATABASE=/data/${APP}.sqlite3
COPY --from=production-deps /repo/node_modules ./node_modules
COPY --from=build /repo/packages/kit/package.json ./packages/kit/package.json
COPY --from=build /repo/packages/kit/dist ./packages/kit/dist
COPY --from=build /repo/apps/${APP}/build ./apps/${APP}/build
COPY --chmod=755 deploy/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN mkdir -p /data && chown node:node /data
WORKDIR /repo/apps/${APP}/build
USER node
VOLUME /data
EXPOSE 3333
HEALTHCHECK CMD node -e "fetch('http://localhost:3333/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["entrypoint.sh"]
CMD ["node", "bin/server.js"]
