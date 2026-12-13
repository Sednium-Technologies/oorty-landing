import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASCII_RAMP,
  sampleOortyLogoSdf,
  computeLogoPixelIntensity,
  sampleMaskSupersampled,
  createOortCloudParticles,
  mapDensityToGlyph,
} from './js/ascii-engine.js';
import { validateContactForm } from './js/validation.js';

test('sampleOortyLogoSdf reproduces Oorty emblem geometry (center star, twin voids, outer cog)', () => {
  // Center is the 8-point starburst
  const center = sampleOortyLogoSdf(0, 0);
  assert.equal(center.inside, true);
  assert.equal(center.inStar, true);
  assert.ok(center.starIntensity > 0.8);

  // Upper and lower elliptical voids are open inside the ring
  const upperVoid = sampleOortyLogoSdf(0, -0.35);
  const lowerVoid = sampleOortyLogoSdf(0, 0.35);
  assert.equal(upperVoid.inside, false);
  assert.equal(lowerVoid.inside, false);

  // Left and right solid waist of the Oorty ring is solid
  const leftWaist = sampleOortyLogoSdf(-0.55, 0);
  const rightWaist = sampleOortyLogoSdf(0.55, 0);
  assert.equal(leftWaist.inside, true);
  assert.equal(rightWaist.inside, true);

  // Far outside the cog silhouette is empty
  const outside = sampleOortyLogoSdf(0.99, 0.99);
  assert.equal(outside.inside, false);
});

test('computeLogoPixelIntensity separates white Oorty foreground from orange background', () => {
  // Pure white logo pixel
  assert.equal(computeLogoPixelIntensity(255, 255, 255), 1);
  // Vibrant Sednium orange background (#FF6B00 -> r=255, g=107, b=0)
  assert.equal(computeLogoPixelIntensity(255, 107, 0), 0);
  // Anti-aliased edge pixel
  const edge = computeLogoPixelIntensity(255, 200, 160);
  assert.ok(edge > 0.4 && edge < 0.9);
});

test('sampleMaskSupersampled preserves thin 1px arcs within a 3x3 neighborhood', () => {
  const size = 9;
  const mask = new Float32Array(size * size);
  // Thin 1-pixel horizontal arc across row 4
  for (let x = 0; x < size; x++) mask[4 * size + x] = 1;
  // Sampling right next to the thin arc still captures strong signal
  const val = sampleMaskSupersampled(mask, size, 0, 0);
  assert.ok(val >= 0.7, `Expected supersampled thin arc >= 0.7, got ${val}`);
});

test('createOortCloudParticles generates deterministic orbital shells', () => {
  const a = createOortCloudParticles(60, 12345);
  const b = createOortCloudParticles(60, 12345);
  assert.equal(a.length, 60);
  assert.deepEqual(a, b);
  assert.ok(a.every((p) => p.radius >= 1.05 && p.brightness > 0));
});

test('mapDensityToGlyph clamps and maps across the ASCII ramp', () => {
  assert.equal(mapDensityToGlyph(-0.5), ASCII_RAMP[0]);
  assert.equal(mapDensityToGlyph(0), ASCII_RAMP[0]);
  assert.equal(mapDensityToGlyph(1), ASCII_RAMP[ASCII_RAMP.length - 1]);
  assert.equal(mapDensityToGlyph(2), ASCII_RAMP[ASCII_RAMP.length - 1]);
});

test('validateContactForm catches invalid fields and accepts complete submissions', () => {
  const empty = validateContactForm({});
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.name);
  assert.ok(empty.errors.email);
  assert.ok(empty.errors.subject);
  assert.ok(empty.errors.message);

  const badEmail = validateContactForm({
    name: 'Ayush',
    email: 'not-an-email',
    subject: 'support',
    message: 'Need help connecting Ollama locally.',
  });
  assert.equal(badEmail.valid, false);
  assert.ok(badEmail.errors.email);
  assert.equal(badEmail.errors.name, undefined);

  const ok = validateContactForm({
    name: 'Ayush Pal',
    email: 'ayush@sednium.com',
    subject: 'general',
    message: 'Testing Sednium Oorty local orchestration workflow.',
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, {});
});

test('setup-catalog filters cloud and local providers per mode and resolves valid defaults', async () => {
  const { getProvidersForMode, resolveSelectedProvider } = await import('./js/setup-catalog.js');

  const codingLocal = getProvidersForMode('coding', 'local');
  assert.ok(codingLocal.length >= 2);
  assert.ok(codingLocal.every((p) => p.runtime === 'local'));

  const rosetteCloud = getProvidersForMode('rosette', 'cloud');
  assert.ok(rosetteCloud.some((p) => p.id === 'rosette'));
  assert.ok(rosetteCloud.every((p) => p.runtime === 'cloud'));

  // Keeps valid current selection, falls back cleanly when filtered out
  const kept = resolveSelectedProvider('quick', 'all', 'groq');
  assert.equal(kept?.id, 'groq');

  const fallback = resolveSelectedProvider('quick', 'local', 'groq');
  assert.equal(fallback?.id, 'ollama');
});

test('releases module detects OS, classifies installers, and separates previous versions', async () => {
  const {
    detectClientPlatform,
    normalizeReleases,
    FALLBACK_RELEASES_RAW,
  } = await import('./js/releases.js');

  assert.equal(detectClientPlatform('Mozilla/5.0 (Linux; Android 15; Pixel 9)').os, 'android');
  assert.equal(detectClientPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)').os, 'windows');
  assert.equal(detectClientPlatform('Mozilla/5.0 (X11; Linux x86_64)').os, 'linux');
  assert.equal(detectClientPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5)').os, 'macos');

  const normalized = normalizeReleases(FALLBACK_RELEASES_RAW);
  assert.equal(normalized.latest?.tag, 'v3.5.0');
  assert.equal(normalized.latest?.assetsByPlatform.android[0]?.format, 'Android APK');
  assert.match(normalized.latest?.assetsByPlatform.android[0]?.sha256Url || '', /\.apk\.sha256$/);
  assert.equal(normalized.latest?.assetsByPlatform.windows.length, 2);
  assert.equal(normalized.latest?.assetsByPlatform.linux.length, 3);
  assert.equal(normalized.latest?.assetsByPlatform.macos.length, 2);

  assert.equal(normalized.previous.length, 1);
  assert.equal(normalized.previous[0].tag, 'v3.14.0');
  assert.equal(normalized.previous[0].assets.length, 3);
});
