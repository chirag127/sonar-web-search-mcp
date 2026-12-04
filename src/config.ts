export const DEFAULT_PROXY_BASE_URL = 'http://127.0.0.1:8787';
export const DEFAULT_SEARCH_MODEL = 'sonar-pro';
export const DEFAULT_RESEARCH_MODEL = 'sonar-pro';
export const DEFAULT_FACT_CHECK_MODEL = 'sonar';
export const DEFAULT_TIMEOUT_MS = 90_000;
export const DEFAULT_RESEARCH_TIMEOUT_MS = 180_000;
export const DEFAULT_MAX_TOKENS = 2048;
export const DEFAULT_RESEARCH_MAX_TOKENS = 4096;

export interface SonarConfig {
  baseUrl: string;
  apiKey: string;
  searchModel: string;
  researchModel: string;
  factCheckModel: string;
  timeoutMs: number;
  researchTimeoutMs: number;
  defaultMaxTokens: number;
  researchMaxTokens: number;
}

export function normalizeProxyBaseUrl(rawUrl?: string): string {
  const input = String(rawUrl || DEFAULT_PROXY_BASE_URL).trim();
  if (!input) return DEFAULT_PROXY_BASE_URL;
  const withoutTrailingSlash = input.replace(/\/+$/, '');
  return withoutTrailingSlash.replace(/\/v1$/i, '') || DEFAULT_PROXY_BASE_URL;
}

function parsePositiveInt(value: string | undefined | null, fallback: number): number {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadConfig(env: Record<string, string | undefined> = process.env): SonarConfig {
  return {
    baseUrl: normalizeProxyBaseUrl(
      env.WEB_SEARCH_BASE_URL || env.SAP_PROXY_BASE_URL || env.OPENAI_BASE_URL || DEFAULT_PROXY_BASE_URL,
    ),
    apiKey: String(env.WEB_SEARCH_API_KEY || env.SAP_PROXY_API_KEY || env.OPENAI_API_KEY || '').trim(),
    searchModel: DEFAULT_SEARCH_MODEL,
    researchModel: DEFAULT_RESEARCH_MODEL,
    factCheckModel: DEFAULT_SEARCH_MODEL,
    timeoutMs: parsePositiveInt(env.WEB_SEARCH_TIMEOUT_MS || env.SONAR_TIMEOUT_MS, DEFAULT_TIMEOUT_MS),
    researchTimeoutMs: parsePositiveInt(env.WEB_SEARCH_RESEARCH_TIMEOUT_MS || env.SONAR_RESEARCH_TIMEOUT_MS, DEFAULT_RESEARCH_TIMEOUT_MS),
    defaultMaxTokens: parsePositiveInt(env.WEB_SEARCH_MAX_TOKENS || env.SONAR_MAX_TOKENS, DEFAULT_MAX_TOKENS),
    researchMaxTokens: parsePositiveInt(env.WEB_SEARCH_RESEARCH_MAX_TOKENS || env.SONAR_RESEARCH_MAX_TOKENS, DEFAULT_RESEARCH_MAX_TOKENS),
  };
}
