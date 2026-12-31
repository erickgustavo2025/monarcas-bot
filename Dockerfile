FROM node:24-bookworm-slim

# python + venv pro yt-dlp (downloads); ffmpeg vem do npm
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY scripts/instalar-downloader.sh scripts/instalar-downloader.sh
RUN bash scripts/instalar-downloader.sh

COPY . .

# banco e login do WhatsApp ficam no volume (/data), que sobrevive a deploys
ENV MONARCAS_DB=/data/monarcas.sqlite \
    MONARCAS_AUTH=/data/auth \
    NODE_ENV=production

# O usuário padrão da imagem Node (1000:1000) executa o bot.
# Volumes existentes precisam permitir gravação por esse UID/GID.
RUN install -d -m 0700 -o node -g node /data && chown -R node:node /app
USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 CMD ["node", "scripts/healthcheck.mjs"]
CMD ["node", "index.js"]
