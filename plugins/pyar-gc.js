// ============================================
// 💕 PYAR / PYARI GC COMMANDS - PROFESSOR²⁹ MD
// .couple .crush .nikah .rishta .propose .kiss .hug .cute .pickup .poetry
// ============================================

const { cmd } = require('../arslan');

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const tag = (jid) => '@' + String(jid).split('@')[0];

function targetOf(mentionedJid, quoted) {
    if (mentionedJid && mentionedJid[0]) return mentionedJid[0];
    if (quoted && quoted.sender) return quoted.sender;
    return null;
}

function randomMember(participants, exclude = []) {
    const ids = (participants || []).map(p => p.id).filter(id => !exclude.includes(id));
    return ids.length ? pick(ids) : null;
}

async function send(conn, from, mek, text, mentions) {
    await conn.sendMessage(from, { text, mentions: mentions.filter(Boolean) }, { quoted: mek });
}

// ─── .couple ───
cmd({
    pattern: "couple",
    alias: ["jodi"],
    desc: "Group ki random jodi banata hai",
    category: "fun",
    react: "💑",
    filename: __filename
}, async (conn, mek, m, { from, reply, isGroup, participants }) => {
    try {
        if (!isGroup) return reply("❌ Ye command sirf group me chalti hai.");
        const a = randomMember(participants);
        const b = randomMember(participants, [a]);
        if (!a || !b) return reply("❌ Jodi banane ke liye kam az kam 2 members chahiye.");
        const pct = Math.floor(Math.random() * 41) + 60;
        await send(conn, from, mek,
            `💑 *Aaj ki Jodi* 💑\n\n${tag(a)} ❤️ ${tag(b)}\n\nPyar ka meter: *${pct}%* 😍\nAllah salamat rakhe is jodi ko 🤲`,
            [a, b]);
    } catch (e) { console.error("couple error:", e.message); reply("❌ Jodi nahi ban saki, dobara try karein."); }
});

// ─── .crush ───
const CRUSH_LINES = [
    "{name} tumhara secret crush hai, aur wo bhi tumhe chupke se dekhta/dekhti hai 🙈",
    "Dil ne kaha: {name} 💘 — baqi sab tum jaano!",
    "Aaj ke din tumhara crush *{name}* nikla 😍",
    "{name} ko tumhari smile bohat pasand hai 😊💕",
];
cmd({
    pattern: "crush",
    desc: "Aap ka random crush batata hai",
    category: "fun",
    react: "😍",
    filename: __filename
}, async (conn, mek, m, { from, reply, isGroup, participants, mentionedJid, quoted }) => {
    try {
        let t = targetOf(mentionedJid, quoted);
        if (!t && isGroup) t = randomMember(participants, [m.sender]);
        if (!t) return reply("❌ Kisi ko mention karein ya group me use karein.");
        await send(conn, from, mek, pick(CRUSH_LINES).replace('{name}', tag(t)), [t]);
    } catch (e) { console.error("crush error:", e.message); reply("❌ Error aa gaya, dobara try karein."); }
});

// ─── .nikah ───
cmd({
    pattern: "nikah",
    desc: "Do random members ka mazaaqiya nikah",
    category: "fun",
    react: "💍",
    filename: __filename
}, async (conn, mek, m, { from, reply, isGroup, participants, mentionedJid, quoted }) => {
    try {
        if (!isGroup) return reply("❌ Ye command sirf group me chalti hai.");
        const t = targetOf(mentionedJid, quoted);
        const a = t ? m.sender : randomMember(participants);
        const b = t || randomMember(participants, [a]);
        if (!a || !b) return reply("❌ Kam az kam 2 members chahiye.");
        await send(conn, from, mek,
            `💍 *NIKAH MUBARAK* 💍\n\n${tag(a)} 🤝 ${tag(b)}\n\n"Qubool hai?" 😳\nQubool hai, qubool hai, qubool hai! 🎉\n\nHaq mehr: 1 biryani plate 🍛 (mazaaq)`,
            [a, b]);
    } catch (e) { console.error("nikah error:", e.message); reply("❌ Nikah nahi ho saka 😅"); }
});

