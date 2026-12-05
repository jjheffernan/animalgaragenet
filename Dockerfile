# syntax=docker/dockerfile:1
# Portable Node image for Podman, Coolify, Proxmox LXC (Docker), bare-metal Docker.
# Build: docker build -t animalgarage .
# Run:   docker run --env-file .env -p 3000:3000 animalgarage

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV ADAPTER=node
ENV NODE_ENV=production
RUN npm run build
RUN npm prune --omit=dev

FROM node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
ENV PROTOCOL_HEADER=x-forwarded-proto
ENV HOST_HEADER=x-forwarded-host
ENV ADDRESS_HEADER=x-forwarded-for
ENV XFF_DEPTH=1

RUN addgroup -S ag && adduser -S ag -G ag
COPY --from=build --chown=ag:ag /app/build ./build
COPY --from=build --chown=ag:ag /app/package.json ./
COPY --from=build --chown=ag:ag /app/node_modules ./node_modules

USER ag
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
	CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

CMD ["node", "build"]
