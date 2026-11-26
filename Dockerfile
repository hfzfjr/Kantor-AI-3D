FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive
WORKDIR /app

# Install system tools, Chromium for Remotion 3D WebGL (SwANGLE), FFmpeg, Python edge-tts, and headless keyring deps
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    bash \
    git \
    procps \
    python3 \
    python3-pip \
    python3-venv \
    make \
    g++ \
    ffmpeg \
    chromium \
    fonts-dejavu-core \
    fonts-liberation \
    fonts-noto-color-emoji \
    dbus-x11 \
    libsecret-tools \
    xz-utils \
  && pip3 install --no-cache-dir --break-system-packages edge-tts \
  && curl -fsSL https://antigravity.google/cli/install.sh | bash \
  && rm -rf /var/lib/apt/lists/*

ENV PATH="/root/.local/bin:${PATH}"
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV CHROMIUM_PATH=/usr/bin/chromium
ENV DATA_DIR=/app/data
ENV PORT=3000

COPY package.json package-lock.json* ./
RUN npm install

COPY . .
RUN npm run build

RUN mkdir -p /app/data /root/.gemini /root/.config

EXPOSE 3000

CMD ["bash", "-lc", "if command -v dbus-launch >/dev/null 2>&1; then eval $(dbus-launch --sh-syntax); fi; exec node dist/server/index.js"]
