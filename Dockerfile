FROM node:22-bookworm-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=127.0.0.1
COPY package*.json ./
RUN npm install --omit=dev
COPY server.js ./
COPY admin-public ./admin-public
COPY account-public ./account-public
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist
RUN mkdir -p /app/data/uploads /app/download
EXPOSE 3000
CMD ["node", "server.js"]
