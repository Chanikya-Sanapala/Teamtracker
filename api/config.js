/**
 * GET /api/config
 *
 * Exposes ONLY public client-side Supabase configuration from environment variables
 * so no project URL or API key needs to be hardcoded in public/js/ or committed to Git.
 *
 * NEVER expose SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY, or APP_USERS_JSON here.
 */

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const url = (process.env.SUPABASE_URL || '').replace(/\/rest\/v1\/?$/i, '').replace(/\/$/, '');
  const anonKey = process.env.SUPABASE_ANON_KEY || '';
  const googleClientId = process.env.GOOGLE_CLIENT_ID || '';
  const allowedEmailDomain = (process.env.ALLOWED_EMAIL_DOMAIN || 'infinx.com').trim().toLowerCase().replace(/^@/, '');

  if (!url || !anonKey) {
    return res.status(500).json({
      error: 'Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables.',
    });
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ url, anonKey, googleClientId, allowedEmailDomain });
};
