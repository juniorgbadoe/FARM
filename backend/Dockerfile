# Contexte de build : racine du monorepo
# docker build -f backend/Dockerfile -t goliath-api .
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json shared/package.json
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
COPY backend/prisma backend/prisma
RUN npm ci

COPY shared shared
COPY backend backend

RUN npm run build:shared \
  && npm run db:generate -w backend \
  && npm run build -w backend

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/shared ./shared
COPY --from=build /app/backend ./backend

WORKDIR /app/backend
EXPOSE 4000
CMD ["node", "dist/server.js"]
