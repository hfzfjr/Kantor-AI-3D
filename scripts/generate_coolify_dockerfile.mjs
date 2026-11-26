import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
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
const archiveBuf = fs.readFileSync(outTarGz);
const archiveSha = crypto.createHash('sha256').update(archiveBuf).digest('hex');
const archiveB64 = archiveBuf.toString('base64');
const b64Lines = [];
for (let i = 0; i < archiveB64.length; i += 76) {
  b64Lines.push(archiveB64.slice(i, i + 76));
}
const b64Block = b64Lines.join('\n');

const dockerfile = `# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim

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

COPY <<'SRC_EOF' /tmp/src.b64
${b64Block}
SRC_EOF
RUN node -e "const fs=require('fs'),c=require('crypto');const raw=fs.readFileSync('/tmp/src.b64','utf8');const b=Buffer.from(raw,'base64');const h=c.createHash('sha256').update(b).digest('hex');console.log('RAW',raw.length,'LEN',b.length,'SHA',h);if(h!=='${archiveSha}')throw new Error('SHA mismatch raw='+raw.length+' len='+b.length+' sha='+h);fs.writeFileSync('/tmp/src.tar.gz',b);" && rm -f /tmp/src.b64
RUN tar -xzf /tmp/src.tar.gz -C /app && rm -f /tmp/src.tar.gz
RUN npm install --no-audit --no-fund
RUN npm run build && mkdir -p /app/data /root/.gemini /root/.config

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
