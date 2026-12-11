// ============================================
// .reactpost — PUBLIC command: anyone can send reactions to their own
// WhatsApp channel post, using the bot's own connected numbers
// (one reaction per connected number — no external API needed).
//   .reactpost <post link> [emoji] [count]
// If no numbers can react and an API key is set (.chreact key <KEY>),
// it falls back to the external reaction API.
// ============================================
const { cmd } = require('../arslan');
const ch = require('../lib/chreact');

const MAX_REACTS_PER_REQUEST = 1000;      // hard upper limit for one request
const USER_COOLDOWN_MS = 60 * 1000;       // one request per user per minute
const POST_COOLDOWN_MS = 5 * 60 * 1000;   // same post: once per 5 minutes

const userLast = new Map();
const postLast = new Map();
const jidCache = new Map(); // invite code -> newsletter jid

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

function prune(map, ttl) {
    const now = Date.now();
    for (const [k, t] of map) if (now - t > ttl) map.delete(k);
}

async function resolveJid(conn, code) {
    if (jidCache.has(code)) return jidCache.get(code);
    const meta = await withTimeout(conn.newsletterMetadata('invite', code), 20000);
    const jid = meta && (meta.id || meta?.thread_metadata?.id);
    if (jid && String(jid).endsWith('@newsletter')) {
        jidCache.set(code, jid);
        return jid;
    }
    return null;
}

function readySockets() {
    const map = global.__p29Sockets;
    if (!map || typeof map.values !== 'function') return [];
    return [...map.values()].filter(s => s && s.isReady && s.user && typeof s.newsletterReactMessage === 'function');
}

cmd({
    pattern: 'reactpost',
    alias: ['postreact', 'chpost'],
    desc: 'Send reactions to your WhatsApp channel post (public)',
    category: 'tools',
    react: '💖',
    filename: __filename
}, async (conn, mek, m, { args, sender, reply, prefix }) => {
    const p = prefix || '.';
    const link = (args.find(a => /whatsapp\.com\/channel\//i.test(a)) || '').trim();
    if (!link) {
        return reply(
            `💖 *Channel Post React*\n\n` +
            `Usage:\n\`${p}reactpost <post link> [emoji] [count]\`\n\n` +
            `Example:\n\`${p}reactpost https://whatsapp.com/channel/XXXX/123 ❤️ 5\`\n\n` +
            `_Max ${MAX_REACTS_PER_REQUEST} reactions per request (one per connected bot number)._\n\n` +
            `> Powered by PROFESSOR²⁹ MD`
        );
    }

    const match = link.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)\/(\d+)/i);
    if (!match) return reply('❌ Post ka poora link dein, jaise: https://whatsapp.com/channel/XXXX/123');
    const code = match[1];
    const serverId = match[2];
    const cleanLink = `https://whatsapp.com/channel/${code}/${serverId}`;

    const rest = args.filter(a => a !== link);
    const countArg = rest.find(a => /^\d{1,4}$/.test(a));
    const wanted = Math.min(Math.max(parseInt(countArg || String(MAX_REACTS_PER_REQUEST), 10) || 1, 1), MAX_REACTS_PER_REQUEST);
    const emoji = (rest.filter(a => a !== countArg).join(' ').trim().split(/[\s,]+/)[0]) || ch.pick(ch.CUTE_EMOJIS);

    const who = String(m?.sender || sender || mek?.key?.participant || mek?.key?.remoteJid || '');
    const now = Date.now();
    prune(userLast, USER_COOLDOWN_MS);
    prune(postLast, POST_COOLDOWN_MS);

    const uWait = USER_COOLDOWN_MS - (now - (userLast.get(who) || 0));
    if (uWait > 0) return reply(`⏳ ${Math.ceil(uWait / 1000)} second baad dobara try karein.`);
    const pWait = POST_COOLDOWN_MS - (now - (postLast.get(cleanLink) || 0));
    if (pWait > 0) return reply(`⏳ Is post par abhi react bheja ja chuka hai. ${Math.ceil(pWait / 60000)} minute baad try karein.`);

    userLast.set(who, now);
    postLast.set(cleanLink, now);
    const undoCooldown = () => { userLast.delete(who); postLast.delete(cleanLink); };

    await reply(`⏳ React bheja ja raha hai ${emoji} ...`);

    // 1) own connected numbers
    let sent = 0;
    const sockets = readySockets().slice(0, wanted);
    if (sockets.length) {
        let jid = null;
        for (const s of sockets) {
            try { jid = await resolveJid(s, code); if (jid) break; } catch (e) { /* try next socket */ }
        }
        if (jid) {
            for (const s of sockets) {
                try {
                    let ok = await ch.reactFromSocket(s, jid, serverId, emoji);
                    if (!ok && typeof s.newsletterFollow === 'function') {
                        // number may not follow this channel yet
                        try { await s.newsletterFollow(jid); } catch (e) {}
                        await sleep(800);
                        ok = await ch.reactFromSocket(s, jid, serverId, emoji);
                    }
                    if (ok) sent++;
                } catch (e) { /* skip this number */ }
                await sleep(300 + Math.floor(Math.random() * 500));
            }
        }
    }
    if (sent > 0) return reply(`✅ ${sent} reactions bhej diye ${emoji}\n\n> Powered by PROFESSOR²⁹ MD`);

    // 2) fallback: external API (only if the owner has set a key)
    const r = await ch.callReactApi(cleanLink, emoji);
    if (r.ok) return reply(`✅ Reactions bhej diye ${emoji}\n\n> Powered by PROFESSOR²⁹ MD`);

    undoCooldown();
    const why = r.error || (r.data && (r.data.message || r.data.error)) || `HTTP ${r.status}`;
    return reply(`❌ React nahi lag saka. Link/channel check karein (channel public hona chahiye).\n_${String(why).slice(0, 200)}_`);
});
