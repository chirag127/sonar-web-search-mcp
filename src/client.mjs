/**
 * OpenAI-compatible client targeting sap-aic-openai-proxy's Sonar deployments.
 */

import { extractSources, extractVerdict } from './citations.mjs';

const RECENCY_LABELS = {
  hour: 'the past hour',
  day: 'the past 24 hours',
  week: 'the past 7 days',
  month: 'the past 30 days',
  year: 'the past 12 months',
};

function normalizeDomains(domains) {
  if (!Array.isArray(domains)) return [];
  return [...new Set(
    domains
      .map((d) => String(d || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\.$/, ''))
      .filter(Boolean),
  )];
}

function buildFilterDirective({ recency, includeDomains, excludeDomains }) {
  const rules = [];
  if (recency && RECENCY_LABELS[recency]) {
    rules.push(`Prioritize information published or updated within ${RECENCY_LABELS[recency]}.`);
  }
  const allowed = normalizeDomains(includeDomains);
  if (allowed.length) {
    rules.push(`Restrict web research to these domains (or directly authoritative primary subdomains): ${allowed.join(', ')}.`);
  }
  const blocked = normalizeDomains(excludeDomains);
  if (blocked.length) {
    rules.push(`Exclude and do not cite these domains: ${blocked.join(', ')}.`);
  }
  return rules;
}

/**
 * Construct chat completion messages for a Sonar search, deep research, or fact-check request.
 */
export function buildSonarMessages(mode, params) {
  const filterRules = buildFilterDirective({
    recency: params.recency,
    includeDomains: params.include_domains,
    excludeDomains: params.exclude_domains,
  });

  if (mode === 'research') {
    const depthInstruction = params.depth === 'comprehensive'
      ? 'Produce an exhaustive, structured multi-section research synthesis comparing primary sources, numbers, caveats, and disagreements.'
      : 'Produce a structured, evidence-backed research summary highlighting key findings, trade-offs, and verified facts.';
    return {
      system: [
        'You are a live web research assistant powered by Perplexity Sonar Deep Research.',
        depthInstruction,
        'Cite every factual claim with inline numbered markers like [1], [2] and finish with a "## Sources" section listing each source as "- [n] Page Title — https://full-exact-url". Never invent or guess URLs.',
        ...filterRules,
      ].join(' '),
      user: params.query,
    };
  }

  if (mode === 'fact_check') {
    const contextBlock = params.context ? `\n\nContext / background:\n${params.context}` : '';
    return {
      system: [
        'You are a live web fact-checker powered by Perplexity Sonar.',
        'Begin your response with an exact header line `Verdict: supported`, `Verdict: contradicted`, `Verdict: mixed`, or `Verdict: unverified`.',
        'Follow with concise evidence checking primary documentation or authoritative reporting, inline citations [1], [2], and a "## Sources" section listing "- [n] Page Title — https://full-exact-url". Never fabricate sources or facts.',
        ...filterRules,
      ].join(' '),
      user: `Verify the following claim against current web sources:\n${params.claim}${contextBlock}`,
    };
  }

  // Default: sonar_search
  const focus = params.focus || 'detailed';
  let styleInstruction = 'Provide a clear, up-to-date, well-structured answer grounded in live search results with inline citations [1], [2].';
  if (focus === 'concise') {
    styleInstruction = 'Provide a concise, high-signal answer (3–6 tight bullet points or 1–2 short paragraphs) with inline citations [1], [2].';
  } else if (focus === 'sources_only') {
    styleInstruction = 'Return only a compact numbered list of the most authoritative matching sources with one-sentence factual summaries of what each source establishes.';
  }

  return {
    system: [
      'You are a live web search engine powered by Perplexity Sonar Pro.',
      styleInstruction,
      'Always finish with a "## Sources" section listing each referenced page as "- [n] Page Title — https://full-exact-url". Never fabricate URLs.',
      ...filterRules,
    ].join(' '),
    user: params.query,
  };
}

function summarizeUsage(rawUsage) {
  if (!rawUsage || typeof rawUsage !== 'object') return undefined;
  return {
    prompt_tokens: rawUsage.prompt_tokens ?? rawUsage.input_tokens ?? 0,
    completion_tokens: rawUsage.completion_tokens ?? rawUsage.output_tokens ?? 0,
    total_tokens: rawUsage.total_tokens ?? ((rawUsage.prompt_tokens ?? 0) + (rawUsage.completion_tokens ?? 0)),
  };
}

