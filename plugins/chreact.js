// ============================================
// .chreact — PROFESSOR²⁹ MD channel auto-react control (owner only)
//   .chreact on | off | status
//   .chreact key <API_KEY>
//   .chreact <post link> [emoji]   → react from the bot's own numbers (API only as fallback)
// ============================================
const { cmd } = require('../arslan');
const config = require('../config');
const ch = require('../lib/chreact');

cmd({
    pattern: 'chreact',
    alias: ['channelreact', 'autochreact'],
    desc: 'Channel auto-react on/off, API key, manual react',
    category: 'owner',
    react: '💖',
    filename: __filename
}, async (conn, mek, m, { args, reply, isOwner }) => {
    if (!isOwner) return reply('❌ Ye command sirf owner ke liye hai.');
    const sub = (args[0] || '').toLowerCase();

    if (sub === 'on' || sub === 'off') {
        ch.setEnabled(sub === 'on');
        if (sub === 'on') ch.onConnect(conn, 3).catch(() => {});
        return reply(`✅ Channel auto-react *${sub.toUpperCase()}* ho gaya.`);
    }

    if (sub === 'key') {
        const key = args.slice(1).join(' ').trim();
        if (!key) return reply('❌ Usage: .chreact key <API_KEY>');
        ch.setApiKey(key);
        return reply('✅ API key save ho gayi. Ab har nayi channel post par API se bhi reacts lagenge.');
    }

    if (sub.startsWith('http')) {
        const link = args[0];
        if (!/whatsapp\.com\/channel\//i.test(link)) return reply('❌ WhatsApp channel/post ka link dein.');
        const emoji = args[1] || ch.pick(ch.CUTE_EMOJIS);
        await reply(`⏳ React bheja ja raha hai ${emoji} ...`);

        // 1) bot ke apne connected numbers se (koi API key nahi chahiye)
        const mt = link.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)\/(\d+)/i);
        if (mt) {
            const socks = [...(global.__p29Sockets ? global.__p29Sockets.values() : [])]
                .filter(x => x && x.user && typeof x.newsletterReactMessage === 'function');
            let jid = null;
            for (const x of socks) {
                try {
                    const meta = await Promise.race([x.newsletterMetadata('invite', mt[1]), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 20000))]);
                    if (meta && meta.id) { jid = meta.id; break; }
                } catch (e) {}
            }
            if (jid) {
                let sent = 0;
                for (const x of socks) {
                    try {
                        let ok = await ch.reactFromSocket(x, jid, mt[2], emoji);
                        if (!ok && typeof x.newsletterFollow === 'function') {
                            try { await x.newsletterFollow(jid); } catch (e) {}
                            await new Promise(r => setTimeout(r, 800));
                            ok = await ch.reactFromSocket(x, jid, mt[2], emoji);
                        }
                        if (ok) sent++;
                    } catch (e) {}
                    await new Promise(r => setTimeout(r, 300 + Math.floor(Math.random() * 500)));
                }
                if (sent) return reply(`✅ ${sent} reactions bhej diye ${emoji}`);
            }
        }

        // 2) fallback: bahar ki API (sirf agar key set hai)
        const r = await ch.callReactApi(link, emoji);
        if (r.ok) return reply(`✅ React successfully bhej diya ${emoji}`);
        const why = r.error || (r.data && (r.data.message || r.data.error)) || `HTTP ${r.status}`;
        return reply(`❌ React nahi lag saka.\n_${String(why).slice(0, 200)}_`);
    }

    const jid = await ch.resolveChannelJid(conn);
    return reply(
        `📊 *Channel Auto-React*\n\n` +
        `• Status: ${ch.isEnabled() ? '🟢 ON' : '🔴 OFF'}\n` +
        `• Channel: ${jid ? '✅ connected' : '❌ resolve nahi hua'}\n` +
        `• API key: ${ch.getApiKey() ? '✅ set' : '❌ set nahi'}\n` +
        `• Emojis: ${ch.CUTE_EMOJIS.join(' ')}\n\n` +
        `*Usage:*\n.chreact on / off\n.chreact key <KEY>\n.chreact <post link> ❤️`
    );
});
