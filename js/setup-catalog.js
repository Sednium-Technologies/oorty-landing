// Pure catalog and filtering logic for the Sednium Oorty Mode & Provider Setup Explorer.
// Shared between the browser UI and Node unit tests.

export const MODES_CATALOG = {
  quick: {
    id: 'quick',
    label: 'Quick Mode',
    title: 'Fast, concise answers without friction',
    summary:
      'Strips away verbose preamble for rapid everyday lookups, copy edits, summaries, and quick syntax checks.',
    bestFor: 'Rapid Q&A, drafting, summarizing docs, and low-latency daily lookups',
    contextHandling: 'Lightweight thread context with optional file and screenshot attachments',
    privacyPath: 'Direct from your device to your chosen provider—or 100% offline locally',
    defaultProvider: 'gemini',
    providers: ['gemini', 'groq', 'openai', 'anthropic', 'ollama', 'openrouter'],
  },
  thinking: {
    id: 'thinking',
    label: 'Thinking Mode',
    title: 'Structured, deliberate reasoning for complex problems',
    summary:
      'Pairs reasoning-capable models with step-by-step analysis prompts for architecture decisions, debugging trade-offs, and research synthesis.',
    bestFor: 'System design, root-cause debugging, long-document review, and research',
    contextHandling: 'Extended context window with multi-file attachments and custom system rules',
    privacyPath: 'Keys and Markdown chat vaults remain strictly on your device',
    defaultProvider: 'anthropic',
    providers: ['anthropic', 'gemini', 'openai', 'xai', 'nvidia', 'ollama', 'huggingface'],
  },
  coding: {
    id: 'coding',
    label: 'Coding Mode',
    title: 'Focused software engineering without boilerplate drift',
    summary:
      'Configures Oorty for clean diffs, architectural consistency, and repository conventions—save your stack rules once as a reusable preset.',
    bestFor: 'Refactoring, writing tests, API design, and reviewing unfamiliar repositories',
    contextHandling: 'Attach source files, specs, and UI screenshots with custom repo instructions',
    privacyPath: 'Zero server relay; use local Ollama or GGUF models for air-gapped repositories',
    defaultProvider: 'ollama',
    providers: ['ollama', 'anthropic', 'openai', 'gemini', 'groq', 'openrouter', 'huggingface'],
  },
  rosette: {
    id: 'rosette',
    label: 'Rosette Multi-Agent',
    title: 'Coordinated multi-model routing and automatic failover',
    summary:
      'Connect your Sednium Rosette Gateway key to combine strengths across up to five models with leader election, peer review, and provider failover.',
    bestFor: 'High-stakes reviews, comparing model perspectives, and resilient production workflows',
    contextHandling: 'Shared prompt context routed dynamically across your configured model roster',
    privacyPath: 'Authenticated with your own Rosette key; zero platform markup on underlying providers',
    defaultProvider: 'rosette',
    providers: ['rosette', 'gemini', 'anthropic', 'openai', 'openrouter', 'ollama'],
  },
};

