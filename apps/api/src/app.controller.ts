import { Controller, Get, Header, Ip } from '@nestjs/common';
import { Public } from './common/decorators/public.decorator.js';
import { PrismaService } from './prisma/prisma.service.js';
import { CacheService } from './cache/cache.service.js';
import { StorageService } from './storage/storage.service.js';

@Controller()
export class AppController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly storage: StorageService,
  ) {}

  @Public()
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  landing(@Ip() ipAddress: string) {
    void ipAddress;
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Penlumen API</title>
  <style>
    :root {
      color-scheme: dark;
      --background: #090b10;
      --panel: #11151d;
      --border: #242a36;
      --text: #f4f7fb;
      --muted: #929bad;
      --green: #2dd4a4;
      --amber: #f6bd60;
      --red: #fb7185;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background:
        radial-gradient(circle at 50% -20%, rgba(45, 212, 164, 0.10), transparent 36rem),
        var(--background);
      color: var(--text);
    }
    main {
      width: min(1120px, calc(100% - 40px));
      margin: 0 auto;
      padding: 64px 0;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 52px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .mark {
      display: grid;
      width: 38px;
      height: 38px;
      place-items: center;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: #151a22;
      color: var(--green);
    }
    .tag {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--muted);
      font-size: 13px;
    }
    .tag::before {
      content: "";
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--green);
      box-shadow: 0 0 12px rgba(45, 212, 164, 0.8);
    }
    .intro { margin-bottom: 28px; }
    h1 {
      margin: 0 0 12px;
      font-size: clamp(38px, 7vw, 72px);
      line-height: 1;
      letter-spacing: -0.055em;
    }
    .intro p {
      margin: 0;
      color: var(--muted);
      font-size: 16px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
    }
    .card {
      min-height: 188px;
      padding: 22px;
      border: 1px solid var(--border);
      border-radius: 16px;
      background: rgba(17, 21, 29, 0.86);
      box-shadow: 0 16px 50px rgba(0, 0, 0, 0.16);
    }
    .card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 48px;
    }
    .card-label {
      color: var(--muted);
      font-size: 13px;
      font-weight: 600;
    }
    .status-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--amber);
      box-shadow: 0 0 12px rgba(246, 189, 96, 0.45);
    }
    .status-dot.online {
      background: var(--green);
      box-shadow: 0 0 12px rgba(45, 212, 164, 0.55);
    }
    .status-dot.offline {
      background: var(--red);
      box-shadow: 0 0 12px rgba(251, 113, 133, 0.45);
    }
    .value {
      margin: 0 0 7px;
      font-size: 24px;
      letter-spacing: -0.035em;
    }
    .detail {
      margin: 0;
      color: var(--muted);
      font-size: 13px;
    }
    footer {
      display: flex;
      justify-content: space-between;
      margin-top: 18px;
      color: #697287;
      font-size: 12px;
    }
    @media (max-width: 900px) {
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 520px) {
      main { width: min(100% - 28px, 1120px); padding: 28px 0; }
      header { margin-bottom: 38px; }
      .tag { display: none; }
      .grid { grid-template-columns: 1fr; }
      .card { min-height: 150px; }
      .card-head { margin-bottom: 30px; }
      footer { gap: 12px; flex-direction: column; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <div class="brand"><span class="mark">P</span><span>Penlumen</span></div>
      <div class="tag">System live</div>
    </header>
    <section class="intro">
      <h1>API Status</h1>
      <p>Live infrastructure health for Penlumen SMS.</p>
    </section>
    <section class="grid" aria-live="polite">
      <article class="card" data-status="api">
        <div class="card-head"><span class="card-label">API Status</span><span class="status-dot"></span></div>
        <p class="value">Checking</p><p class="detail">Verifying service</p>
      </article>
      <article class="card" data-status="cache">
        <div class="card-head"><span class="card-label">Cache Status</span><span class="status-dot"></span></div>
        <p class="value">Checking</p><p class="detail">Verifying Redis</p>
      </article>
      <article class="card" data-status="database">
        <div class="card-head"><span class="card-label">Database Status</span><span class="status-dot"></span></div>
        <p class="value">Checking</p><p class="detail">Verifying connection</p>
      </article>
      <article class="card" data-status="storage">
        <div class="card-head"><span class="card-label">Storage Status</span><span class="status-dot"></span></div>
        <p class="value">Checking</p><p class="detail">Verifying bucket</p>
      </article>
    </section>
    <footer><span>Penlumen SMS</span><span id="updated">Checking now</span></footer>
  </main>
  <script>
    async function refreshStatus() {
      try {
        const response = await fetch('/api/v1/status', { cache: 'no-store' });
        const status = await response.json();
        const labels = { api: 'API', cache: 'Cache', database: 'Database', storage: 'Storage' };
        for (const key of ['api', 'cache', 'database', 'storage']) {
          const card = document.querySelector('[data-status="' + key + '"]');
          const item = status[key];
          card.querySelector('.status-dot').className = 'status-dot ' + (item.ok ? 'online' : 'offline');
          card.querySelector('.value').textContent = item.ok ? 'Operational' : 'Unavailable';
          card.querySelector('.detail').textContent = item.detail || labels[key] + ' health';
        }
        document.getElementById('updated').textContent = 'Updated ' + new Date(status.timestamp).toLocaleTimeString();
      } catch {
        document.querySelectorAll('.card').forEach(card => {
          card.querySelector('.status-dot').className = 'status-dot offline';
          card.querySelector('.value').textContent = 'Unavailable';
          card.querySelector('.detail').textContent = 'Status endpoint unreachable';
        });
      }
    }
    refreshStatus();
    setInterval(refreshStatus, 30000);
  </script>
</body>
</html>`;
  }

  @Public()
  @Get('status')
  async status() {
    const [cacheOk, storageOk, databaseOk] = await Promise.all([
      this.cache.ping(),
      this.storage.ping(),
      this.databaseHealthy(),
    ]);

    return {
      timestamp: new Date().toISOString(),
      api: { ok: true, detail: 'Service responding' },
      cache: { ok: cacheOk, detail: cacheOk ? 'Redis reachable' : 'Redis unavailable' },
      database: { ok: databaseOk, detail: databaseOk ? 'Connection established' : 'Connection unavailable' },
      storage: { ok: storageOk, detail: storageOk ? 'S3 bucket reachable' : 'Bucket unavailable' },
    };
  }

  private async databaseHealthy() {
    try {
      await this.prisma.$connect();
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
