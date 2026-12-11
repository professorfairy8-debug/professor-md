// ============================================
// .reactpost — PUBLIC command: anyone can send reactions to their own
// WhatsApp channel post. Uses the same reaction API as .chreact
// (API key is set by the owner via `.chreact key <KEY>`).
//   .reactpost <post link> [emoji]
// ============================================
const { cmd } = require('../arslan');
const ch = require('../lib/chreact');

const USER_COOLDOWN_MS = 60 * 1000;       // one request per user per minute
const POST_COOLDOWN_MS = 5 * 60 * 1000;   // same post: once per 5 minutes

const userLast = new Map();
const postLast = new Map();

function prune(map, ttl) {
    const now = Date.now();
    for (const [k, t] of map) if (now - t > ttl) map.delete(k);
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
            `Usage:\n\`${p}reactpost <post link> [emoji]\`\n\n` +
            `Example:\n\`${p}reactpost https://whatsapp.com/channel/XXXX/123 ❤️\`\n\n` +
            `> Powered by PROFESSOR²⁹ MD`
        );
    }

    const match = link.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)\/(\d+)/i);
    if (!match) return reply('❌ Post ka poora link dein, jaise: https://whatsapp.com/channel/XXXX/123');
    const cleanLink = `https://whatsapp.com/channel/${match[1]}/${match[2]}`;

    const emoji = args.filter(a => a !== link).join(' ').trim().split(/[\s,]+/)[0] || ch.pick(ch.CUTE_EMOJIS);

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

    await reply(`⏳ React bheja ja raha hai ${emoji} ...`);
    const r = await ch.callReactApi(cleanLink, emoji);
    if (r.ok) return reply(`✅ Reactions bhej diye ${emoji}\n\n> Powered by PROFESSOR²⁹ MD`);

    // failed: let the user retry right away
    userLast.delete(who);
    postLast.delete(cleanLink);
    const why = r.error || (r.data && (r.data.message || r.data.error)) || `HTTP ${r.status}`;
    return reply(`❌ React nahi lag saka.\n_${String(why).slice(0, 200)}_`);
});
