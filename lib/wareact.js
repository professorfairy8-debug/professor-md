// ============================================
// GET /api/wareact?apikey=KEY&link=<channel post link>&emoji=❤️&count=5
// Own reaction API (same shape as the external "wareact" API). Reacts to a
// WhatsApp channel post from the bot's connected numbers — one reaction per
// number (WhatsApp allows one reaction per number per post).
// Keys: env REACT_API_KEYS (comma separated).
// ============================================
const crypto = require('crypto');
const ch = require('./chreact');

const MAX_COUNT = 1000;
const POST_COOLDOWN_MS = 60 * 1000; // same key + same post: once per minute
const last = new Map();
const jidCache = new Map();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

function validKey(key) {
    const keys = String(process.env.REACT_API_KEYS || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!key || !keys.length) return false;
    const a = crypto.createHash('sha256').update(String(key)).digest();
    return keys.some(k => crypto.timingSafeEqual(a, crypto.createHash('sha256').update(k).digest()));
}

async function resolveJid(sock, code) {
    if (jidCache.has(code)) return jidCache.get(code);
    const meta = await withTimeout(sock.newsletterMetadata('invite', code), 20000);
    const jid = meta && meta.id;
    if (jid && String(jid).endsWith('@newsletter')) { jidCache.set(code, jid); return jid; }
    return null;
}

function make(activeSockets) {
    return async function wareact(req, res) {
        try {
            const { apikey, link, emoji, count } = req.query;
            if (!validKey(apikey)) return res.status(401).json({ status: false, error: 'Invalid or missing apikey' });

            const m = String(link || '').match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)\/(\d+)/i);
            if (!m) return res.status(400).json({ status: false, error: 'link must look like https://whatsapp.com/channel/<id>/<postId>' });
            const [, code, serverId] = m;

            const cdKey = `${apikey}:${code}:${serverId}`;
            const now = Date.now();
            for (const [k, t] of last) if (now - t > POST_COOLDOWN_MS) last.delete(k);
            if (last.has(cdKey)) return res.status(429).json({ status: false, error: 'This post was just reacted to, try again in a minute' });

            const want = Math.min(Math.max(parseInt(count, 10) || MAX_COUNT, 1), MAX_COUNT);
            const sockets = [...activeSockets.values()].filter(s => s && s.user && typeof s.newsletterReactMessage === 'function').slice(0, want);
            if (!sockets.length) return res.status(503).json({ status: false, error: 'No connected numbers' });

            let jid = null;
            for (const s of sockets) { try { jid = await resolveJid(s, code); if (jid) break; } catch (e) {} }
            if (!jid) return res.status(404).json({ status: false, error: 'Channel not found' });

            last.set(cdKey, now);
            const e = String(emoji || '').trim().split(/[\s,]+/)[0] || ch.pick(ch.CUTE_EMOJIS);
            let sent = 0;
            for (const s of sockets) {
                try {
                    let ok = await ch.reactFromSocket(s, jid, serverId, e);
                    if (!ok && typeof s.newsletterFollow === 'function') {
                        try { await s.newsletterFollow(jid); } catch (x) {}
                        await sleep(800);
                        ok = await ch.reactFromSocket(s, jid, serverId, e);
                    }
                    if (ok) sent++;
                } catch (x) {}
                await sleep(300 + Math.floor(Math.random() * 500));
            }
            if (!sent) { last.delete(cdKey); return res.status(502).json({ status: false, error: 'No reaction could be sent' }); }
            return res.json({ status: true, message: `${sent} reactions sent`, sent, requested: want, available: sockets.length, emoji: e, link });
        } catch (err) {
            return res.status(500).json({ status: false, error: err.message });
        }
    };
}

module.exports = { make };
