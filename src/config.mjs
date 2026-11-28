/**
 * Environment-driven runtime configuration for the Sonar Web Search MCP server.
 */

export const DEFAULT_PROXY_BASE_URL = 'http://127.0.0.1:8787';
export const DEFAULT_SEARCH_MODEL = 'sonar-pro';
export const DEFAULT_RESEARCH_MODEL = 'sonar-deep-research';
export const DEFAULT_FACT_CHECK_MODEL = 'sonar';
export const DEFAULT_TIMEOUT_MS = 90_000;
export const DEFAULT_RESEARCH_TIMEOUT_MS = 180_000;
export const DEFAULT_MAX_TOKENS = 2048;
export const DEFAULT_RESEARCH_MAX_TOKENS = 4096;

/**
 * Strip trailing slashes and an optional trailing `/v1` segment so callers
 * can set either `http://127.0.0.1:8787` or `http://127.0.0.1:8787/v1`.
 */
export function normalizeProxyBaseUrl(rawUrl) {
  const input = String(rawUrl || DEFAULT_PROXY_BASE_URL).trim();
  if (!input) return DEFAULT_PROXY_BASE_URL;
  const withoutTrailingSlash = input.replace(/\/+$/, '');
  return withoutTrailingSlash.replace(/\/v1$/i, '') || DEFAULT_PROXY_BASE_URL;
}

function parsePositiveInt(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Resolve runtime configuration from process environment or overrides.
 */
export function loadConfig(env = process.env) {
  return {
    baseUrl: normalizeProxyBaseUrl(env.SAP_PROXY_BASE_URL || env.OPENAI_BASE_URL || DEFAULT_PROXY_BASE_URL),
    apiKey: String(env.SAP_PROXY_API_KEY || env.OPENAI_API_KEY || '').trim(),
    searchModel: String(env.SONAR_SEARCH_MODEL || DEFAULT_SEARCH_MODEL).trim() || DEFAULT_SEARCH_MODEL,
    researchModel: String(env.SONAR_RESEARCH_MODEL || DEFAULT_RESEARCH_MODEL).trim() || DEFAULT_RESEARCH_MODEL,
    factCheckModel: String(env.SONAR_FACT_CHECK_MODEL || DEFAULT_FACT_CHECK_MODEL).trim() || DEFAULT_FACT_CHECK_MODEL,
    timeoutMs: parsePositiveInt(env.SONAR_TIMEOUT_MS, DEFAULT_TIMEOUT_MS),
    researchTimeoutMs: parsePositiveInt(env.SONAR_RESEARCH_TIMEOUT_MS, DEFAULT_RESEARCH_TIMEOUT_MS),
    defaultMaxTokens: parsePositiveInt(env.SONAR_MAX_TOKENS, DEFAULT_MAX_TOKENS),
    researchMaxTokens: parsePositiveInt(env.SONAR_RESEARCH_MAX_TOKENS, DEFAULT_RESEARCH_MAX_TOKENS),
  };
}
