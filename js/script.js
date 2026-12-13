import {
  sampleOortyLogoSdf,
  computeLogoPixelIntensity,
  sampleMaskSupersampled,
  createOortCloudParticles,
  mapDensityToGlyph,
} from './ascii-engine.js';
import { validateContactForm } from './validation.js';
import {
  MODES_CATALOG,
  getProvidersForMode,
  resolveSelectedProvider,
} from './setup-catalog.js';
import {
  PLATFORM_ORDER,
  PLATFORM_META,
  detectClientPlatform,
  fetchOortyReleases,
} from './releases.js';

// ============================================================================
// 1. Oorty Logo + Oort Cloud ASCII Header Canvas Animation
// ============================================================================
function initOortyAsciiHeader() {
  const canvas = document.getElementById('oortyAsciiCanvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const stage = canvas.parentElement;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = reducedMotionQuery.matches;

  const particles = createOortCloudParticles(155, 42071);

  // Pixel mask sampled from /assets/logo.jpg (falls back cleanly to SDF until decoded)
  let logoMask = null;
  let maskSize = 0;

  const logoImg = new Image();
  logoImg.decoding = 'async';
  logoImg.onload = () => {
    const size = 160;
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const octx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!octx) return;

    octx.drawImage(logoImg, 0, 0, size, size);
    const { data } = octx.getImageData(0, 0, size, size);
    const mask = new Float32Array(size * size);

    for (let i = 0; i < size * size; i++) {
      const idx = i * 4;
      mask[i] = computeLogoPixelIntensity(data[idx], data[idx + 1], data[idx + 2]);
    }

    logoMask = mask;
    maskSize = size;
    if (reduceMotion) renderFrame(0);
  };
  logoImg.src = '/assets/logo.jpg';

  function sampleLogo(nx, ny) {
    const sdf = sampleOortyLogoSdf(nx, ny);
    const r = sdf.radius;

    if (logoMask && maskSize > 0) {
      const sampled = sampleMaskSupersampled(logoMask, maskSize, nx, ny);
      // Preserve the luminous 8-point central spark at the heart of the Oorty emblem
      const intensity = sdf.inStar ? Math.max(sampled, 0.78 + sdf.starIntensity * 0.22) : sampled;
      return {
        intensity,
        inStarCore: sdf.inStar || r < 0.16,
        radius: r,
      };
    }

    return {
      intensity: sdf.inside ? (sdf.inStar ? 1.0 : sdf.ringWeight) : 0,
      inStarCore: sdf.inStar || r < 0.16,
      radius: r,
    };
  }

  // Interactive pointer gravity + click comet pulse
  const pointer = { active: false, nx: 0, ny: 0 };
  let pulseStart = -10;

  function updatePointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.active = true;
    pointer.nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.ny = ((clientY - rect.top) / rect.height) * 2 - 1;
  }

  stage?.addEventListener('pointermove', (e) => {
    updatePointer(e.clientX, e.clientY);
  });

  stage?.addEventListener('pointerleave', () => {
    pointer.active = false;
  });

  stage?.addEventListener('click', () => {
    pulseStart = performance.now() * 0.001;
    if (reduceMotion) renderFrame(pulseStart);
  });

  let width = 560;
  let height = 296;
  let dpr = 1;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(280, Math.round(rect.width || 560));
    height = Math.max(200, Math.round(rect.height || 296));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resizeCanvas();

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      resizeCanvas();
      if (reduceMotion) renderFrame(0);
    });
    ro.observe(stage || canvas);
  }

  function renderFrame(timeSec) {
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const emblemRadius = Math.min(width * 0.255, height * 0.385);

    // Finer character grid so thin Oorty cog lobes & upper/lower ring bridges render crisply
    const cellW = width < 420 ? 5.2 : 6.1;
    const cellH = width < 420 ? 8.0 : 9.2;
    const fontSize = width < 420 ? 8.5 : 9.6;

    ctx.font = `700 ${fontSize}px "Space Mono", ui-monospace, SFMono-Regular, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const pulseAge = timeSec - pulseStart;
    const pulseActive = pulseAge >= 0 && pulseAge < 1.8;
    const pulseRadius = pulseAge * 1.45;

    // 1. Subtle outer Oort Cloud orbital halo ring (dotted boundary echoing ai.sednium.com)
    const haloDots = 64;
    const haloRadius = emblemRadius * 1.24;
    for (let i = 0; i < haloDots; i++) {
      const a = (i / haloDots) * Math.PI * 2 + timeSec * 0.045;
      const hx = cx + Math.cos(a) * haloRadius * 1.12;
      const hy = cy + Math.sin(a) * haloRadius;
      const twinkle = 0.24 + 0.18 * Math.sin(timeSec * 1.4 + i * 0.7);
      ctx.fillStyle = `rgba(214, 76, 24, ${twinkle.toFixed(3)})`;
      ctx.fillText(i % 4 === 0 ? '+' : '·', hx, hy);
    }

    // 2. Orbiting Oort Cloud icy planetesimals & comets (tuned for warm milk white canvas)
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const theta = p.angle + timeSec * p.speed;
      const depth = Math.sin(theta * 0.5 + p.phase);
      const orbitX = Math.cos(theta) * p.radius * emblemRadius * p.tiltX;
      const orbitY = Math.sin(theta) * p.radius * emblemRadius * p.tiltY;

      let px = cx + orbitX;
      let py = cy + orbitY;

      // Subtle pointer gravitational wake
      if (pointer.active) {
        const ptrX = cx + pointer.nx * (width * 0.5);
        const ptrY = cy + pointer.ny * (height * 0.5);
        const dx = px - ptrX;
        const dy = py - ptrY;
        const dist = Math.hypot(dx, dy);
        if (dist < 85 && dist > 1) {
          const push = (1 - dist / 85) * 10;
          px += (dx / dist) * push;
          py += (dy / dist) * push;
        }
      }

      if (px < 8 || px > width - 8 || py < 8 || py > height - 8) continue;

      const alpha = Math.max(0.14, p.brightness * (0.48 + 0.34 * Math.sin(timeSec * 1.8 + p.phase)));
      if (p.shell === 0) {
        ctx.fillStyle = `rgba(236, 94, 39, ${(alpha * 0.88).toFixed(3)})`;
      } else if (p.shell === 1) {
        ctx.fillStyle = `rgba(186, 68, 24, ${(alpha * 0.56).toFixed(3)})`;
      } else {
        const stone = depth > 0 ? '68, 60, 54' : '116, 106, 98';
        ctx.fillStyle = `rgba(${stone}, ${(alpha * 0.50).toFixed(3)})`;
      }
      ctx.fillText(p.glyph, px, py);
    }

    // 3. Oorty Emblem ASCII Grid (cog ring + twin ovals + radiant 8-point central spark)
    const cols = Math.ceil((emblemRadius * 2.25) / cellW);
    const rows = Math.ceil((emblemRadius * 2.25) / cellH);
    const halfCols = cols / 2;
    const halfRows = rows / 2;

    // Gentle celestial tilt/breath so the emblem feels alive yet composed
    const rot = Math.sin(timeSec * 0.35) * 0.045;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);

    for (let row = 0; row < rows; row++) {
      const yOffset = (row - halfRows + 0.5) * cellH;
      const py = cy + yOffset;

      for (let col = 0; col < cols; col++) {
        const xOffset = (col - halfCols + 0.5) * cellW;
        const px = cx + xOffset;

        const rawNx = xOffset / emblemRadius;
        const rawNy = yOffset / emblemRadius;

        const nx = rawNx * cosR - rawNy * sinR;
        const ny = rawNx * sinR + rawNy * cosR;

        if (nx * nx + ny * ny > 1.18) continue;

        const sample = sampleLogo(nx, ny);
        if (sample.intensity <= 0.16) continue;

        // Traveling harmonic shimmer wave across the Oorty emblem
        const wave = 0.5 + 0.5 * Math.sin(nx * 4.2 - ny * 3.1 - timeSec * 2.15);
        const radialBreath = 0.5 + 0.5 * Math.sin(sample.radius * 7.0 - timeSec * 1.7);

        let energy = sample.intensity * (0.64 + wave * 0.18 + radialBreath * 0.18);

        // Pointer luminescence boost
        if (pointer.active) {
          const ptrNx = (pointer.nx * width * 0.5) / emblemRadius;
          const ptrNy = (pointer.ny * height * 0.5) / emblemRadius;
          const pDist = Math.hypot(rawNx - ptrNx, rawNy - ptrNy);
          if (pDist < 0.55) {
            energy += (1 - pDist / 0.55) * 0.42;
          }
        }

        // Click comet shockwave ripple
        if (pulseActive) {
          const ringDelta = Math.abs(sample.radius - pulseRadius);
          if (ringDelta < 0.24) {
            energy += (1 - ringDelta / 0.24) * 0.55;
          }
        }

        const glyph = mapDensityToGlyph(Math.min(1, energy));
        if (glyph === ' ') continue;

        // Color grading for Warm Milk White (#FDFBF7): crisp obsidian central starburst -> vivid Oorty orange -> deep ember outer lobes
        if (sample.inStarCore || energy > 1.06) {
          const coreAlpha = Math.min(1, 0.90 + radialBreath * 0.10);
          ctx.fillStyle = `rgba(26, 23, 21, ${coreAlpha.toFixed(3)})`;
        } else if (sample.radius < 0.52 || energy > 0.88) {
          ctx.fillStyle = `rgba(236, 94, 39, ${(0.88 + wave * 0.12).toFixed(3)})`;
        } else if (sample.radius < 0.80) {
          ctx.fillStyle = `rgba(212, 72, 20, ${(0.82 + wave * 0.16).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(174, 54, 14, ${(0.72 + wave * 0.22).toFixed(3)})`;
        }

        ctx.fillText(glyph, px, py);
      }
    }
  }

  let rafId = 0;
  let isVisible = true;
  let lastDraw = 0;

  function loop(now) {
    rafId = 0;
    if (reduceMotion || !isVisible || document.hidden) return;

    // Smooth ~30fps cadence keeps ASCII organic and CPU/battery cool on mobile
    if (now - lastDraw >= 32) {
      lastDraw = now;
      renderFrame(now * 0.001);
    }
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (reduceMotion) {
      renderFrame(0);
      return;
    }
    if (!rafId && isVisible && !document.hidden) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // Render first frame synchronously so the hero is immediately visible on load
  renderFrame(0);
  start();

  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) start();
        else stop();
      },
      { threshold: 0.05 }
    );
    io.observe(stage || canvas);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else start();
  });

  reducedMotionQuery.addEventListener('change', (e) => {
    reduceMotion = e.matches;
    if (reduceMotion) {
      stop();
      renderFrame(0);
    } else {
      start();
    }
  });
}

// ============================================================================
// 2. Toast Utility
// ============================================================================
let toastTimer = null;

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 3800);
}

// ============================================================================
// 3. Mobile Navigation Drawer
// ============================================================================
function initMobileNav() {
  const toggle = document.getElementById('menuToggle');
  const drawer = document.getElementById('mobileNav');
  if (!toggle || !drawer) return;

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    drawer.hidden = !open;
  }

  toggle.addEventListener('click', () => {
    const isOpen = toggle.getAttribute('aria-expanded') === 'true';
    setOpen(!isOpen);
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });
}

// ============================================================================
// 4. Interactive Mode & Provider Setup Explorer (No Mocked Responses)
// ============================================================================
function initSetupExplorer() {
  const tabs = [...document.querySelectorAll('.mode-tab[role="tab"]')];
  const runtimeBtns = [...document.querySelectorAll('.runtime-btn')];
  const panel = document.getElementById('setupPanel');
  const providerSelector = document.getElementById('providerSelector');

  const modeTitle = document.getElementById('modeTitle');
  const modeSummary = document.getElementById('modeSummary');
  const modeBestFor = document.getElementById('modeBestFor');
  const modeContext = document.getElementById('modeContext');
  const modePrivacy = document.getElementById('modePrivacy');
  const providerCount = document.getElementById('providerCount');

  const providerConnectionType = document.getElementById('providerConnectionType');
  const providerPrivacyBoundary = document.getElementById('providerPrivacyBoundary');
  const providerSetupNote = document.getElementById('providerSetupNote');
  const setupLaunchLabel = document.getElementById('setupLaunchLabel');

  if (!tabs.length || !providerSelector) return;

  let activeMode = 'quick';
  let activeRuntime = 'all';
  let activeProviderId = 'gemini';

  function renderExplorer() {
    const mode = MODES_CATALOG[activeMode] || MODES_CATALOG.quick;
    const providers = getProvidersForMode(mode.id, activeRuntime);
    const selected = resolveSelectedProvider(mode.id, activeRuntime, activeProviderId);
    activeProviderId = selected ? selected.id : null;

    if (panel) panel.setAttribute('aria-labelledby', `tab-${mode.id}`);
    if (modeTitle) modeTitle.textContent = mode.title;
    if (modeSummary) modeSummary.textContent = mode.summary;
    if (modeBestFor) modeBestFor.textContent = mode.bestFor;
    if (modeContext) modeContext.textContent = mode.contextHandling;
    if (modePrivacy) modePrivacy.textContent = mode.privacyPath;
    if (providerCount) {
      providerCount.textContent = `${providers.length} available`;
    }

    providerSelector.replaceChildren();
    providers.forEach((prov) => {
      const isSelected = selected && prov.id === selected.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'provider-choice';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(Boolean(isSelected)));
      btn.dataset.provider = prov.id;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'provider-choice-name';
      nameSpan.textContent = prov.name;

      const metaSpan = document.createElement('span');
      metaSpan.className = 'provider-choice-meta';
      metaSpan.textContent = prov.runtimeLabel;

      btn.append(nameSpan, metaSpan);
      btn.addEventListener('click', () => {
        activeProviderId = prov.id;
        renderExplorer();
      });
      providerSelector.appendChild(btn);
    });

    if (selected) {
      if (providerConnectionType) providerConnectionType.textContent = selected.connectionType;
      if (providerPrivacyBoundary) providerPrivacyBoundary.textContent = selected.privacyBoundary;
      if (providerSetupNote) providerSetupNote.textContent = selected.setupNote;
      if (setupLaunchLabel) setupLaunchLabel.textContent = `Open ${selected.name} in Oorty`;
    }
  }

  function activateTab(tab, moveFocus = false) {
    activeMode = tab.dataset.mode || 'quick';
    tabs.forEach((t) => {
      const selected = t === tab;
      t.setAttribute('aria-selected', String(selected));
      t.tabIndex = selected ? 0 : -1;
    });
    renderExplorer();
    if (moveFocus) tab.focus();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab, false));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        activateTab(tabs[(index + 1) % tabs.length], true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        activateTab(tabs[(index - 1 + tabs.length) % tabs.length], true);
      } else if (e.key === 'Home') {
        e.preventDefault();
        activateTab(tabs[0], true);
      } else if (e.key === 'End') {
        e.preventDefault();
        activateTab(tabs[tabs.length - 1], true);
      }
    });
  });

  runtimeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeRuntime = btn.dataset.runtime || 'all';
      runtimeBtns.forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      renderExplorer();
    });
  });

  renderExplorer();
}

// ============================================================================
// 5. Accessible FAQ Accordion
// ============================================================================
function initFaqAccordion() {
  const triggers = [...document.querySelectorAll('.faq-trigger')];
  if (!triggers.length) return;

  triggers.forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      if (!item) return;
      const isOpen = item.classList.contains('open');

      // Collapse other open items for clean single-focus reading
      document.querySelectorAll('.faq-item.open').forEach((openItem) => {
        openItem.classList.remove('open');
        const openBtn = openItem.querySelector('.faq-trigger');
        const openInd = openItem.querySelector('.faq-indicator');
        if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
        if (openInd) openInd.textContent = '[ + ]';
      });

      if (!isOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        const ind = btn.querySelector('.faq-indicator');
        if (ind) ind.textContent = '[ − ]';
      }
    });
  });
}

// ============================================================================
// 6. Accessible Contact Form Validation
// ============================================================================
function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;

  const statusEl = document.getElementById('formStatus');
  const fields = {
    name: document.getElementById('name'),
    email: document.getElementById('email'),
    subject: document.getElementById('subject'),
    message: document.getElementById('message'),
  };

  function setFieldError(key, message) {
    const input = fields[key];
    const errEl = document.getElementById(`${key}Error`);
    if (!input || !errEl) return;

    if (message) {
      input.setAttribute('aria-invalid', 'true');
      errEl.textContent = message;
    } else {
      input.removeAttribute('aria-invalid');
      errEl.textContent = '';
    }
  }

  Object.entries(fields).forEach(([key, input]) => {
    if (!input) return;
    input.addEventListener('input', () => setFieldError(key, ''));
    input.addEventListener('change', () => setFieldError(key, ''));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (statusEl) statusEl.textContent = '';

    const result = validateContactForm({
      name: fields.name?.value,
      email: fields.email?.value,
      subject: fields.subject?.value,
      message: fields.message?.value,
    });

    let firstInvalid = null;
    for (const key of Object.keys(fields)) {
      const msg = result.errors[key] || '';
      setFieldError(key, msg);
      if (msg && !firstInvalid) firstInvalid = fields[key];
    }

    if (!result.valid) {
      firstInvalid?.focus();
      showToast('Please check the highlighted form fields.');
      return;
    }

    form.reset();
    if (statusEl) {
      statusEl.textContent = 'Message received. The Sednium team will get back to you shortly.';
    }
    showToast('Thank you! Your message has been sent.');
  });
}

// ============================================================================
// 7. Accessible Legal Modals (Focus Trap + Escape + Focus Restore)
// ============================================================================
function initModals() {
  let activeModal = null;
  let lastTrigger = null;

  function getFocusable(container) {
    return [
      ...container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ),
    ];
  }

  function openModal(id, trigger) {
    const modal = document.getElementById(id);
    if (!modal) return;

    lastTrigger = trigger || document.activeElement;
    activeModal = modal;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';

    const closeBtn = modal.querySelector('[data-close-modal]');
    (closeBtn || modal.querySelector('.modal-dialog'))?.focus();
  }

  function closeModal() {
    if (!activeModal) return;
    activeModal.hidden = true;
    document.body.style.overflow = '';
    activeModal = null;
    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus();
    }
    lastTrigger = null;
  }

  document.querySelectorAll('[data-open-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-open-modal');
      if (targetId) openModal(targetId, btn);
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    backdrop.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', closeModal);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (!activeModal) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }

    if (e.key === 'Tab') {
      const focusables = getFocusable(activeModal);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

// ============================================================================
// 8. Multi-Platform GitHub Release Downloader Modal
// ============================================================================
function initDownloader() {
  const modal = document.getElementById('downloadModal');
  const metaEl = document.getElementById('downloadMeta');
  const recEl = document.getElementById('downloadRecommended');
  const tabsEl = document.getElementById('downloadPlatformTabs');
  const listEl = document.getElementById('downloadAssetList');
  const prevEl = document.getElementById('downloadPreviousList');
  if (!modal || !recEl || !tabsEl || !listEl || !prevEl) return;

  const detected = detectClientPlatform(navigator.userAgent, navigator.platform);
  let activeOs = detected.os;
  let releaseState = null;
  let hasFetchedLive = false;

  function clearEl(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function renderRecommended(latest) {
    clearEl(recEl);
    if (!latest) return;

    const candidates = latest.assetsByPlatform[detected.os] || [];
    const primary = candidates[0] || latest.assets[0];
    if (!primary) return;

    const info = createEl('div', 'dl-hero-info');
    info.appendChild(
      createEl('span', 'dl-detected-pill', `Recommended for ${detected.label}`)
    );
    info.appendChild(createEl('div', 'dl-hero-title', primary.format));
    info.appendChild(
      createEl(
        'div',
        'dl-hero-meta',
        `${latest.tag} · ${primary.name}${primary.sizeLabel ? ` · ${primary.sizeLabel}` : ''}`
      )
    );

    const actions = createEl('div', 'dl-hero-actions');
    const dlBtn = createEl('a', 'btn btn-primary btn-sm', `Download for ${detected.label}`);
    dlBtn.href = primary.url;
    dlBtn.setAttribute('download', '');
    dlBtn.rel = 'noopener noreferrer';
    actions.appendChild(dlBtn);

    if (primary.sha256Url) {
      const sha = createEl('a', 'dl-sha-link', 'SHA-256 checksum');
      sha.href = primary.sha256Url;
      sha.target = '_blank';
      sha.rel = 'noopener noreferrer';
      actions.appendChild(sha);
    }

    recEl.appendChild(info);
    recEl.appendChild(actions);
  }

  function renderAssetList(latest) {
    clearEl(listEl);
    if (!latest) return;

    const items = latest.assetsByPlatform[activeOs] || [];
    if (!items.length) {
      listEl.appendChild(
        createEl(
          'p',
          'dl-subtitle',
          `No ${PLATFORM_META[activeOs]?.label || activeOs} installer found in ${latest.tag}. Check previous versions below.`
        )
      );
      return;
    }

    for (const item of items) {
      const row = createEl('div', 'dl-item');
      const info = createEl('div', 'dl-item-info');
      info.appendChild(createEl('span', 'dl-item-format', item.format));
      info.appendChild(
        createEl(
          'span',
          'dl-item-file',
          `${item.name}${item.sizeLabel ? ` (${item.sizeLabel})` : ''}`
        )
      );

      const actions = createEl('div', 'dl-item-actions');
      if (item.sha256Url) {
        const sha = createEl('a', 'dl-sha-link', 'SHA-256');
        sha.href = item.sha256Url;
        sha.target = '_blank';
        sha.rel = 'noopener noreferrer';
        actions.appendChild(sha);
      }
      const btn = createEl('a', 'btn btn-ghost btn-sm', 'Download');
      btn.href = item.url;
      btn.setAttribute('download', '');
      btn.rel = 'noopener noreferrer';
      actions.appendChild(btn);

      row.appendChild(info);
      row.appendChild(actions);
      listEl.appendChild(row);
    }
  }

  function renderTabs(latest) {
    clearEl(tabsEl);
    for (const os of PLATFORM_ORDER) {
      const meta = PLATFORM_META[os];
      const count = latest?.assetsByPlatform[os]?.length || 0;
      const btn = createEl('button', 'dl-tab', `${meta.label}${count ? ` (${count})` : ''}`);
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(os === activeOs));
      btn.addEventListener('click', () => {
        activeOs = os;
        renderTabs(latest);
        renderAssetList(latest);
      });
      tabsEl.appendChild(btn);
    }
  }

  function renderPrevious(previous) {
    clearEl(prevEl);
    if (!previous.length) {
      prevEl.appendChild(createEl('p', 'dl-subtitle', 'No earlier releases found on GitHub.'));
      return;
    }

    for (const rel of previous) {
      const card = createEl('div', 'dl-prev-card');
      const top = createEl('div', 'dl-prev-top');
      const titleLink = createEl('a', 'dl-prev-title', `${rel.name || rel.tag}`);
      titleLink.href = rel.releaseUrl;
      titleLink.target = '_blank';
      titleLink.rel = 'noopener noreferrer';
      top.appendChild(titleLink);
      top.appendChild(
        createEl('span', 'dl-prev-date', `${rel.tag}${rel.dateLabel ? ` · ${rel.dateLabel}` : ''}`)
      );
      card.appendChild(top);

      const assetsWrap = createEl('div', 'dl-prev-assets');
      for (const asset of rel.assets) {
        const chip = createEl(
          'a',
          'dl-chip',
          `${asset.format}${asset.sizeLabel ? ` · ${asset.sizeLabel}` : ''}`
        );
        chip.href = asset.url;
        chip.setAttribute('download', '');
        chip.rel = 'noopener noreferrer';
        assetsWrap.appendChild(chip);
      }
      card.appendChild(assetsWrap);
      prevEl.appendChild(card);
    }
  }

  function renderAll(data) {
    releaseState = data;
    if (metaEl && data.latest) {
      const datePart = data.latest.dateLabel ? ` · Released ${data.latest.dateLabel}` : '';
      const srcPart = data.source === 'github' ? ' · Synced from GitHub' : '';
      metaEl.textContent = `Latest: ${data.latest.tag}${datePart}${srcPart}`;
    }
    renderRecommended(data.latest);
    renderTabs(data.latest);
    renderAssetList(data.latest);
    renderPrevious(data.previous || []);
  }

  async function ensureReleasesLoaded() {
    if (!releaseState) {
      const initial = await fetchOortyReleases(null);
      renderAll(initial);
    }
    if (!hasFetchedLive) {
      hasFetchedLive = true;
      const live = await fetchOortyReleases();
      if (live.source === 'github') {
        renderAll(live);
      }
    }
  }

  document.querySelectorAll('[data-open-modal="downloadModal"]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      ensureReleasesLoaded();
    });
  });
}

// ============================================================================
// 9. Boot Immediately (Zero External CDN Blocking)
// ============================================================================
function init() {
  const yearEl = document.getElementById('currentYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  initOortyAsciiHeader();
  initMobileNav();
  initSetupExplorer();
  initFaqAccordion();
  initContactForm();
  initModals();
  initDownloader();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
