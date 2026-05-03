require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── SUPABASE ──────────────────────────────────────────────────────────────────
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// ── HELPERS ───────────────────────────────────────────────────────────────────
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SECRET = process.env.KEY_HMAC_SECRET || 'BYMLx9k2m7p4';

function hmacSync(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest('hex');
}

function generateKey(credits, days) {
  const week = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
  const payload = `${credits}:${days}:${week}`;
  const h = hmacSync(SECRET, payload).toUpperCase();
  const creditCode = credits.toString().padStart(3, '0');
  const daysCode = days.toString().padStart(3, '0');
  const weekHex = week.toString(16).toUpperCase().padStart(4, '0').slice(-4);
  const raw = creditCode + daysCode + weekHex + h.slice(0, 3);
  let k = '';
  for (let i = 0; i < 12; i++) {
    k += CHARS[raw.charCodeAt(i) % CHARS.length];
  }
  const padH = h;
  while (k.length < 12) k += CHARS[padH.charCodeAt(k.length) % CHARS.length];
  return `BYML-${k.slice(0, 4)}-${k.slice(4, 8)}-${k.slice(8, 12)}`;
}

function validateKeySync(key) {
  const now = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
  const creditOptions = [20, 50, 100, 200];
  const dayOptions = [7, 14, 30, 60, 90];
  for (let delta = 0; delta <= 1; delta++) {
    const week = now - delta;
    for (const credits of creditOptions) {
      for (const days of dayOptions) {
        const gen = generateKeyForWeek(credits, days, week);
        if (gen === key) return { valid: true, credits, days };
      }
    }
  }
  return { valid: false };
}

function generateKeyForWeek(credits, days, week) {
  const payload = `${credits}:${days}:${week}`;
  const h = hmacSync(SECRET, payload).toUpperCase();
  const creditCode = credits.toString().padStart(3, '0');
  const daysCode = days.toString().padStart(3, '0');
  const weekHex = week.toString(16).toUpperCase().padStart(4, '0').slice(-4);
  const raw = creditCode + daysCode + weekHex + h.slice(0, 3);
  let k = '';
  for (let i = 0; i < 12; i++) {
    k += CHARS[raw.charCodeAt(i) % CHARS.length];
  }
  while (k.length < 12) k += CHARS[h.charCodeAt(k.length) % CHARS.length];
  return `BYML-${k.slice(0, 4)}-${k.slice(4, 8)}-${k.slice(8, 12)}`;
}

// ── AUTH MIDDLEWARE ───────────────────────────────────────────────────────────
function authAdmin(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    req.admin = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// ── ROUTES ────────────────────────────────────────────────────────────────────

// Admin login
app.post('/api/admin/login', async (req, res) => {
  const { email, password } = req.body;
  if (email !== process.env.ADMIN_EMAIL) {
    return res.status(401).json({ error: 'Noto\'g\'ri email yoki parol' });
  }
  const valid = password === process.env.ADMIN_PASSWORD;
  if (!valid) return res.status(401).json({ error: 'Noto\'g\'ri email yoki parol' });
  const token = jwt.sign({ role: 'admin', email }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token });
});

// Generate keys (admin only)
app.post('/api/admin/keys/generate', authAdmin, async (req, res) => {
  const { credits, days, count = 1 } = req.body;
  const validCredits = [20, 50, 100, 200];
  const validDays = [7, 14, 30, 60, 90];
  if (!validCredits.includes(credits) || !validDays.includes(days)) {
    return res.status(400).json({ error: 'Noto\'g\'ri credits yoki days' });
  }
  const num = Math.min(Math.max(parseInt(count) || 1, 1), 50);
  const keys = [];
  const seen = new Set();
  for (let i = 0; i < num; i++) {
    let key = generateKey(credits, days);
    // Add small variation for bulk — shift week slightly using salt
    if (num > 1) {
      const salt = i.toString();
      const payload = `${credits}:${days}:${Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000))}:${salt}`;
      const h = hmacSync(SECRET, payload).toUpperCase();
      const creditCode = credits.toString().padStart(3, '0');
      const daysCode = days.toString().padStart(3, '0');
      const weekHex = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000)).toString(16).toUpperCase().padStart(4, '0').slice(-4);
      const raw = creditCode + daysCode + weekHex + h.slice(0, 3);
      let k = '';
      for (let j = 0; j < 12; j++) k += CHARS[raw.charCodeAt(j) % CHARS.length];
      while (k.length < 12) k += CHARS[h.charCodeAt(k.length) % CHARS.length];
      key = `BYML-${k.slice(0, 4)}-${k.slice(4, 8)}-${k.slice(8, 12)}`;
    }
    if (!seen.has(key)) { seen.add(key); keys.push(key); }
  }

  // Save to Supabase
  const rows = keys.map(k => ({
    key_string: k,
    credits,
    days,
    created_at: new Date().toISOString(),
    is_active: true
  }));

  const { error } = await supabase.from('keys').insert(rows);
  if (error) {
    // Still return keys even if DB fails
    console.error('Supabase insert error:', error.message);
  }

  res.json({ keys, count: keys.length });
});

