/**
 * POST /api/goals-ai-assist
 *
 * RECONSTRUCTED SERVERLESS FUNCTION
 * The original server-side source code on Vercel is private and not publicly served.
 * Matches the exact contract called by public/js/19-my-goals.js:
 *   Request:  snapshot.ai_payload
 *   Response: { recommendations: string, text: string }
 */

const arAnalyze = require('./aranalyze');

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

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const payload = await readJsonBody(req);
    const system = [
      'You are an internal performance coaching assistant for a medical billing (RCM) team.',
      'Given a team member\'s monthly goals snapshot, return a concise, prioritized action plan ordered by score impact.',
      'Use **bold** headings and short bullet points. Focus strictly on actionable steps to lift the rating before month-end.',
      'Do not name or hint at the underlying AI provider or model.',
    ].join(' ');

    const message = `Analyze this monthly goals snapshot and provide concrete gap-closing recommendations:\n\n${JSON.stringify(payload, null, 2)}`;

    // Delegate through the same provider adapter used by /api/aranalyze
    const fakeReq = { method: 'POST', body: { system, message }, on: req.on.bind(req) };
    let statusCode = 200;
    let outBody = null;
    const fakeRes = {
      setHeader() {},
      status(code) { statusCode = code; return this; },
      json(data) { outBody = data; return this; },
    };

    await arAnalyze(fakeReq, fakeRes);
    if (statusCode >= 400) {
      return res.status(statusCode).json(outBody || { error: 'AI assist error' });
    }

    const text = (outBody && outBody.text) || '';
    return res.status(200).json({ recommendations: text, text });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Goals AI assist failed' });
  }
};
