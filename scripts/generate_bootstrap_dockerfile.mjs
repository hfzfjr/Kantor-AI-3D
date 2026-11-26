import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const repoRoot = process.cwd();
const tarPath = path.join(repoRoot, 'dist', '_coolify_src.tar.gz');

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

execSync(`tar -czf "${tarPath}" ${filesToPack.join(' ')}`, { cwd: repoRoot, stdio: 'inherit' });
const archiveBuf = fs.readFileSync(tarPath);
const archiveSha = crypto.createHash('sha256').update(archiveBuf).digest('hex');

const bootScript = `import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';
import { execSync, spawn } from 'node:child_process';

const DATA_DIR = process.env.DATA_DIR || '/app/data';
const SRC_TAR = DATA_DIR + '/_src.tar.gz';
const EXPECTED_SHA = '${archiveSha}';
const TOKEN = 'kantor3d_boot_9f4a2c8e1b7d';
const PORT = Number(process.env.PORT || 3000);

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync('/root/.gemini', { recursive: true });
fs.mkdirSync('/root/.config', { recursive: true });

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function buildAndRun() {
  if (!fs.existsSync('/app/dist/server/index.js')) {
    console.log('[boot] Extracting source archive...');
    execSync('tar -xzf ' + SRC_TAR + ' -C /app', { stdio: 'inherit' });
    console.log('[boot] Installing dependencies...');
    execSync('npm install --include=dev --no-audit --no-fund', { cwd: '/app', stdio: 'inherit' });
    console.log('[boot] Building application...');
    execSync('npm run build', { cwd: '/app', stdio: 'inherit' });
  }
  console.log('[boot] Starting Kantor AI 3D server...');
  const child = spawn(
    'bash',
    ['-lc', 'if command -v dbus-launch >/dev/null 2>&1; then eval $(dbus-launch --sh-syntax); fi; exec node dist/server/index.js'],
    { cwd: '/app', stdio: 'inherit', env: process.env }
  );
  child.on('exit', (code) => process.exit(code ?? 0));
}

if (fs.existsSync(SRC_TAR) && sha256File(SRC_TAR) === EXPECTED_SHA) {
  buildAndRun();
} else {
  console.log('[boot] Waiting for source tarball upload on port ' + PORT + '...');
  const server = http.createServer((req, res) => {
    if (req.method === 'PUT' && req.url === '/_upload/' + TOKEN) {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const buf = Buffer.concat(chunks);
        const h = crypto.createHash('sha256').update(buf).digest('hex');
        if (h !== EXPECTED_SHA) {
          res.writeHead(400, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'sha_mismatch', got: h, expected: EXPECTED_SHA, len: buf.length }));
          return;
        }
        fs.writeFileSync(SRC_TAR, buf);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, sha: h, len: buf.length }));
        server.close(() => buildAndRun());
      });
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ status: 'awaiting_bootstrap', expectedSha: EXPECTED_SHA }));
  });
  server.listen(PORT, '0.0.0.0');
}
`;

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

COPY <<'BOOT_EOF' /usr/local/bin/boot.mjs
${bootScript}
BOOT_EOF

EXPOSE 3000

CMD ["node", "/usr/local/bin/boot.mjs"]
`;

const outDf = path.join(repoRoot, 'dist', 'Dockerfile.bootstrap');
const outB64 = path.join(repoRoot, 'dist', 'Dockerfile.bootstrap.b64');
fs.writeFileSync(outDf, dockerfile, 'utf8');
fs.writeFileSync(outB64, Buffer.from(dockerfile, 'utf8').toString('base64'), 'utf8');

console.log(JSON.stringify({
  archiveSha,
  archiveLen: archiveBuf.length,
  dockerfileBytes: Buffer.byteLength(dockerfile, 'utf8'),
  b64Bytes: fs.statSync(outB64).size,
}));
