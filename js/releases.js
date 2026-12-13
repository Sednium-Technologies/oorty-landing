export const GITHUB_RELEASES_API =
  'https://api.github.com/repos/Sednium-Technologies/OORTY/releases?per_page=6';
export const GITHUB_RELEASES_PAGE =
  'https://github.com/Sednium-Technologies/OORTY/releases';

export const PLATFORM_ORDER = ['android', 'windows', 'linux', 'macos'];

export const PLATFORM_META = {
  android: { id: 'android', label: 'Android', badge: 'APK' },
  windows: { id: 'windows', label: 'Windows', badge: 'EXE / MSI' },
  linux: { id: 'linux', label: 'Linux', badge: 'AppImage / DEB / RPM' },
  macos: { id: 'macos', label: 'macOS', badge: 'DMG' },
};

const ASSET_RULES = [
  {
    match: (n) => n.endsWith('.apk') && !n.includes('debug'),
    platform: 'android',
    format: 'Android APK',
    arch: 'arm64',
    priority: 1,
  },
  {
    match: (n) => n.endsWith('.apk') && n.includes('debug'),
    platform: 'android',
    format: 'Android APK (Debug)',
    arch: 'arm64',
    priority: 2,
  },
  {
    match: (n) => n.endsWith('.exe'),
    platform: 'windows',
    format: 'Windows Installer (.exe)',
    arch: 'x64',
    priority: 1,
  },
  {
    match: (n) => n.endsWith('.msi'),
    platform: 'windows',
    format: 'Windows MSI (.msi)',
    arch: 'x64',
    priority: 2,
  },
  {
    match: (n) => n.endsWith('.appimage'),
    platform: 'linux',
    format: 'Linux AppImage',
    arch: 'x64',
    priority: 1,
  },
  {
    match: (n) => n.endsWith('.deb'),
    platform: 'linux',
    format: 'Debian / Ubuntu (.deb)',
    arch: 'x64',
    priority: 2,
  },
  {
    match: (n) => n.endsWith('.rpm'),
    platform: 'linux',
    format: 'Fedora / RHEL (.rpm)',
    arch: 'x64',
    priority: 3,
  },
  {
    match: (n) => n.endsWith('.dmg') && (n.includes('aarch64') || n.includes('arm64')),
    platform: 'macos',
    format: 'macOS Apple Silicon (.dmg)',
    arch: 'arm64',
    priority: 1,
  },
  {
    match: (n) => n.endsWith('.dmg'),
    platform: 'macos',
    format: 'macOS Intel (.dmg)',
    arch: 'x64',
    priority: 2,
  },
];

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb >= 100 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
}

export function formatReleaseDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function detectClientPlatform(userAgent = '', platformStr = '') {
  const ua = String(userAgent).toLowerCase();
  const plat = String(platformStr).toLowerCase();

  if (ua.includes('android')) {
    return { os: 'android', label: 'Android' };
  }
  if (ua.includes('win') || plat.includes('win')) {
    return { os: 'windows', label: 'Windows' };
  }
  if (ua.includes('mac') || plat.includes('mac')) {
    return { os: 'macos', label: 'macOS' };
  }
  if (ua.includes('linux') || ua.includes('x11') || plat.includes('linux')) {
    return { os: 'linux', label: 'Linux' };
  }
  return { os: 'windows', label: 'Desktop' };
}

export function classifyAsset(asset, shaMap = new Map()) {
  const name = String(asset?.name || '');
  const lower = name.toLowerCase();
  if (!name || lower.endsWith('.sha256') || lower === 'sha256sums.txt') {
    return null;
  }

  const rule = ASSET_RULES.find((r) => r.match(lower));
  if (!rule) return null;

  return {
    name,
    url: asset.browser_download_url,
    sizeBytes: Number(asset.size) || 0,
    sizeLabel: formatBytes(Number(asset.size) || 0),
    platform: rule.platform,
    format: rule.format,
    arch: rule.arch,
    priority: rule.priority,
    sha256Url: shaMap.get(`${name}.sha256`) || null,
  };
}

function normalizeSingleRelease(raw) {
  const assets = Array.isArray(raw?.assets) ? raw.assets : [];
  const shaMap = new Map();
  for (const a of assets) {
    if (a?.name?.toLowerCase().endsWith('.sha256') && a.browser_download_url) {
      shaMap.set(a.name, a.browser_download_url);
    }
  }

  const classified = assets
    .map((a) => classifyAsset(a, shaMap))
    .filter(Boolean)
    .sort((a, b) => a.priority - b.priority);

  const assetsByPlatform = {
    android: [],
    windows: [],
    linux: [],
    macos: [],
  };

  for (const item of classified) {
    assetsByPlatform[item.platform].push(item);
  }

  return {
    tag: raw.tag_name || '',
    name: raw.name || raw.tag_name || '',
    publishedAt: raw.published_at || '',
    dateLabel: formatReleaseDate(raw.published_at),
    prerelease: Boolean(raw.prerelease),
    releaseUrl: raw.html_url || `${GITHUB_RELEASES_PAGE}/tag/${raw.tag_name || ''}`,
    assets: classified,
    assetsByPlatform,
  };
}

