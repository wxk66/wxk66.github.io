#!/usr/bin/env node
/**
 * 一键部署（无 root / 用户态版）：
 *   本地构建 -> 打包 dist -> SSH/SFTP 上传 -> 服务器上用 Caddy（用户级 systemd）上线 -> 线上验证
 *
 * 适用场景：SSH 账号没有 sudo 权限的共用服务器。Web 服务跑在你自己的家目录里，
 * 由 systemctl --user 托管（服务器已开启 linger 时，断线 / 重启后都会自动拉起）。
 *
 * 用法：node scripts/deploy.mjs
 *
 * 配置（优先读环境变量，其次读项目根目录的 .env.deploy）：
 *   DEPLOY_HOST       服务器 IP 或域名（必填）
 *   DEPLOY_PORT       SSH 端口，默认 22
 *   DEPLOY_USER       SSH 用户名（必填）
 *   DEPLOY_PASSWORD   SSH 密码（必填）
 *   DEPLOY_WEB_PORT   对外 HTTP 端口（高位端口，默认 8000；80/443 需要 root，绑定不了）
 *   DEPLOY_SITE_URL   站点正式 URL，默认 http://<HOST>:<WEB_PORT>
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { Client } = require('ssh2');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_DIR = 'wxk66-blog'; // 服务器家目录下的应用目录

const CADDYFILE = `{
	admin off
	auto_https off
}

:__PORT__ {
	root * __HOME__/${APP_DIR}/site
	encode zstd gzip

	# 旧版小游戏地址 → 新的小游戏中心
	redir /games.html /games/ 301

	# 带 hash 的静态资源（Astro 产物）可以长缓存
	header /_astro/* Cache-Control "public, immutable, max-age=31536000"

	try_files {path} {path}/

	file_server

	# 未命中的路径交给我们自己的 404 页面
	handle_errors {
		rewrite * /404.html
		file_server
	}
}
`;

const SYSTEMD_UNIT = `[Unit]
Description=wxk66 blog - Caddy static server
After=network-online.target

[Service]
ExecStart=%h/bin/caddy run --config %h/${APP_DIR}/Caddyfile --adapter caddyfile
Restart=on-failure
RestartSec=3
NoNewPrivileges=true

[Install]
WantedBy=default.target
`;

const SERVER_SCRIPT = `set -e
APP_DIR="$HOME/${APP_DIR}"
BIN_DIR="$HOME/bin"
UNIT_DIR="$HOME/.config/systemd/user"

# 1) 首次安装 Caddy（单文件二进制，不需要 root）
if [ ! -x "$BIN_DIR/caddy" ]; then
    echo "[server] downloading caddy ..."
    mkdir -p "$BIN_DIR"
    if ! curl -fsSL "https://caddyserver.com/api/download?os=linux&arch=amd64" -o "$BIN_DIR/caddy"; then
        mkdir -p /tmp/caddy-dl
        curl -fsSL "https://github.com/caddyserver/caddy/releases/download/v2.10.2/caddy_2.10.2_linux_amd64.tar.gz" | tar xz -C /tmp/caddy-dl caddy
        mv /tmp/caddy-dl/caddy "$BIN_DIR/caddy"
        rm -rf /tmp/caddy-dl
    fi
    chmod +x "$BIN_DIR/caddy"
fi
echo "[server] caddy $("$BIN_DIR/caddy" version | cut -d' ' -f1)"

# 2) 部署站点文件（全量替换）
mkdir -p "$APP_DIR/site"
find "$APP_DIR/site" -mindepth 1 -delete
tar -xzf "$APP_DIR/dist.tgz" -C "$APP_DIR/site"
rm -f "$APP_DIR/dist.tgz"

# 3) 写 Caddyfile 与 systemd 用户级服务
cat > "$APP_DIR/Caddyfile" <<'CADDY_EOF'
__CADDYFILE__
CADDY_EOF
sed -i "s|__HOME__|$HOME|g; s|__PORT__|__WEB_PORT__|g" "$APP_DIR/Caddyfile"

mkdir -p "$UNIT_DIR"
cat > "$UNIT_DIR/wxk66-blog.service" <<'UNIT_EOF'
__SYSTEMD_UNIT__
UNIT_EOF

# 清理旧版游戏排行榜服务（站点现为纯静态；保留 leaderboard.json 数据不删）
systemctl --user disable --now wxk66-score >/dev/null 2>&1 || true
rm -f "$UNIT_DIR/wxk66-score.service" "$APP_DIR/score_api.py"

systemctl --user daemon-reload
# 内容有更新，无条件重启（enable 保证开机自启）
systemctl --user enable wxk66-blog >/dev/null 2>&1 || true
systemctl --user restart wxk66-blog
sleep 2

echo "[server] service status:"
systemctl --user --no-pager -l status wxk66-blog | head -8 || true
CODE=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:__WEB_PORT__/" || true)
echo "[server] local check http://127.0.0.1:__WEB_PORT__/ -> $CODE"
if [ "$CODE" != "200" ]; then
    journalctl --user -u wxk66-blog --no-pager -n 20 || true
    exit 1
fi
echo "[server] deploy done"
`;

function loadConfig() {
  const cfg = {};
  const envFile = path.join(ROOT, '.env.deploy');
  if (existsSync(envFile)) {
    for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (t && !t.startsWith('#') && t.includes('=')) {
        const i = t.indexOf('=');
        cfg[t.slice(0, i).trim()] = t.slice(i + 1).trim();
      }
    }
  }
  for (const [k, v] of Object.entries(process.env)) {
    if (k.startsWith('DEPLOY_') && v) cfg[k] = v;
  }
  const host = cfg.DEPLOY_HOST;
  const user = cfg.DEPLOY_USER;
  const password = cfg.DEPLOY_PASSWORD;
  if (!host || !user || !password) {
    throw new Error('缺少配置：请在 .env.deploy 中填好 DEPLOY_HOST / DEPLOY_USER / DEPLOY_PASSWORD');
  }
  cfg.port = Number(cfg.DEPLOY_PORT || 22);
  cfg.webPort = Number(cfg.DEPLOY_WEB_PORT || 8000);
  cfg.siteUrl = cfg.DEPLOY_SITE_URL || `http://${host}${cfg.webPort === 80 ? '' : `:${cfg.webPort}`}`;
  return cfg;
}

function buildLocal(cfg) {
  if (!existsSync(path.join(ROOT, 'node_modules', 'astro'))) {
    console.log('[local] npm install ...');
    execFileSync('npm', ['install'], { stdio: 'inherit', cwd: ROOT, shell: true });
  }
  console.log(`[local] npm run build (SITE_URL=${cfg.siteUrl})`);
  execFileSync('npm', ['run', 'build'], {
    stdio: 'inherit',
    cwd: ROOT,
    shell: true,
    env: { ...process.env, SITE_URL: cfg.siteUrl },
  });
  if (!existsSync(path.join(ROOT, 'dist', 'index.html'))) {
    throw new Error('构建后未找到 dist/index.html');
  }
}

function packDist() {
  const tgz = path.join(os.tmpdir(), 'wxk66-blog-dist.tgz');
  execFileSync('tar', ['-czf', tgz, '-C', path.join(ROOT, 'dist'), '.']);
  const kb = Math.round(statSync(tgz).size / 1024);
  console.log(`[local] 打包完成 wxk66-blog-dist.tgz（${kb} KB）`);
  return tgz;
}

function connect(cfg) {
  return new Promise((resolve, reject) => {
    const conn = new Client();
    conn
      .on('ready', () => resolve(conn))
      .on('error', reject)
      .connect({
        host: cfg.DEPLOY_HOST,
        port: cfg.port,
        username: cfg.DEPLOY_USER,
        password: cfg.DEPLOY_PASSWORD,
        readyTimeout: 30000,
      });
  });
}

function run(conn, script, timeout = 900) {
  return new Promise((resolve, reject) => {
    conn.exec('bash -s', (err, stream) => {
      if (err) return reject(err);
      let out = '';
      let errOut = '';
      stream.on('data', (d) => { out += d; });
      stream.stderr.on('data', (d) => { errOut += d; });
      stream.on('close', (code) => resolve({ code, out, err: errOut }));
      stream.end(script);
    });
  });
}

function upload(conn, localPath, remotePath) {
  return new Promise((resolve, reject) => {
    conn.sftp((err, sftp) => {
      if (err) return reject(err);
      sftp.fastPut(localPath, remotePath, (e) => (e ? reject(e) : resolve()));
    });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function verify(siteUrl) {
  console.log('[verify] 线上检查 ...');
  const checks = [
    ['/', 200],
    ['/projects/', 200],
    ['/blog/', 200],
    ['/games/', 200],
    ['/about/', 200],
    ['/rss.xml', 200],
    ['/sitemap-index.xml', 200],
    ['/robots.txt', 200],
    ['/blog/build-mc-lan-scanner/', 200],
    ['/games.html', 301],
    ['/this-page-does-not-exist/', 404],
  ];
  let okAll = true;
  for (const [p, expect] of checks) {
    let status = null;
    let bodyOk = true;
    for (let i = 0; i < 3; i++) {
      try {
        const resp = await fetch(siteUrl + p, {
          headers: { 'User-Agent': 'deploy-verify/1.0' },
          signal: AbortSignal.timeout(15000),
          redirect: 'manual',
        });
        status = resp.status;
        if (status === expect && ['/', '/games/'].includes(p)) {
          const body = await resp.text();
          bodyOk = p === '/' ? body.includes('wxk66') : body.includes('小游戏');
        }
        break;
      } catch {
        await sleep(2000);
      }
    }
    const good = status === expect && bodyOk;
    if (!good) okAll = false;
    const flag = good ? 'ok' : 'FAIL';
    const note = !bodyOk ? ' (内容异常)' : '';
    console.log(`  [${flag.padStart(4)}] ${p.padEnd(34)} ${status ?? 'unreachable'}${note}`);
  }
  return okAll;
}

async function main() {
  const cfg = loadConfig();
  console.log(`[deploy] 目标 ${cfg.DEPLOY_USER}@${cfg.DEPLOY_HOST}:${cfg.port}  站点地址 ${cfg.siteUrl}`);

  buildLocal(cfg);
  const tgz = packDist();

  console.log('[deploy] 连接服务器 ...');
  const conn = await connect(cfg);

  // 上传构建产物到家目录应用目录
  const remoteTgz = `${APP_DIR}/dist.tgz`;
  console.log(`[upload] ~/${remoteTgz}`);
  {
    const mkdir = await run(conn, `mkdir -p "$HOME/${APP_DIR}"`);
    if (mkdir.code !== 0) throw new Error(`创建远端目录失败: ${mkdir.err.trim()}`);
    await upload(conn, tgz, remoteTgz);
  }

  const script = SERVER_SCRIPT
    .replace('__CADDYFILE__', CADDYFILE)
    .replace('__SYSTEMD_UNIT__', SYSTEMD_UNIT)
    .replaceAll('__WEB_PORT__', String(cfg.webPort));

  const r = await run(conn, script);
  if (r.out.trim()) console.log(r.out.trim());
  if (r.code !== 0) {
    if (r.err.trim()) console.error(r.err.trim());
    throw new Error('服务器端部署失败');
  }

  conn.end();

  const ok = await verify(cfg.siteUrl);
  console.log('');
  if (ok) {
    console.log(`[done] 部署成功，站点地址：${cfg.siteUrl}`);
  } else {
    process.exitCode = 1;
    console.error('[deploy] 部署完成，但部分检查未通过（若全部 unreachable，多为服务器安全组未放行该端口）');
  }
}

main().catch((e) => {
  console.error(`[deploy] 失败：${e.message}`);
  process.exit(1);
});
