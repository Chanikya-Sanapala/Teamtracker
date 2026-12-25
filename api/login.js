/**
 * POST /api/login
 *
 * RECONSTRUCTED SERVERLESS FUNCTION
 * The original server-side source code on Vercel is private and not publicly served.
 * This implementation matches the exact request/response contract expected by public/js/17-auth-session.js:
 *   Request:  { username: string, password: string }
 *   Response: { success: true, username, display_name, role }
 *          or { success: false, error: string }
 *
 * Configure users via either:
 *   1. APP_USERS_JSON env var: [{"username":"admin","password_sha256":"...","display_name":"Admin","role":"admin"}]
 *      (or plain "password" field for local testing only)
 *   2. Supabase table `app_users` (requires SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)
 */

const crypto = require('crypto');

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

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

function verifyPassword(user, providedPassword) {
  if (user.password_sha256) {
    return safeEqual(user.password_sha256.toLowerCase(), sha256Hex(providedPassword).toLowerCase());
  }
  if (user.password_hash && user.password_hash.startsWith('scrypt:')) {
    const [, salt, hash] = user.password_hash.split(':');
    if (!salt || !hash) return false;
    const derived = crypto.scryptSync(providedPassword, salt, 64).toString('hex');
    return safeEqual(hash.toLowerCase(), derived.toLowerCase());
  }
  if (typeof user.password === 'string') {
    return safeEqual(user.password, providedPassword);
  }
  return false;
}

async function lookupUser(username) {
  // Option 1: Environment variable JSON list
  if (process.env.APP_USERS_JSON) {
    const list = JSON.parse(process.env.APP_USERS_JSON);
    if (!Array.isArray(list)) throw new Error('APP_USERS_JSON must be a JSON array');
    return list.find((u) => String(u.username || '').toLowerCase() === username.toLowerCase()) || null;
  }

  // Option 2: Supabase `app_users` table (server-side only via service role key)
  const sbUrl = process.env.SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (sbUrl && sbKey) {
    const url = `${sbUrl.replace(/\/$/, '')}/rest/v1/app_users?username=eq.${encodeURIComponent(username)}&limit=1`;
    const resp = await fetch(url, {
      headers: {
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`,
      },
    });
    if (!resp.ok) {
      throw new Error(`Supabase auth lookup failed (${resp.status})`);
    }
    const rows = await resp.json();
    return rows[0] || null;
  }

  return '__UNCONFIGURED__';
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const body = await readJsonBody(req);
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username and password are required.' });
    }

    const user = await lookupUser(username);
    if (user === '__UNCONFIGURED__') {
      return res.status(500).json({
        success: false,
        error: 'Auth backend not configured. Set APP_USERS_JSON or SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.',
      });
    }

    if (!user || !verifyPassword(user, password)) {
      return res.status(401).json({ success: false, error: 'Invalid username or password.' });
    }

    return res.status(200).json({
      success: true,
      username: user.username,
      display_name: user.display_name || user.username,
      role: user.role || 'member',
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message || 'Authentication error' });
  }
};