export function normalizeReleases(rawReleases) {
  const valid = (Array.isArray(rawReleases) ? rawReleases : [])
    .filter((r) => r && !r.draft && Array.isArray(r.assets) && r.assets.length > 0)
    .sort((a, b) => new Date(b.published_at || 0) - new Date(a.published_at || 0))
    .map(normalizeSingleRelease)
    .filter((r) => r.assets.length > 0);

  return {
    latest: valid[0] || null,
    previous: valid.slice(1, 5),
  };
}

export const FALLBACK_RELEASES_RAW = [
  {
    tag_name: 'v3.5.0',
    name: 'Oorty v3.5.0',
    published_at: '2026-12-04T21:36:35Z',
    prerelease: false,
    html_url: 'https://github.com/Sednium-Technologies/OORTY/releases/tag/v3.5.0',
    assets: [
      {
        name: 'oorty-v3.5.0-arm64-v8a-release.apk',
        size: 120870495,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/oorty-v3.5.0-arm64-v8a-release.apk',
      },
      {
        name: 'oorty-v3.5.0-arm64-v8a-release.apk.sha256',
        size: 101,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/oorty-v3.5.0-arm64-v8a-release.apk.sha256',
      },
      {
        name: 'Oorty_3.5.0_x64-setup.exe',
        size: 14504139,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_x64-setup.exe',
      },
      {
        name: 'Oorty_3.5.0_x64-setup.exe.sha256',
        size: 92,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_x64-setup.exe.sha256',
      },
      {
        name: 'Oorty_3.5.0_x64_en-US.msi',
        size: 16683008,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_x64_en-US.msi',
      },
      {
        name: 'Oorty_3.5.0_x64_en-US.msi.sha256',
        size: 92,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_x64_en-US.msi.sha256',
      },
      {
        name: 'Oorty_3.5.0_amd64.AppImage',
        size: 95832568,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_amd64.AppImage',
      },
      {
        name: 'Oorty_3.5.0_amd64.AppImage.sha256',
        size: 93,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_amd64.AppImage.sha256',
      },
      {
        name: 'Oorty_3.5.0_amd64.deb',
        size: 18081412,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_amd64.deb',
      },
      {
        name: 'Oorty_3.5.0_amd64.deb.sha256',
        size: 88,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_amd64.deb.sha256',
      },
      {
        name: 'Oorty-3.5.0-1.x86_64.rpm',
        size: 18086703,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty-3.5.0-1.x86_64.rpm',
      },
      {
        name: 'Oorty-3.5.0-1.x86_64.rpm.sha256',
        size: 91,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty-3.5.0-1.x86_64.rpm.sha256',
      },
      {
        name: 'Oorty_3.5.0_aarch64.dmg',
        size: 17239658,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_aarch64.dmg',
      },
      {
        name: 'Oorty_3.5.0_aarch64.dmg.sha256',
        size: 90,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_aarch64.dmg.sha256',
      },
      {
        name: 'Oorty_3.5.0_x64.dmg',
        size: 17685450,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_x64.dmg',
      },
      {
        name: 'Oorty_3.5.0_x64.dmg.sha256',
        size: 86,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.5.0/Oorty_3.5.0_x64.dmg.sha256',
      },
    ],
  },
  {
    tag_name: 'v3.14.0',
    name: 'Oorty v3.14.0 - Unified PC & Mobile Release',
    published_at: '2026-09-27T08:45:54Z',
    prerelease: false,
    html_url: 'https://github.com/Sednium-Technologies/OORTY/releases/tag/v3.14.0',
    assets: [
      {
        name: 'Oorty-3.14.0-linux-x86_64.AppImage',
        size: 188476894,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.14.0/Oorty-3.14.0-linux-x86_64.AppImage',
      },
      {
        name: 'Oorty-3.14.0-linux-amd64.deb',
        size: 141298476,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.14.0/Oorty-3.14.0-linux-amd64.deb',
      },
      {
        name: 'Oorty-v3.14-debug.apk',
        size: 129472784,
        browser_download_url:
          'https://github.com/Sednium-Technologies/OORTY/releases/download/v3.14.0/Oorty-v3.14-debug.apk',
      },
    ],
  },
];

export async function fetchOortyReleases(fetchImpl = globalThis.fetch) {
  const fallback = normalizeReleases(FALLBACK_RELEASES_RAW);
  if (typeof fetchImpl !== 'function') {
    return { ...fallback, source: 'fallback' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetchImpl(GITHUB_RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ...fallback, source: 'fallback' };
    }
    const data = await res.json();
    const normalized = normalizeReleases(data);
    if (!normalized.latest) {
      return { ...fallback, source: 'fallback' };
    }
    return { ...normalized, source: 'github' };
  } catch {
    return { ...fallback, source: 'fallback' };
  } finally {
    clearTimeout(timer);
  }
}
