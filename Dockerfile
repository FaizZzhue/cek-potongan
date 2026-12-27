# Build image in CI or on a developer machine (not on a small production VPS).
FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/audit-engine/package.json packages/audit-engine/package.json
COPY packages/db/package.json packages/db/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/web/package.json apps/web/package.json

RUN npm ci

COPY packages ./packages
COPY apps ./apps

ENV NEXT_TELEMETRY_DISABLED=1
RUN npm --workspace @cek-potongan/web run build

FROM node:24-alpine AS runner
WORKDIR /app

RUN addgroup -g 1001 -S appgroup \
  && adduser -u 1001 -S appuser -G appgroup \
  && mkdir -p /var/tmp/cek-potongan-uploads \
  && chown -R 1001:1001 /app /var/tmp/cek-potongan-uploads

COPY --from=builder --chown=1001:1001 /app/package.json ./package.json
COPY --from=builder --chown=1001:1001 /app/package-lock.json ./package-lock.json
COPY --from=builder --chown=1001:1001 /app/node_modules ./node_modules
COPY --from=builder --chown=1001:1001 /app/packages ./packages
COPY --from=builder --chown=1001:1001 /app/apps ./apps

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV TEMP_UPLOAD_DIR=/var/tmp/cek-potongan-uploads

USER 1001:1001
EXPOSE 3000

CMD ["npm", "--workspace", "@cek-potongan/web", "run", "start"]
