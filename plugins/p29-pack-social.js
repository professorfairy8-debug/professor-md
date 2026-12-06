// ============================================
// 🎭 SOCIAL / WISHES / ZODIAC PACK - PROFESSOR²⁹ MD
// .slap @user  .eid @user  .aries  ... (Roman Urdu, mazaaqiya)
// ============================================
const { cmd, commands } = require('../arslan');

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const tag = (jid) => '@' + String(jid).split('@')[0];

function reg(info, fn) {
    if (commands.some(c => c.pattern === info.pattern || (c.alias || []).includes(info.pattern))) return;
    cmd({ filename: __filename, ...info }, fn);
}

function targetOf(mentionedJid, quoted) {
    if (mentionedJid && mentionedJid[0]) return mentionedJid[0];
    if (quoted && quoted.sender) return quoted.sender;
    return null;
}

// ---- Actions: [name, emoji, phrase] ----
const ACTIONS = [
    ['slap', '👋', 'ne thappar maara'], ['punch', '👊', 'ne mukka maara'], ['pat', '🫳', 'ka sar thapthapaya'],
    ['poke', '👉', 'ko ungli ki'], ['tickle', '🤭', 'ko gudgudi ki'], ['cuddle', '🫶', 'ko cuddle kiya'],
    ['highfive', '🙌', 'ko high five diya'], ['wave', '👋', 'ko haath hilaya'], ['wink', '😉', 'ko aankh maari'],
    ['bite', '😬', 'ko kaat liya'], ['lick', '😛', 'ko chat liya'], ['bonk', '🔨', 'ke sar par bonk kiya'],
    ['yeet', '🚀', 'ko door phenk diya'], ['dance', '💃', 'ke saath dance kiya'], ['cry', '😭', 'ke saamne ro pada/padi'],
    ['laugh', '😂', 'par hans pada/padi'], ['blush', '😳', 'ko dekh kar sharma gaya/gayi'], ['smile', '😊', 'ko dekh kar muskuraya/muskurayi'],
    ['salute', '🫡', 'ko salute kiya'], ['bow', '🙇', 'ke saamne jhuk gaya/gayi'], ['clap', '👏', 'ke liye taaliyan bajayin'],
    ['thank', '🙏', 'ka shukriya ada kiya'], ['sorry', '🥺', 'se maafi maangi'], ['miss', '💔', 'ko bohat miss kiya'],
    ['cheer', '📣', 'ko cheer kiya'], ['feed', '🍛', 'ko biryani khilayi'], ['chai', '☕', 'ko chai pilayi'],
    ['gift', '🎁', 'ko gift diya'], ['rose', '🌹', 'ko gulab diya'], ['chocolate', '🍫', 'ko chocolate di'],
    ['icecream', '🍦', 'ko ice cream khilayi'], ['pizza', '🍕', 'ko pizza khilaya'], ['burger', '🍔', 'ko burger khilaya'],
    ['coffee', '☕', 'ko coffee pilayi'], ['juice', '🧃', 'ko juice pilaya'], ['lassi', '🥛', 'ko lassi pilayi'],
    ['golgappay', '🥟', 'ko golgappay khilaye'], ['samosa', '🥟', 'ko samosa khilaya'], ['jalebi', '🍥', 'ko jalebi khilayi'],
    ['stare', '👀', 'ko ghoor kar dekha'], ['ignore', '🙄', 'ko ignore kar diya'], ['trust', '🤝', 'par bharosa kiya'],
    ['protect', '🛡️', 'ki hifazat ki'], ['carry', '🏋️', 'ko kandhon par utha liya'], ['teach', '📚', 'ko parhaya'],
    ['scold', '😠', 'ko daant diya'], ['bless', '🤲', 'ko dua di'],
    ['tease', '😜', 'ko chheda'], ['hide', '🙈', 'se chhup gaya/gayi'], ['chase', '🏃', 'ke peeche bhaga/bhagi'],
    ['kidnap', '🚐', 'ko kidnap kar liya (mazaaq)'], ['arrest', '🚓', 'ko giraftar kar liya (mazaaq)'], 
    ['marryme', '💍', 'se shaadi ki darkhwast ki'], ['date', '🌹', 'ko dinner date par bulaya'], ['serenade', '🎸', 'ke liye gana gaya'],
    ['hugtight', '🫂', 'ko zor se gale lagaya'], ['pinch', '🤏', 'ke gaal kheenchay'], ['challenge', '⚔️', 'ko challenge kiya'],
    ['surprise', '🎊', 'ko surprise diya'], ['follow', '🚶', 'ke peeche chal para/pari'], ['whisper', '🤫', 'ke kaan me kuch kaha'],
    ['dedicate', '🎵', 'ko gana dedicate kiya'], ['adopt', '👶', 'ko god le liya'], 
    ['vote', '🗳️', 'ko vote diya'],
];
for (const [name, emoji, phrase] of ACTIONS) {
    reg({ pattern: name, desc: `${name} - mention ya reply karein`, category: 'fun', react: emoji },
        async (conn, mek, m, { from, reply, isGroup, participants, mentionedJid, quoted }) => {
            try {
                let t = targetOf(mentionedJid, quoted);
                if (!t && isGroup && Array.isArray(participants)) {
                    const others = participants.map(p => p.id).filter(id => id !== m.sender);
                    if (others.length) t = pick(others);
                }
                if (!t) return reply(`❌ Kisi ko mention karein ya reply karein.\nExample: .${name} @user`);
                await conn.sendMessage(from, { text: `${emoji} ${tag(m.sender)} ${tag(t)} ${phrase}`, mentions: [m.sender, t] }, { quoted: mek });
            } catch (e) { console.error(name + ' error:', e.message); reply('❌ Error aa gaya.'); }
        });
}

