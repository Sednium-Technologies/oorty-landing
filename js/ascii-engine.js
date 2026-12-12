// Pure Oorty Logo & Oort Cloud ASCII geometry engine
// Shared between the browser canvas renderer and Node unit tests.

export const ASCII_RAMP = ' .:-=+*#%@MW';
export const OORT_GLYPHS = ['·', '.', '+', '*', '∘', ':'];

/**
 * Signed-distance / mask approximation of the Oorty emblem (matching assets/logo.jpg):
 * - Circular ring with 11 rounded radial cog lobes
 * - Twin elliptical voids (upper and lower)
 * - Central 8-point starburst spark where the two voids meet
 *
 * Coordinates nx, ny are normalized to [-1, 1] with (0, 0) at center.
 * Returns { inside: boolean, core: number, ring: number, star: number }
 */
export function sampleOortyLogoSdf(nx, ny) {
  const r = Math.hypot(nx, ny);
  const angle = Math.atan2(ny, nx);

  // Outer ring body radius ~0.72, plus 11 rounded cog lobes extending to ~0.92
  const lobeCount = 11;
  // Offset so one lobe sits cleanly at the bottom (PI/2) like logo.jpg
  const lobePhase = (angle - Math.PI / 2) * lobeCount;
  const lobeWave = Math.max(0, Math.cos(lobePhase));
  const lobeProfile = Math.pow(lobeWave, 2.6) * 0.19;
  const outerBoundary = 0.73 + lobeProfile;

  const insideOuter = r <= outerBoundary;

  // Upper & lower elliptical orange voids inside the white emblem
  const upperVoid = Math.pow(nx / 0.50, 2) + Math.pow((ny + 0.345) / 0.285, 2);
  const lowerVoid = Math.pow(nx / 0.50, 2) + Math.pow((ny - 0.345) / 0.285, 2);
  const inVoid = upperVoid < 1.0 || lowerVoid < 1.0;

  // Central 8-point starburst (tall vertical & horizontal spikes + shorter diagonals)
  const starRay = Math.abs(Math.cos(angle * 4));
  const cardinalBoost = Math.pow(Math.abs(Math.cos(angle * 2)), 3) * 0.08;
  const starRadius = 0.055 + Math.pow(starRay, 5.5) * 0.145 + cardinalBoost;
  const inStar = r <= starRadius;
  const starIntensity = inStar ? Math.max(0.35, 1 - r / (starRadius + 0.01)) : 0;

  // Solid emblem = inside outer cog silhouette, outside the two oval voids, plus central star outline
  const inBody = insideOuter && !inVoid;
  const nearEdge = inBody ? Math.max(0, 1 - Math.abs(outerBoundary - r) * 5.2) : 0;

  return {
    inside: inBody || inStar,
    inStar,
    starIntensity,
    ringWeight: inBody ? 0.55 + nearEdge * 0.45 : 0,
    radius: r,
  };
}

/**
 * Extract a normalized luminance mask (0..1) from RGBA pixel data of assets/logo.jpg.
 * In assets/logo.jpg, the logo itself is bright white (high luminance, low saturation)
 * and the background is vibrant orange (#ff6b00 / #ec5e27).
 */
export function computeLogoPixelIntensity(r, g, b) {
  // White emblem pixels have high blue channel (> 150) while orange background has very low blue (< 60)
  const whiteness = Math.min(r, g, b) / 255;
  if (whiteness < 0.28) return 0;
  return Math.min(1, (whiteness - 0.28) / 0.62);
}

/**
 * Deterministic seeded PRNG (Mulberry32) so the Oort Cloud starfield is balanced and reproducible.
 */
export function createPrng(seed = 42071) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an orbital spherical shell of icy Oort Cloud planetesimals and comets
 * surrounding the central Oorty emblem.
 */
export function createOortCloudParticles(count = 135, seed = 42071) {
  const rand = createPrng(seed);
  const particles = [];

  for (let i = 0; i < count; i++) {
    const shell = i % 3; // 0 = inner dense halo, 1 = mid Oort belt, 2 = outer drifting comets
    const baseRadius =
      shell === 0 ? 1.06 + rand() * 0.22 :
      shell === 1 ? 1.28 + rand() * 0.34 :
      1.62 + rand() * 0.55;

    particles.push({
      angle: rand() * Math.PI * 2,
      radius: baseRadius,
      tiltX: 0.72 + rand() * 0.48,
      tiltY: 0.72 + rand() * 0.36,
      speed: (shell === 0 ? 0.19 : shell === 1 ? 0.11 : 0.06) * (rand() > 0.18 ? 1 : -1),
      phase: rand() * Math.PI * 2,
      glyph: OORT_GLYPHS[Math.floor(rand() * OORT_GLYPHS.length)],
      brightness: 0.22 + rand() * 0.65,
      shell,
    });
  }

  return particles;
}

/**
 * 3x3 neighborhood supersample of a square Float32Array mask so thin geometric arcs
 * (such as the upper and lower ring arches of the Oorty emblem) stay crisp in ASCII.
 */
export function sampleMaskSupersampled(mask, size, nx, ny) {
  const u = (nx * 0.5 + 0.5) * (size - 1);
  const v = (ny * 0.5 + 0.5) * (size - 1);
  if (u < 0 || u >= size || v < 0 || v >= size) return 0;

  const cx = Math.round(u);
  const cy = Math.round(v);
  let sum = 0;
  let peak = 0;
  let count = 0;

  for (let dy = -1; dy <= 1; dy++) {
    const yy = cy + dy;
    if (yy < 0 || yy >= size) continue;
    for (let dx = -1; dx <= 1; dx++) {
      const xx = cx + dx;
      if (xx < 0 || xx >= size) continue;
      const val = mask[yy * size + xx];
      sum += val;
      if (val > peak) peak = val;
      count++;
    }
  }

  const avg = count > 0 ? sum / count : 0;
  // Blend average with peak so thin arcs remain continuous while edges stay smooth
  return avg * 0.45 + peak * 0.55;
}

/**
 * Maps a normalized density value [0, 1] to an ASCII character from ASCII_RAMP.
 */
export function mapDensityToGlyph(density) {
  const clamped = Math.max(0, Math.min(1, density));
  const index = Math.min(ASCII_RAMP.length - 1, Math.floor(clamped * (ASCII_RAMP.length - 1) + 0.5));
  return ASCII_RAMP[index];
}