export const PROVIDERS_CATALOG = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    runtime: 'cloud',
    runtimeLabel: 'Cloud BYOK',
    connectionType: 'Direct API Key',
    privacyBoundary: 'Device to Google AI directly',
    setupNote:
      'Paste your Google AI Studio API key in Oorty Settings. Supports fast Flash models for Quick Mode and long-context Pro models for deep analysis.',
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    runtime: 'cloud',
    runtimeLabel: 'Cloud BYOK',
    connectionType: 'Direct API Key',
    privacyBoundary: 'Device to OpenAI directly',
    setupNote:
      'Add your OpenAI API key locally in Oorty. Switch models mid-thread without paying a second subscription or losing conversation history.',
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic',
    runtime: 'cloud',
    runtimeLabel: 'Cloud BYOK',
    connectionType: 'Direct API Key',
    privacyBoundary: 'Device to Anthropic directly',
    setupNote:
      'Connect your Anthropic API key for strong coding, architectural review, and nuanced long-form technical writing.',
  },
  xai: {
    id: 'xai',
    name: 'xAI',
    runtime: 'cloud',
    runtimeLabel: 'Cloud BYOK',
    connectionType: 'Direct API Key',
    privacyBoundary: 'Device to xAI directly',
    setupNote:
      'Drop in your xAI key to access Grok models alongside your other cloud and local endpoints inside the same workspace.',
  },
  groq: {
    id: 'groq',
    name: 'Groq',
    runtime: 'cloud',
    runtimeLabel: 'Cloud BYOK',
    connectionType: 'Direct API Key',
    privacyBoundary: 'Device to Groq directly',
    setupNote:
      'Ideal for Quick Mode and rapid iteration—paste your Groq key for near-instant token generation on open-weight models.',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    runtime: 'cloud',
    runtimeLabel: 'Cloud BYOK',
    connectionType: 'Direct API Key',
    privacyBoundary: 'Device to OpenRouter directly',
    setupNote:
      'Use a single OpenRouter key to unlock hundreds of frontier and open-weight models without managing separate provider accounts.',
  },
  nvidia: {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    runtime: 'cloud',
    runtimeLabel: 'Cloud BYOK',
    connectionType: 'Direct API Key',
    privacyBoundary: 'Device to NVIDIA NIM directly',
    setupNote:
      'Connect your NVIDIA NIM endpoint key to run enterprise-hosted open models with consistent throughput.',
  },
  ollama: {
    id: 'ollama',
    name: 'Ollama & LM Studio',
    runtime: 'local',
    runtimeLabel: 'Local / Offline',
    connectionType: 'Localhost Endpoint',
    privacyBoundary: '100% Offline on your machine',
    setupNote:
      'Point Oorty at your local Ollama or LM Studio port (e.g. localhost:11434). Zero API keys, zero cloud requests, and zero per-token fees.',
  },
  huggingface: {
    id: 'huggingface',
    name: 'Hugging Face & GGUF',
    runtime: 'local',
    runtimeLabel: 'Local / Offline',
    connectionType: 'On-Device Weights',
    privacyBoundary: '100% Offline on your hardware',
    setupNote:
      'Pull and cache compatible GGUF or LiteRT open-weight models from Hugging Face to run private inference right on your laptop or mobile device.',
  },
  rosette: {
    id: 'rosette',
    name: 'Sednium Rosette',
    runtime: 'cloud',
    runtimeLabel: 'Multi-Agent Gateway',
    connectionType: 'Rosette Gateway Key',
    privacyBoundary: 'Orchestrated across your configured providers',
    setupNote:
      'Enter your Sednium Rosette Gateway key to route prompts across up to 5 models with automatic failover waterfalls and consensus review.',
  },
};

/**
 * Returns the compatible provider objects for a given mode and runtime filter ('all' | 'cloud' | 'local').
 */
export function getProvidersForMode(modeId, runtimeFilter = 'all') {
  const mode = MODES_CATALOG[modeId] || MODES_CATALOG.quick;
  const list = mode.providers
    .map((id) => PROVIDERS_CATALOG[id])
    .filter(Boolean);

  if (runtimeFilter === 'cloud' || runtimeFilter === 'local') {
    return list.filter((p) => p.runtime === runtimeFilter);
  }
  return list;
}

/**
 * Resolves the active provider for a mode + runtime filter, keeping the current selection
 * if it remains valid, otherwise selecting the mode's default or first available provider.
 */
export function resolveSelectedProvider(modeId, runtimeFilter = 'all', currentProviderId = null) {
  const mode = MODES_CATALOG[modeId] || MODES_CATALOG.quick;
  const candidates = getProvidersForMode(mode.id, runtimeFilter);
  if (!candidates.length) return null;

  if (currentProviderId && candidates.some((p) => p.id === currentProviderId)) {
    return candidates.find((p) => p.id === currentProviderId);
  }
  if (candidates.some((p) => p.id === mode.defaultProvider)) {
    return candidates.find((p) => p.id === mode.defaultProvider);
  }
  return candidates[0];
}
