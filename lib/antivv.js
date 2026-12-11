// ============================================
// lib/antivv.js — .antivv: auto-save view-once media into the bot's own chat
// Per bot number setting (ANTIVV) stored with the user config in MongoDB.
// ============================================
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { getUserConfigFromMongoDB, updateUserConfigInMongoDB } = require('./database');

const cache = new Map(); // number -> { on, at }
const CACHE_MS = 60 * 1000;
const seen = new Set();

const digits = (s) => String(s || '').replace(/\D/g, '');
const botNumberOf = (conn) => digits(String(conn?.user?.id || '').split(':')[0].split('@')[0]);

async function isEnabled(number) {
    const hit = cache.get(number);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.on;
    let on = false;
    try {
        const cfg = await getUserConfigFromMongoDB(number);
        on = String(cfg?.ANTIVV) === 'true';
    } catch (e) { on = false; }
    cache.set(number, { on, at: Date.now() });
    return on;
}

async function setEnabled(number, on) {
    await updateUserConfigInMongoDB(number, { ANTIVV: on ? 'true' : 'false' });
    cache.set(number, { on: !!on, at: Date.now() });
}

function unwrap(message) {
    if (!message) return null;
    const inner = message.viewOnceMessageV2?.message
        || message.viewOnceMessageV2Extension?.message
        || message.viewOnceMessage?.message;
    if (inner) return inner;
    // some versions mark the media itself
    for (const t of ['imageMessage', 'videoMessage', 'audioMessage']) {
        if (message[t]?.viewOnce) return message;
    }
    return null;
}

async function handle(conn, mek) {
    try {
        if (!mek?.message || mek.key?.fromMe) return;
        const from = mek.key.remoteJid || '';
        if (!from || from.endsWith('@newsletter') || from === 'status@broadcast') return;

        const inner = unwrap(mek.message);
        if (!inner) return;

        const number = botNumberOf(conn);
        if (!number || !(await isEnabled(number))) return;

        const id = `${number}:${mek.key.id}`;
        if (seen.has(id)) return;
        seen.add(id);
        if (seen.size > 500) seen.delete(seen.values().next().value);

        const type = ['imageMessage', 'videoMessage', 'audioMessage'].find(t => inner[t]);
        if (!type) return;
        const media = inner[type];
        if (!media.url && !media.directPath) {
            console.log('[AntiVV] view-once arrived without media (WhatsApp did not deliver it to linked devices)');
            return;
        }

        const stream = await downloadContentFromMessage(media, type.replace('Message', ''));
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        const buffer = Buffer.concat(chunks);
        if (!buffer.length) return;

        const sender = digits(String(mek.key.participant || from).split('@')[0]);
        const where = from.endsWith('@g.us') ? `group ${from.split('@')[0]}` : 'private chat';
        const caption = `👁️ *Anti View Once*\n*From:* +${sender}\n*Chat:* ${where}${media.caption ? `\n*Caption:* ${media.caption}` : ''}`;
        const to = `${number}@s.whatsapp.net`;

        if (type === 'imageMessage') await conn.sendMessage(to, { image: buffer, caption });
        else if (type === 'videoMessage') await conn.sendMessage(to, { video: buffer, caption });
        else {
            await conn.sendMessage(to, { text: caption });
            await conn.sendMessage(to, { audio: buffer, mimetype: media.mimetype || 'audio/ogg; codecs=opus', ptt: !!media.ptt });
        }
    } catch (e) {
        console.error('[AntiVV] error:', e.message);
    }
}

module.exports = { handle, isEnabled, setEnabled, botNumberOf };
