/**
 * Citation and verdict extraction utilities across Perplexity, OpenAI/OpenRouter
 * `url_citation` annotations, Gemini `groundingMetadata`, and inline/reference URLs.
 */

const VALID_VERDICTS = new Set(['supported', 'contradicted', 'mixed', 'unverified']);

function cleanUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  let url = rawUrl.trim();
  while (/[).,;!?\]'">]$/.test(url)) {
    if (url.endsWith(')') && /\([^)]*\)$/.test(url)) break;
    url = url.slice(0, -1);
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function addSource(map, urlCandidate, metadata = {}) {
  const url = cleanUrl(urlCandidate);
  if (!url) return;
  const existing = map.get(url);
  if (!existing) {
    map.set(url, {
      url,
      ...(metadata.title ? { title: String(metadata.title).trim() } : {}),
      ...(metadata.snippet ? { snippet: String(metadata.snippet).trim() } : {}),
      ...(metadata.date ? { date: String(metadata.date).trim() } : {}),
    });
    return;
  }
  if (!existing.title && metadata.title) existing.title = String(metadata.title).trim();
  if (!existing.snippet && metadata.snippet) existing.snippet = String(metadata.snippet).trim();
  if (!existing.date && metadata.date) existing.date = String(metadata.date).trim();
}

function collectStructuredCitations(payload, map) {
  const choice = payload?.choices?.[0] || {};
  const message = choice?.message || {};

  // 1. Perplexity-style citations and search_results
  const citationLists = [payload?.citations, message?.citations, payload?.search_results, message?.search_results];
  for (const list of citationLists) {
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      if (typeof entry === 'string') {
        addSource(map, entry);
      } else if (entry && typeof entry === 'object') {
        addSource(map, entry.url || entry.link || entry.href || entry.uri, {
          title: entry.title || entry.name,
          snippet: entry.snippet || entry.content,
          date: entry.date || entry.published_at,
        });
      }
    }
  }

  // 2. OpenAI Chat Completions & OpenRouter `url_citation` annotations
  for (const anns of [message.annotations, choice.annotations, payload?.annotations]) {
    if (!Array.isArray(anns)) continue;
    for (const ann of anns) {
      const citation = ann?.url_citation || ann;
      if (citation?.url) {
        addSource(map, citation.url, {
          title: citation.title,
          snippet: citation.content || citation.snippet,
        });
      }
    }
  }

  // 3. Gemini-style `groundingMetadata.groundingChunks` (OpenAI-compat gateways)
  const grounding = [
    payload?.groundingMetadata,
    choice?.groundingMetadata,
    message?.groundingMetadata,
    payload?.candidates?.[0]?.groundingMetadata,
  ];
  for (const gm of grounding) {
    if (!Array.isArray(gm?.groundingChunks)) continue;
    for (const chunk of gm.groundingChunks) {
      const web = chunk?.web || chunk?.retrievedContext;
      if (web?.uri) {
        addSource(map, web.uri, { title: web.title });
      }
    }
  }
}

/**
 * Extract, deduplicate, and order cited HTTP(S) sources from a completion payload and its text.
 */
export function extractSources(payload, text = '') {
  const sources = new Map();
  collectStructuredCitations(payload, sources);

  const body = String(text || '');
  // Reference-style definitions: [1]: https://example.com "Title"
  const refDefRegex = /^\s*\[[^\]]+\]:\s*(https?:\/\/\S+)(?:\s+["'(]([^"')]+)["')])?/gm;
  for (const match of body.matchAll(refDefRegex)) {
    addSource(sources, match[1], { title: match[2] });
  }

  // Inline Markdown links: [title](https://example.com)
  const mdLinkRegex = /\[([^\]\r\n]{1,200})\]\((https?:\/\/[^\s)]+)\)/g;
  for (const match of body.matchAll(mdLinkRegex)) {
    const label = match[1].trim();
    const looksNumericOnly = /^\d+$/.test(label);
    addSource(sources, match[2], looksNumericOnly ? {} : { title: label });
  }

  // Bare URLs remaining in prose or footnotes
  const bareUrlRegex = /https?:\/\/[^\s<>()[\]"'`]+/g;
  for (const match of body.matchAll(bareUrlRegex)) {
    addSource(sources, match[0]);
  }

  // Provider citation positions are the identifiers used in answer markers.
  // Keep duplicate slots and gaps from invalid entries; compacting either would
  // silently associate later [n] markers with the wrong URL.
  const message = payload?.choices?.[0]?.message;
  const citations = Array.isArray(payload?.citations) ? payload.citations : message?.citations;
  if (Array.isArray(citations) && citations.length) {
    const indexed = [];
    const represented = new Set();
    for (const [position, entry] of citations.entries()) {
      const url = cleanUrl(typeof entry === 'string' ? entry : entry?.url || entry?.link || entry?.href || entry?.uri);
      if (!url) continue;
      represented.add(url);
      indexed.push({ index: position + 1, ...sources.get(url) });
    }
    let nextIndex = citations.length + 1;
    for (const entry of sources.values()) {
      if (!represented.has(entry.url)) indexed.push({ index: nextIndex++, ...entry });
    }
    return indexed;
  }
  return [...sources.values()].map((entry, idx) => ({ index: idx + 1, ...entry }));
}

/**
 * Normalize a fact-check verdict token returned in model text.
 */
export function extractVerdict(text) {
  const match = String(text || '').match(
    /(?:^|\n)\s*(?:\*\*|__)?verdict\s*[:\-]\s*(?:\*\*|__)?\s*([a-z_-]+)|(?:^|\n)\s*(?:\*\*|__)verdict(?:\*\*|__)\s*[:\-]\s*(?:\*\*|__)?([a-z_-]+)/i,
  );
  const raw = match?.[1] || match?.[2];
  if (raw) {
    const candidate = raw.toLowerCase();
    if (VALID_VERDICTS.has(candidate)) return candidate;
  }
  return 'unverified';
}
