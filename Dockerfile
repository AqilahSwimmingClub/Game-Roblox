# EDUVERSE — satu image berisi server API + Socket.IO + build game (/) + dashboard (/guru/)
# Bangun: docker build -t eduverse .
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/game/package.json apps/game/
COPY apps/dashboard/package.json apps/dashboard/
COPY apps/ekspedisi/package.json apps/ekspedisi/
COPY apps/tata-surya/package.json apps/tata-surya/
COPY apps/racing/package.json apps/racing/
COPY apps/city/package.json apps/city/
COPY apps/refleksi/package.json apps/refleksi/
RUN npm ci --no-audit --no-fund
COPY packages packages
COPY apps apps
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-alpine
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/packages/shared/package.json packages/shared/
COPY --from=build /app/packages/shared/dist packages/shared/dist
# BUILD_COMMIT (opsional) ditulis workflow deploy → /api/health menampilkan versi yang berjalan
COPY --from=build /app/apps/server/package.json /app/apps/server/BUILD_COMMI[T] apps/server/
COPY --from=build /app/apps/server/dist apps/server/dist
COPY --from=build /app/apps/game/dist apps/game/dist
COPY --from=build /app/apps/dashboard/dist apps/dashboard/dist
COPY --from=build /app/apps/ekspedisi/dist apps/ekspedisi/dist
COPY --from=build /app/apps/tata-surya/dist apps/tata-surya/dist
COPY --from=build /app/apps/racing/dist apps/racing/dist
COPY --from=build /app/apps/city/dist apps/city/dist
COPY --from=build /app/apps/refleksi/dist apps/refleksi/dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
WORKDIR /app/apps/server
CMD ["node", "dist/index.js"]
