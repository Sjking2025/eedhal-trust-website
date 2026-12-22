const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT_DIR = __dirname;
const STORE_PATH = path.join(ROOT_DIR, 'data', 'store.json');
const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || 'Eedhal-Admin-2026';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4'
};

function readStore() {
  const raw = fs.readFileSync(STORE_PATH, 'utf8');
  return JSON.parse(raw);
}

function writeStore(data) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1e6) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function isAdminAuthorized(req) {
  const token = req.headers['x-admin-passcode'];
  return token === ADMIN_PASSCODE;
}

function formatAutoReply(template, vars) {
  return template
    .replace(/\{name\}/g, vars.name || 'Friend')
    .replace(/\{ticketId\}/g, vars.ticketId || 'ENQ-NEW')
    .replace(/\{phone\}/g, vars.phone || 'your phone number');
}

async function handleApi(req, res, urlPath) {
  const store = readStore();

  // Public site data
  if (req.method === 'GET' && urlPath === '/api/site-data') {
    return sendJson(res, 200, {
      trust: store.trust,
      bank: store.bank,
      activities: store.activities,
      gallery: store.gallery,
      autoReplyTemplates: store.autoReplyTemplates,
      stats: {
        totalEnquiries: store.enquiries.length,
        totalDonations: store.donations.length
      }
    });
  }

  // Admin auth verification
  if (req.method === 'POST' && urlPath === '/api/admin/login') {
    const body = await parseBody(req);
    if (body.passcode === ADMIN_PASSCODE) {
      return sendJson(res, 200, { ok: true });
    }
    return sendJson(res, 401, { ok: false, error: 'Invalid admin passcode' });
  }

  // Admin full data
  if (req.method === 'GET' && urlPath === '/api/admin/overview') {
    if (!isAdminAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    return sendJson(res, 200, store);
  }

  // Update trust / bank / contact settings
  if (req.method === 'PUT' && urlPath === '/api/settings') {
    if (!isAdminAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    const body = await parseBody(req);
    if (body.trust) store.trust = { ...store.trust, ...body.trust };
    if (body.bank) store.bank = { ...store.bank, ...body.bank };
    if (body.autoReplyTemplates) {
      store.autoReplyTemplates = { ...store.autoReplyTemplates, ...body.autoReplyTemplates };
    }
    writeStore(store);
    return sendJson(res, 200, { ok: true, trust: store.trust, bank: store.bank });
  }

  // Activities CRUD
  if (req.method === 'POST' && urlPath === '/api/activities') {
    if (!isAdminAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    const body = await parseBody(req);
    const item = {
      id: 'act-' + Date.now(),
      category: String(body.category || 'Community').slice(0, 40),
      colorTheme: String(body.colorTheme || 'emerald'),
      icon: String(body.icon || 'sparkles'),
      title: String(body.title || 'New Trust Activity').slice(0, 120),
      summary: String(body.summary || '').slice(0, 400),
      beneficiaries: String(body.beneficiaries || 'Community Impact').slice(0, 80),
      status: String(body.status || 'Active')
    };
    store.activities.unshift(item);
    writeStore(store);
    return sendJson(res, 201, { ok: true, item });
  }

  if (req.method === 'DELETE' && urlPath.startsWith('/api/activities/')) {
    if (!isAdminAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    const id = urlPath.replace('/api/activities/', '');
    store.activities = store.activities.filter(a => a.id !== id);
    writeStore(store);
    return sendJson(res, 200, { ok: true });
  }

  // Gallery CRUD
  if (req.method === 'POST' && urlPath === '/api/gallery') {
    if (!isAdminAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    const body = await parseBody(req);
    const item = {
      id: 'gal-' + Date.now(),
      type: body.type === 'video' ? 'video' : 'photo',
      category: String(body.category || 'Community'),
      title: String(body.title || 'Trust Moment').slice(0, 120),
      caption: String(body.caption || '').slice(0, 280),
      src: String(body.src || 'assets/images/hero-trust.png'),
      videoUrl: String(body.videoUrl || ''),
      duration: String(body.duration || '01:30'),
      date: String(body.date || new Date().toISOString().slice(0, 10))
    };
    store.gallery.unshift(item);
    writeStore(store);
    return sendJson(res, 201, { ok: true, item });
  }

  if (req.method === 'DELETE' && urlPath.startsWith('/api/gallery/')) {
    if (!isAdminAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    const id = urlPath.replace('/api/gallery/', '');
    store.gallery = store.gallery.filter(g => g.id !== id);
    writeStore(store);
    return sendJson(res, 200, { ok: true });
  }

  // Submit enquiry + trigger instant automated reply
  if (req.method === 'POST' && urlPath === '/api/enquiries') {
    const body = await parseBody(req);
    if (!body.name || !body.phone || !body.message) {
      return sendJson(res, 400, { error: 'Name, phone number, and message are required.' });
    }
    const ticketId = 'ENQ-' + new Date().getFullYear() + '-' + String(Math.floor(100 + Math.random() * 900));
    const topic = body.topic || 'General Enquiry';
    const template =
      store.autoReplyTemplates[topic] ||
      store.autoReplyTemplates['Volunteer Seva (Uzhavara Pani) / General'] ||
      'Vanakkam {name}, we received your enquiry ({ticketId}) and will contact you on {phone}.';
    const autoReplySent = formatAutoReply(template, {
      name: String(body.name).trim(),
      ticketId,
      phone: String(body.phone).trim()
    });

    const entry = {
      id: ticketId,
      name: String(body.name).trim().slice(0, 100),
      phone: String(body.phone).trim().slice(0, 30),
      email: String(body.email || '').trim().slice(0, 120),
      topic,
      message: String(body.message).trim().slice(0, 1000),
      autoReplySent,
      status: 'Open',
      createdAt: new Date().toISOString()
    };

    store.enquiries.unshift(entry);
    writeStore(store);
    return sendJson(res, 201, {
      ok: true,
      enquiry: entry,
      autoReply: {
        channels: ['Instant Email Auto-Reply', 'WhatsApp / SMS Trigger'],
        message: autoReplySent
      }
    });
  }

  if (req.method === 'PATCH' && urlPath.startsWith('/api/enquiries/')) {
    if (!isAdminAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    const id = urlPath.replace('/api/enquiries/', '');
    const body = await parseBody(req);
    const target = store.enquiries.find(e => e.id === id);
    if (!target) return sendJson(res, 404, { error: 'Enquiry not found' });
    target.status = body.status || 'Resolved';
    writeStore(store);
    return sendJson(res, 200, { ok: true, enquiry: target });
  }

  // Simulated Secure Payment Gateway Order + Verification
  if (req.method === 'POST' && urlPath === '/api/payment/create-order') {
    const body = await parseBody(req);
    const amount = Number(body.amount);
    if (!amount || amount < 100) {
      return sendJson(res, 400, { error: 'Minimum donation amount is ₹100.' });
    }
    const orderId = 'order_eedhal_' + crypto.randomBytes(5).toString('hex');
    return sendJson(res, 200, {
      ok: true,
      orderId,
      amountInPaise: Math.round(amount * 100),
      currency: 'INR',
      gatewayMode: 'Sandbox Demo (Razorpay/Stripe Compatible)'
    });
  }

  if (req.method === 'POST' && urlPath === '/api/payment/verify') {
    const body = await parseBody(req);
    const paymentId = 'pay_eedhal_' + crypto.randomBytes(5).toString('hex');
    const receiptId = '80G-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
    const donation = {
      id: receiptId,
      orderId: body.orderId || 'order_demo',
      paymentId,
      donorName: String(body.donorName || 'Generous Donor').slice(0, 100),
      email: String(body.email || '').slice(0, 120),
      phone: String(body.phone || '').slice(0, 30),
      pan: body.pan ? String(body.pan).toUpperCase().slice(0, 12) : '',
      amount: Number(body.amount || 1000),
      frequency: body.frequency === 'Monthly' ? 'Monthly' : 'One-Time',
      cause: String(body.cause || 'General Trust Fund').slice(0, 80),
      method: String(body.method || 'Card / UPI Gateway').slice(0, 60),
      receipt80G: Boolean(body.receipt80G),
      status: 'Captured (Sandbox Demo)',
      createdAt: new Date().toISOString()
    };
    store.donations.unshift(donation);
    writeStore(store);
    return sendJson(res, 201, { ok: true, donation });
  }

  return sendJson(res, 404, { error: 'API route not found' });
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host}`);
    const urlPath = decodeURIComponent(urlObj.pathname);

    if (urlPath.startsWith('/api/')) {
      return await handleApi(req, res, urlPath);
    }

    let safePath = urlPath === '/' ? '/index.html' : urlPath;
    const resolved = path.normalize(path.join(ROOT_DIR, safePath));

    if (!resolved.startsWith(ROOT_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(resolved).pipe(res);
  } catch (err) {
    console.error(err);
    sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`Eedhal Trust Website running at http://localhost:${PORT}`);
});
