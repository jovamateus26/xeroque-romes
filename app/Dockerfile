FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine AS dev
RUN apk add --no-cache chromium font-noto
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 CHROMIUM=/usr/bin/chromium-browser
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY --chown=node:node . .
RUN chown node:node /app && mkdir -m 700 /segredo && chown node:node /segredo
USER node

FROM node:24-alpine
RUN apk add --no-cache chromium font-noto
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 CHROMIUM=/usr/bin/chromium-browser
COPY --from=build --chown=node:node /app ./
RUN mkdir -m 700 /segredo && chown node:node /segredo
USER node
EXPOSE 3000
CMD ["npm", "start"]