// ─── .rishta ───
const RISHTA = [
    "Rishta pakka! Ladka/ladki: sab theek, bas biryani ka intezam karein 🍛",
    "Ammi ko pasand aa gaya hai ye rishta 👵✅",
    "Abhi thora intezar, istikhara baqi hai 🤲",
    "Rishta mubarak! Mithai ka dabba kidhar hai? 🍬",
];
cmd({
    pattern: "rishta",
    desc: "Mazaaqiya rishta match",
    category: "fun",
    react: "👰",
    filename: __filename
}, async (conn, mek, m, { from, reply, isGroup, participants, mentionedJid, quoted }) => {
    try {
        let t = targetOf(mentionedJid, quoted);
        if (!t && isGroup) t = randomMember(participants, [m.sender]);
        if (!t) return reply("❌ Kisi ko mention karein.");
        await send(conn, from, mek, `👰 ${tag(m.sender)} ke liye ${tag(t)} ka rishta:\n\n${pick(RISHTA)}`, [m.sender, t]);
    } catch (e) { console.error("rishta error:", e.message); reply("❌ Error aa gaya."); }
});

// ─── action commands: propose / kiss / hug / cute ───
function actionCmd(pattern, react, lines, needTarget = true) {
    cmd({
        pattern,
        desc: `${pattern} - mention ya reply karein`,
        category: "fun",
        react,
        filename: __filename
    }, async (conn, mek, m, { from, reply, isGroup, participants, mentionedJid, quoted }) => {
        try {
            let t = targetOf(mentionedJid, quoted);
            if (!t && isGroup) t = randomMember(participants, [m.sender]);
            if (!t) return reply(`❌ Kisi ko mention karein ya reply karein.\nExample: .${pattern} @user`);
            const text = pick(lines).replace('{a}', tag(m.sender)).replace('{b}', tag(t));
            await send(conn, from, mek, text, [m.sender, t]);
        } catch (e) { console.error(pattern + " error:", e.message); reply("❌ Error aa gaya."); }
    });
}

actionCmd("propose", "💌", [
    "💌 {a} ne {b} ko propose kar diya: \"Meri zindagi ki chai ho tum, saath piyogi?\" ☕❤️",
    "🌹 {a} ghutno ke bal baith gaya/gayi: {b}, kya tum meri ho jaogi/jaoge? 💍",
]);
actionCmd("kiss", "😘", [
    "😘 {a} ne {b} ko pyari si flying kiss bheji 💋",
    "💋 {b}, {a} ki taraf se ek meethi si kiss! 😍",
]);
actionCmd("hug", "🤗", [
    "🤗 {a} ne {b} ko tight hug diya 💞",
    "🫂 {b}, {a} ki taraf se ek garam garam jhappi!",
]);
actionCmd("cute", "🥰", [
    "🥰 {b} bohat cute hai, {a} ki raye yahi hai!",
    "✨ {a} keh raha/rahi hai: {b} duniya ka sab se pyara insaan hai 💖",
]);

// ─── .pickup ───
const PICKUP = [
    "Tum WiFi ho kya? Kyunki mujhe tumse strong connection feel ho raha hai 📶❤️",
    "Meri chai thandi ho gayi, par tumhari yaad abhi bhi garam hai ☕💭",
    "Tum Google ho? Kyunki mujhe sab kuch tum me hi mil jata hai 🔍💘",
    "Dil to bacha hai ji, par is dil me jagah sirf tumhari hai 💓",
];
cmd({
    pattern: "pickup",
    alias: ["pickupline"],
    desc: "Pyari si pickup line",
    category: "fun",
    react: "😉",
    filename: __filename
}, async (conn, mek, m, { reply }) => reply(pick(PICKUP)));

// ─── .poetry ───
const POETRY = [
    "Tere bina adhoori hai har khushi meri,\nTu saath ho to mukammal hai zindagi meri 🌹",
    "Chand ko dekha to tum yaad aaye,\nTaaron ne poocha, hum muskuraye ✨",
    "Mohabbat woh nahi jo lafzon me ho,\nMohabbat woh hai jo khamoshi me samajh aaye 💞",
    "Dua hai meri, tu hamesha muskurata rahe,\nAur mera naam tere lehron pe aata rahe 🤲",
];
cmd({
    pattern: "poetry",
    desc: "Pyar bhari shayari",
    category: "fun",
    react: "🌹",
    filename: __filename
}, async (conn, mek, m, { reply }) => reply(`🌹 *Shayari*\n\n${pick(POETRY)}`));
