// Vercel Edge CDN Proxy for Supabase PostgREST (Offloads Supabase Egress -> Vercel 100GB CDN)
// Read-only GET endpoint supporting mode=list, mode=meta (60s CDN), and mode=data&v=<updated_at> (1-year immutable CDN).

const DEFAULT_SUPABASE_URL = 'https://qqnnbinmuptmwrhijcwl.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxbm5iaW5tdXB0bXdyaGlqY3dsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcwMjk1MjMsImV4cCI6MjExMjYwNTUyM30.ESSrs17xqcIjW_oZTx0wbvLruYdyvKL7dobED3_6Eu8';

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const mode = String((req.query && req.query.mode) || 'data').trim();
  const slug = String((req.query && req.query.slug) || '').trim();
  const version = String((req.query && req.query.v) || '').trim();

  const supaUrl = (process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
  const supaKey = process.env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
  const headers = {
    apikey: supaKey,
    Authorization: 'Bearer ' + supaKey,
    Accept: 'application/json'
  };

  try {
    // Mode LIST: Cache project list on Vercel Edge CDN (60s fresh + 300s SWR)
    if (mode === 'list') {
      let upstream = await fetch(
        `${supaUrl}/rest/v1/tender_projects?select=slug,updated_at,name:data->project->>name,client:data->project->>client&order=updated_at.desc`,
        { method: 'GET', headers }
      );
      if (!upstream.ok) {
        upstream = await fetch(
          `${supaUrl}/rest/v1/tender_projects?select=slug,updated_at&order=updated_at.desc`,
          { method: 'GET', headers }
        );
      }
      if (!upstream.ok) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(upstream.status).json({ error: 'Upstream list error', status: upstream.status });
        return;
      }
      const bodyText = await upstream.text();
      res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=60, stale-while-revalidate=300');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).send(bodyText);
      return;
    }

    if (!slug || slug.length > 140) {
      res.status(400).json({ error: 'Invalid slug' });
      return;
    }

    const selectCols = mode === 'meta' ? 'slug,updated_at' : 'data,updated_at';
    const targetUrl = `${supaUrl}/rest/v1/tender_projects?slug=eq.${encodeURIComponent(slug)}&select=${selectCols}`;
    const upstream = await fetch(targetUrl, { method: 'GET', headers });

    if (!upstream.ok) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(upstream.status).json({ error: 'Upstream error', status: upstream.status });
      return;
    }

    const bodyText = await upstream.text();

    if (mode === 'meta') {
      // 60s CDN cache + 5m stale-while-revalidate for tiny ~150-byte timestamp check
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    } else if (version) {
      // Immutable 1-year Vercel Edge CDN cache keyed by ?v=<updated_at>
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).send(bodyText);
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'Proxy fetch failed' });
  }
};
