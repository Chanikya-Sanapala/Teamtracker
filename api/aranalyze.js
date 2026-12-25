/**
 * POST /api/aranalyze
 *
 * RECONSTRUCTED SERVERLESS FUNCTION
 * The original server-side source code on Vercel is private and not publicly served.
 * Matches the exact contract called by:
 *   - public/js/03-kpi-metrics.js     (Smart Assist)
 *   - public/js/10-issue-tracker.js   (Smart Assist)
 *   - public/js/14-ar-analysis-hub.js (AR Analysis Hub & Consolidated Denial Intelligence)
 *   - public/js/16-practice-audit.js  (Practice Audit AI)
 *
 *   Request:  { system?: string, message: string, model?: string }
 *   Response: { text: string }  or  { error: string }
 *
 * Supports:
 *   - Anthropic API via ANTHROPIC_API_KEY (default model: claude-sonnet-4-20250514)
 *   - OpenAI-compatible API via OPENAI_API_KEY (optional fallback; OPENAI_BASE_URL configurable)
 */

function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

async function callAnthropic({ system, message, model }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const targetModel = model || process.env.AI_MODEL || 'claude-sonnet-4-20250514';

  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: targetModel,
      max_tokens: Number(process.env.AI_MAX_TOKENS || 4096),
      system: system || undefined,
      messages: [{ role: 'user', content: message }],
    }),
  });

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error((data.error && data.error.message) || `Upstream AI error (${resp.status})`);
  }

  const text = Array.isArray(data.content)
    ? data.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim()
    : '';
  return text;
}

async function callOpenAI({ system, message, model }) {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const targetModel = model || process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const messages = [];
  if (system) messages.push({ role: 'system', content: system });
  messages.push({ role: 'user', content: message });

  const resp = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: targetModel,
      messages,
      max_tokens: Number(process.env.AI_MAX_TOKENS || 4096),
    }),
  });

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error((data.error && data.error.message) || `Upstream AI error (${resp.status})`);
  }

  return (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = await readJsonBody(req);
    const message = String(body.message || '').trim();
    const system = typeof body.system === 'string' ? body.system : '';
    const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : undefined;

    if (!message) {
      return res.status(400).json({ error: 'Missing required field: message' });
    }

    let text = '';
    if (process.env.ANTHROPIC_API_KEY) {
      text = await callAnthropic({ system, message, model });
    } else if (process.env.OPENAI_API_KEY) {
      text = await callOpenAI({ system, message, model });
    } else {
      return res.status(500).json({
        error: 'AI provider not configured. Set ANTHROPIC_API_KEY or OPENAI_API_KEY in environment variables.',
      });
    }

    return res.status(200).json({ text });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Analysis request failed' });
  }
};