// Get all keys (admin only)
app.get('/api/admin/keys', authAdmin, async (req, res) => {
  const { data, error } = await supabase
    .from('keys')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ keys: data || [] });
});

// Delete key (admin only)
app.delete('/api/admin/keys/:id', authAdmin, async (req, res) => {
  const { error } = await supabase.from('keys').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ success: true });
});

// Stats (admin only)
app.get('/api/admin/stats', authAdmin, async (req, res) => {
  const { data, error } = await supabase.from('keys').select('created_at, credits, days');
  if (error) return res.status(500).json({ error: error.message });
  const now = new Date();
  const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const thisWeek = (data || []).filter(k => new Date(k.created_at) >= weekAgo).length;
  res.json({
    total: (data || []).length,
    thisWeek,
    byCredits: [20, 50, 100, 200].map(c => ({ credits: c, count: (data || []).filter(k => k.credits === c).length })),
    byDays: [7, 14, 30, 60, 90].map(d => ({ days: d, count: (data || []).filter(k => k.days === d).length }))
  });
});

// Validate key (public)
app.post('/api/keys/validate', (req, res) => {
  const { key } = req.body;
  if (!key) return res.status(400).json({ error: 'Key required' });
  const result = validateKeySync(key.trim().toUpperCase());
  res.json(result);
});

// IELTS analyze (requires valid key from client — server calls Anthropic)
app.post('/api/analyze', async (req, res) => {
  const { type, task, question, text, keyCredentials } = req.body;
  if (!text || text.trim().split(/\s+/).length < 25) {
    return res.status(400).json({ error: 'Kamida 25 so\'z yozing' });
  }
  // Validate key still active
  const keyCheck = validateKeySync((keyCredentials || '').trim().toUpperCase());
  if (!keyCheck.valid) return res.status(401).json({ error: 'Kalit noto\'g\'ri' });

  const isWriting = type === 'writing';
  const taskNum = parseInt(task) || 2;
  const partNum = parseInt(task) || 1;

  const systemPrompt = `You are a strict, experienced IELTS examiner (British Council, 15+ years experience). You score using OFFICIAL IELTS band descriptors (0-9 scale, 0.5 increments). Be completely honest — never inflate scores. If work deserves Band 4, give Band 4. Respond ONLY with valid JSON, no markdown, no preamble.`;

  let userPrompt;
  if (isWriting) {
    userPrompt = `Score this IELTS Writing Task ${taskNum}.
${question ? `TASK: "${question}"\n` : ''}ESSAY: "${text}"

Return ONLY this JSON (no markdown):
{"overall_band":6.0,"band_label":"Competent User","summary":"2-3 sentence assessment referencing this specific essay","criteria":{"${taskNum === 1 ? 'task_achievement' : 'task_response'}":{"band":6.0,"name":"${taskNum === 1 ? 'Task Achievement' : 'Task Response'}","abbr":"${taskNum === 1 ? 'TA' : 'TR'}","feedback":"specific feedback for this essay"},"coherence_cohesion":{"band":6.0,"name":"Coherence & Cohesion","abbr":"CC","feedback":"specific feedback"},"lexical_resource":{"band":6.0,"name":"Lexical Resource","abbr":"LR","feedback":"specific feedback"},"grammatical_range":{"band":6.0,"name":"Grammatical Range & Accuracy","abbr":"GRA","feedback":"specific feedback"}},"errors":[{"original":"exact wrong phrase","fixed":"corrected version","explanation":"brief reason"}],"vocabulary_upgrade":[{"basic":"word used","better":"better word","reason":"why better for IELTS band"}],"tips":["specific actionable tip 1","specific tip 2","specific tip 3"]}

Max 5 errors, max 5 vocab upgrades, exactly 3 tips. Be strict.`;
  } else {
    userPrompt = `Score this IELTS Speaking Part ${partNum} response.
${question ? `QUESTION: "${question}"\n` : ''}RESPONSE: "${text}"

Return ONLY this JSON:
{"overall_band":6.0,"band_label":"Competent User","summary":"2-3 sentence speaking assessment","criteria":{"fluency_coherence":{"band":6.0,"name":"Fluency & Coherence","abbr":"FC","feedback":"specific feedback"},"lexical_resource":{"band":6.0,"name":"Lexical Resource","abbr":"LR","feedback":"specific feedback"},"grammatical_range":{"band":6.0,"name":"Grammatical Range & Accuracy","abbr":"GRA","feedback":"specific feedback"},"pronunciation":{"band":6.0,"name":"Pronunciation","abbr":"PR","feedback":"assess from vocabulary and structure"}},"errors":[{"original":"phrase","fixed":"better","explanation":"reason"}],"vocabulary_upgrade":[{"basic":"simple","better":"sophisticated","reason":"why better"}],"tips":["tip 1","tip 2","tip 3"]}`;
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2500,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }]
      })
    });
    const data = await response.json();
    const raw = data.content?.[0]?.text || '{}';
    const result = JSON.parse(raw.replace(/```json|```/g, '').trim());
    res.json({ result });
  } catch (e) {
    res.status(500).json({ error: 'AI xatolik: ' + e.message });
  }
});

// Fallback — serve frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Bymiles IELTS Pro running on port ${PORT}`));