// ---- Wishes ----
const WISHES = {
    eid: ['🌙 Eid Mubarak! Allah aap ki ibadat qubool kare.', 'Eid Mubarak! Khushiyan aur sewiyan mubarak ho 🌙🍬'],
    eidadha: ['🐑 Eid ul Adha Mubarak! Allah aap ki qurbani qubool farmaye.'],
    ramzan: ['🌙 Ramzan Mubarak! Allah ye maheena rehmat bana de.'],
    jumma: ['🕌 Jumma Mubarak! Allah aap ki dua qubool kare.', 'Jumma Mubarak! Durood shareef ka wird na bhoolen 🤲'],
    anniversary: ['💞 Anniversary mubarak! Aap ki jodi salamat rahe.'],
    goodmorning: ['🌅 Subah bakhair! Aaj ka din aap ke liye mubarak ho ☕', '☀️ Good morning! Allah aaj aap ko kamyabi de.'],
    goodafternoon: ['🌤️ Dopahar bakhair! Lunch kar liya?'],
    goodevening: ['🌆 Shaam bakhair! Chai ka time ho gaya ☕'],
    congrats: ['🎉 Mubarak ho! Aap ne kamaal kar diya.'],
    getwell: ['💐 Allah aap ko jald sehat de. Get well soon!'],
    goodluck: ['🍀 Best of luck! Allah aap ko kamyab kare.'],
    welcomeback: ['🤗 Welcome back! Aap ke bina group suna tha.'],
    thanks: ['🙏 Bohat bohat shukriya!'],
    condolence: ['🤲 Allah marhoom ki maghfirat farmaye. Inna lillahi wa inna ilayhi raji\'un.'],
    exam: ['📝 Exams ke liye all the best! Mehnat rang layegi.'],
    graduation: ['🎓 Graduation mubarak! Roshan mustaqbil ki dua.'],
    wedding: ['💒 Shaadi mubarak! Allah aap ki jodi salamat rakhe.'],
    babyboy: ['👶 Beta mubarak! Allah nek aur lambi umar de.'],
    babygirl: ['👶 Rehmat mubarak! Beti Allah ki taraf se khaas inaam hai.'],
    newhome: ['🏡 Naya ghar mubarak! Allah barkat de.'],
    newjob: ['💼 Nayi naukri mubarak! Allah tarakki de.'],
    friendship: ['🤝 Dost wo jo mushkil me kaam aaye. Dosti zindabad!'],
};
for (const [name, lines] of Object.entries(WISHES)) {
    reg({ pattern: name, desc: `${name} wish - optional mention`, category: 'wishes', react: '🎉' },
        async (conn, mek, m, { from, mentionedJid, quoted }) => {
            const t = targetOf(mentionedJid, quoted);
            const text = (t ? `${tag(t)}\n` : '') + pick(lines);
            await conn.sendMessage(from, { text, mentions: t ? [t] : [] }, { quoted: mek });
        });
}

// ---- Zodiac (fun, not real astrology) ----
const SIGNS = {
    aries: 'Mesh', taurus: 'Saur', mithun: 'Jauza', cancer: 'Saratan', leo: 'Asad', virgo: 'Sumbula',
    libra: 'Meezan', scorpio: 'Aqrab', sagittarius: 'Qaus', capricorn: 'Jadi', aquarius: 'Dalv', pisces: 'Hoot',
};
const FORTUNES = [
    'Aaj kisi purane dost se baat hogi 📞', 'Paise ka hisaab dhyan se karein 💸', 'Aaj chai ka mazaa dugna ayega ☕',
    'Kisi ki dua aap ke kaam aayegi 🤲', 'Dil ki baat kehne ka acha din hai 💌', 'Aaj kaam me kamyabi milegi 🌟',
    'Sehat ka khayal rakhein, pani zyada piyein 💧', 'Koi khushkhabri qareeb hai 🎉',
];
for (const [sign, urdu] of Object.entries(SIGNS)) {
    reg({ pattern: sign, desc: `${sign} (${urdu}) ka mazaaqiya aaj ka haal`, category: 'zodiac', react: '🔮' },
        async (conn, mek, m, { reply }) => {
            reply(`🔮 *${sign.toUpperCase()} (${urdu})*\n\n${pick(FORTUNES)}\nLucky number: *${Math.floor(Math.random() * 99) + 1}*\n\n_Ye sirf mazaaq hai, asli horoscope nahi._`);
        });
}
