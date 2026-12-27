FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY package*.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --no-audit
COPY . .
RUN DATABASE_URL=postgresql://localhost/build npx prisma generate && npm run build
USER node
ENV NODE_ENV=production
EXPOSE 4180
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s CMD node -e "fetch('http://127.0.0.1:4180/health').then(r=>process.exit(r.ok?0:1))"
CMD ["node","--import","tsx","apps/server/src/index.ts"]
