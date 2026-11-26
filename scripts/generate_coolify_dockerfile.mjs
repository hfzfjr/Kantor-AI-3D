import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = process.cwd();
const outTarGz = path.join(repoRoot, 'dist', '_coolify_src.tar.gz');
fs.mkdirSync(path.dirname(outTarGz), { recursive: true });

const filesToPack = [
  'package.json',
  'tsconfig.json',
  'tsconfig.server.json',
  'vite.config.ts',
  'tailwind.config.js',
  'postcss.config.js',
  'index.html',
  'Dockerfile',
  'docker-compose.yml',
  'README.md',
  'src',
  'scripts',
  'n8n',
].filter((f) => fs.existsSync(path.join(repoRoot, f)));

execSync(`tar -czf "${outTarGz}" ${filesToPack.join(' ')}`, { cwd: repoRoot, stdio: 'inherit' });
const archiveB64 = fs.readFileSync(outTarGz).toString('base64');

const dockerfile = `FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \\
    ca-certificates \\
    curl \\
    bash \\
    git \\
    procps \\
    python3 \\
    python3-pip \\
    python3-venv \\
    make \\
    g++ \\
    ffmpeg \\
    chromium \\
    fonts-dejavu-core \\
    fonts-liberation \\
    fonts-noto-color-emoji \\
    dbus-x11 \\
    libsecret-tools \\
    xz-utils \\
  && pip3 install --no-cache-dir --break-system-packages edge-tts \\
  && curl -fsSL https://antigravity.google/cli/install.sh | bash \\
  && rm -rf /var/lib/apt/lists/*

ENV PATH="/root/.local/bin:\${PATH}"
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV CHROMIUM_PATH=/usr/bin/chromium
ENV DATA_DIR=/app/data
ENV PORT=3000

RUN echo "${archiveB64}" | base64 -d | tar -xz -C /app \\
  && npm install \\
  && npm run build \\
  && mkdir -p /app/data /root/.gemini /root/.config

EXPOSE 3000

CMD ["bash", "-lc", "if command -v dbus-launch >/dev/null 2>&1; then eval $(dbus-launch --sh-syntax); fi; exec node dist/server/index.js"]
`;

const outDockerfile = path.join(repoRoot, 'dist', 'Dockerfile.coolify');
fs.writeFileSync(outDockerfile, dockerfile, 'utf8');
const outB64 = path.join(repoRoot, 'dist', 'Dockerfile.coolify.b64');
fs.writeFileSync(outB64, Buffer.from(dockerfile, 'utf8').toString('base64'), 'utf8');

console.log(
  JSON.stringify({
    archiveKb: Number((archiveB64.length / 1024).toFixed(1)),
    dockerfileKb: Number((Buffer.byteLength(dockerfile, 'utf8') / 1024).toFixed(1)),
    outDockerfile,
    outB64,
  }),
);
