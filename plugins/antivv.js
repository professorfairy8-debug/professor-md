// .antivv on | off | status — owner only
// When ON, every view-once photo/video/voice that reaches this bot number is
// automatically sent to the bot number's own chat ("Message yourself").
const { cmd } = require('../arslan');
const antivv = require('../lib/antivv');

cmd({
    pattern: 'antivv',
    alias: ['antiviewonce2', 'autovv'],
    desc: 'Auto-save view-once media to your own chat',
    category: 'owner',
    react: '👁️',
    filename: __filename
}, async (conn, mek, m, { args, reply, isOwner, isCreator }) => {
    if (!isOwner && !isCreator) return reply('❌ Ye command sirf owner ke liye hai.');
    const number = antivv.botNumberOf(conn);
    const sub = (args[0] || '').toLowerCase();

    if (sub === 'on' || sub === 'off') {
        await antivv.setEnabled(number, sub === 'on');
        return reply(sub === 'on'
            ? '✅ AntiVV *ON*. Ab koi bhi view-once photo/video/audio aayegi to khud aapki apni chat (Message yourself) mein aa jayegi.'
            : '❌ AntiVV *OFF* kar diya.');
    }
    if (sub === 'status') {
        return reply(`👁️ AntiVV: ${await antivv.isEnabled(number) ? '🟢 ON' : '🔴 OFF'}`);
    }
    return reply('👁️ *AntiVV*\n\n`.antivv on` / `.antivv off` / `.antivv status`');
});
