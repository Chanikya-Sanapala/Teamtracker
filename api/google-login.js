/**
 * POST /api/google-login
 *
 * Verifies a Google Identity Services ID token server-side and strictly enforces
 * company email domain (default: @infinx.com).
 *
 * Env vars:
 *   GOOGLE_CLIENT_ID      — OAuth 2.0 Web Client ID from Google Cloud Console
 *   ALLOWED_EMAIL_DOMAIN  — Allowed email domain (defaults to "infinx.com")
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

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const allowedDomain = (process.env.ALLOWED_EMAIL_DOMAIN || 'infinx.com')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');

  if (!clientId) {
    return res.status(500).json({
      success: false,
      error: 'Google login is not configured yet. Set GOOGLE_CLIENT_ID in .env / Vercel environment variables.',
    });
  }

  try {
    const body = await readJsonBody(req);
    const credential = String(body.credential || '').trim();
    if (!credential) {
      return res.status(400).json({ success: false, error: 'Missing Google credential token.' });
    }

    // Verify token directly with Google's tokeninfo endpoint (no extra dependencies)
    const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;
    const verifyResp = await fetch(verifyUrl);
    if (!verifyResp.ok) {
      return res.status(401).json({ success: false, error: 'Invalid or expired Google sign-in token.' });
    }

    const payload = await verifyResp.json();

    // Check audience matches our OAuth Client ID
    if (payload.aud !== clientId) {
      return res.status(401).json({ success: false, error: 'Google token audience mismatch.' });
    }

    // Check email is verified
    const emailVerified = payload.email_verified === true || payload.email_verified === 'true';
    const email = String(payload.email || '').trim().toLowerCase();
    if (!email || !emailVerified) {
      return res.status(403).json({ success: false, error: 'A verified Google email address is required.' });
    }

    // STRICT company domain check (only @infinx.com)
    const suffix = `@${allowedDomain}`;
    if (!email.endsWith(suffix)) {
      return res.status(403).json({
        success: false,
        error: `Access restricted. Please sign in with your @${allowedDomain} company email address.`,
      });
    }

    // Check if email is registered by a Team Lead in Supabase `employees` table
    // (unless listed in optional ADMIN_EMAILS env var for bootstrapping)
    const adminEmails = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const isAdminEmail = adminEmails.includes(email);

    let empRecord = null;
    const sbUrl = (process.env.SUPABASE_URL || '').replace(/\/rest\/v1\/?$/i, '').replace(/\/$/, '');
    const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';
    if (sbUrl && sbKey && !isAdminEmail) {
      try {
        const empResp = await fetch(
          `${sbUrl}/rest/v1/employees?email=eq.${encodeURIComponent(email)}&select=id,name,email,role&limit=1`,
          { headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` } }
        );
        if (empResp.ok) {
          const rows = await empResp.json();
          if (Array.isArray(rows) && rows.length > 0) {
            empRecord = rows[0];
          } else {
            return res.status(403).json({
              success: false,
              error: 'Access denied. Your email is not registered by a Team Lead.',
            });
          }
        }
      } catch (_e) {
        // If Supabase lookup fails due to missing email column, fall back gracefully
      }
    }

    return res.status(200).json({
      success: true,
      username: email,
      email,
      display_name: (empRecord && empRecord.name) || payload.name || email.split('@')[0],
      role: (empRecord && empRecord.role) || (isAdminEmail ? 'Team Lead' : 'Associate'),
      employee_name: empRecord ? empRecord.name : null,
      auth_provider: 'google',
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message || 'Google authentication failed.' });
  }
};