/**
 * Format an MCP tool response string with clean Sources footer when needed.
 */
export function formatMarkdownResult({ heading, answer, sources, model, usage, verdict }) {
  const sections = [];
  if (heading) sections.push(heading);
  sections.push(answer.trim());

  const hasSourcesSection = /(?:^|\n)#{1,3}\s+sources\b/i.test(answer);
  if (sources.length && !hasSourcesSection) {
    const lines = sources.map((s) => `- [${s.index}] ${s.title ? `${s.title} — ` : ''}${s.url}`);
    sections.push(`## Sources\n${lines.join('\n')}`);
  }

  const metaParts = [`model: ${model}`];
  if (verdict) metaParts.push(`verdict: ${verdict}`);
  if (usage) metaParts.push(`tokens: ${usage.total_tokens} (in ${usage.prompt_tokens}, out ${usage.completion_tokens})`);
  sections.push(`---\n_${metaParts.join(' · ')}_`);
  return sections.join('\n\n');
}

/**
 * Create a client backed by `sap-aic-openai-proxy` `/v1/chat/completions`.
 */
export function createSonarClient(config, { fetchImpl = fetch } = {}) {
  async function chatCompletion({ model, system, user, maxTokens, temperature, timeoutMs, signal }) {
    const headers = {
      'content-type': 'application/json',
      accept: 'application/json',
    };
    if (config.apiKey) {
      headers.authorization = `Bearer ${config.apiKey}`;
    }

    const body = {
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      stream: false,
      ...(maxTokens !== undefined ? { max_tokens: maxTokens } : {}),
      ...(temperature !== undefined ? { temperature } : {}),
    };

    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

    let response;
    try {
      response = await fetchImpl(`${config.baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: combinedSignal,
      });
    } catch (error) {
      const reason = error?.name === 'TimeoutError'
        ? `Timed out after ${timeoutMs}ms waiting for ${model} at ${config.baseUrl}`
        : `Failed to reach sap-aic-openai-proxy at ${config.baseUrl}: ${error?.message || error}`;
      throw new Error(reason, { cause: error });
    }

    const rawText = await response.text();
    let payload;
    try {
      payload = rawText ? JSON.parse(rawText) : {};
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const upstreamMsg = payload?.error?.message || rawText.slice(0, 400) || response.statusText;
      throw new Error(`Proxy HTTP ${response.status} for ${model}: ${upstreamMsg}`);
    }

    if (!payload || typeof payload !== 'object') {
      throw new Error(`Proxy returned non-JSON response for ${model}`);
    }

    const choice = payload.choices?.[0];
    const content = typeof choice?.message?.content === 'string' ? choice.message.content.trim() : '';
    if (!content) {
      throw new Error(`Proxy returned an empty response for ${model}`);
    }

    const sources = extractSources(payload, content);
    const usage = summarizeUsage(payload.usage);
    return {
      model: payload.model || model,
      answer: content,
      reasoning: typeof choice?.message?.reasoning_content === 'string' ? choice.message.reasoning_content : '',
      sources,
      usage,
    };
  }

  return {
    async search(params, options = {}) {
      const { system, user } = buildSonarMessages('search', params);
      return chatCompletion({
        model: config.searchModel,
        system,
        user,
        maxTokens: params.max_tokens ?? config.defaultMaxTokens,
        temperature: params.temperature ?? 0.2,
        timeoutMs: config.timeoutMs,
        signal: options.signal,
      });
    },

    async research(params, options = {}) {
      const { system, user } = buildSonarMessages('research', params);
      return chatCompletion({
        model: config.researchModel,
        system,
        user,
        maxTokens: params.max_tokens ?? config.researchMaxTokens,
        temperature: params.temperature ?? 0.2,
        timeoutMs: config.researchTimeoutMs,
        signal: options.signal,
      });
    },

    async factCheck(params, options = {}) {
      const { system, user } = buildSonarMessages('fact_check', params);
      const result = await chatCompletion({
        model: config.factCheckModel,
        system,
        user,
        maxTokens: params.max_tokens ?? 1024,
        temperature: 0.1,
        timeoutMs: config.timeoutMs,
        signal: options.signal,
      });
      return {
        ...result,
        verdict: extractVerdict(result.answer),
      };
    },
  };
}
