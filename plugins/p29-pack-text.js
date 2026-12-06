// ============================================
// 🔤 FONTS + TEXT TOOLS PACK - PROFESSOR²⁹ MD
// Usage: .boldfont hello   .rev hello   .b64enc hello   .morse sos
// Text can also come from a replied message.
// ============================================
const { cmd, commands } = require('../arslan');

function reg(info, fn) {
    if (commands.some(c => c.pattern === info.pattern || (c.alias || []).includes(info.pattern))) return;
    cmd({ react: "🔤", filename: __filename, ...info }, fn);
}

function textOf(q, quoted) {
    const t = String(q || '').trim();
    if (t) return t;
    return String((quoted && (quoted.msg?.conversation || quoted.text || quoted.body)) || '').trim();
}

// ---- Unicode fonts: [name, upperStart, lowerStart, digitStart] ----
const RANGE_FONTS = [
    ['boldfont', 0x1D400, 0x1D41A, 0x1D7CE],
    ['bolditalicfont', 0x1D468, 0x1D482, 0x1D7CE],
    ['boldscriptfont', 0x1D4D0, 0x1D4EA],
    ['boldfrakturfont', 0x1D56C, 0x1D586],
    ['sansfont', 0x1D5A0, 0x1D5BA, 0x1D7E2],
    ['sansboldfont', 0x1D5D4, 0x1D5EE, 0x1D7EC],
    ['sansitalicfont', 0x1D608, 0x1D622],
    ['sansbolditalicfont', 0x1D63C, 0x1D656],
    ['monofont', 0x1D670, 0x1D68A, 0x1D7F6],
    ['fullwidthfont', 0xFF21, 0xFF41, 0xFF10],
    ['circlefont', 0x24B6, 0x24D0],
    ['squarefont', 0x1F130, 0x1F130],
    ['blacksquarefont', 0x1F170, 0x1F170],
    ['blackcirclefont', 0x1F150, 0x1F150],
];
function rangeMap(up, low, dig) {
    return (s) => Array.from(s).map(ch => {
        const c = ch.codePointAt(0);
        if (c >= 65 && c <= 90) return String.fromCodePoint(up + c - 65);
        if (c >= 97 && c <= 122) return String.fromCodePoint(low + c - 97);
        if (dig && c >= 48 && c <= 57) return String.fromCodePoint(dig + c - 48);
        return ch;
    }).join('');
}
function tableMap(from, to) {
    const t = {}; const a = Array.from(from), b = Array.from(to);
    a.forEach((ch, i) => { t[ch] = b[i]; });
    return (s) => Array.from(s.toLowerCase()).map(c => t[c] || c).join('');
}
const combine = (mark) => (s) => Array.from(s).map(c => c === ' ' ? c : c + mark).join('');

const FONTS = {};
for (const [name, up, low, dig] of RANGE_FONTS) FONTS[name] = rangeMap(up, low, dig);
FONTS.smallcapsfont = tableMap('abcdefghijklmnopqrstuvwxyz', 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ');
FONTS.flipfont = (s) => Array.from(tableMap('abcdefghijklmnopqrstuvwxyz?!.,\'_()', 'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz¿¡˙\'‘‾)(')(s)).reverse().join('');
FONTS.strikefont = combine('\u0336');
FONTS.underlinefont = combine('\u0332');
FONTS.slashfont = combine('\u0337');
FONTS.dottedfont = combine('\u0307');
FONTS.crossfont = combine('\u033D');
FONTS.wavefont = combine('\u0330');
FONTS.spacedfont = (s) => Array.from(s).join(' ');
FONTS.bubblefont = FONTS.circlefont;

for (const [name, fn] of Object.entries(FONTS)) {
    reg({ pattern: name, desc: `Text ko ${name.replace('font', '')} style me badlein`, category: 'fonts' },
        async (conn, mek, m, { reply, q, quoted }) => {
            const t = textOf(q, quoted);
            if (!t) return reply(`❌ Text likhein.\nExample: .${name} Professor`);
            reply(fn(t));
        });
}

// ---- Text tools ----
const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
const UNMORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
const rot = (s, n) => s.replace(/[a-z]/gi, c => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + n + 26) % 26 + b); });
const words = (s) => s.split(/\s+/).filter(Boolean);
const LEET = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7', b: '8', g: '9' };

const TOOLS = {
    rev: (s) => Array.from(s).reverse().join(''),
    revwords: (s) => words(s).reverse().join(' '),
    upper: (s) => s.toUpperCase(),
    lower: (s) => s.toLowerCase(),
    title: (s) => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()),
    sentence: (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(),
    altcase: (s) => Array.from(s).map((c, i) => i % 2 ? c.toLowerCase() : c.toUpperCase()).join(''),
    swapcase: (s) => Array.from(s).map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join(''),
    snake: (s) => words(s.toLowerCase()).join('_'),
    kebab: (s) => words(s.toLowerCase()).join('-'),
    camel: (s) => words(s.toLowerCase()).map((w, i) => i ? w[0].toUpperCase() + w.slice(1) : w).join(''),
    pascal: (s) => words(s.toLowerCase()).map(w => w[0].toUpperCase() + w.slice(1)).join(''),
    novowel: (s) => s.replace(/[aeiou]/gi, ''),
    nospace: (s) => s.replace(/\s+/g, ''),
    dedupe: (s) => [...new Set(words(s))].join(' '),
    sortwords: (s) => words(s).sort((a, b) => a.localeCompare(b)).join(' '),
    shuffle: (s) => words(s).map(w => [Math.random(), w]).sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' '),
    clapify: (s) => words(s).join(' 👏 '),
    spongebob: (s) => Array.from(s).map(c => Math.random() > .5 ? c.toUpperCase() : c.toLowerCase()).join(''),
    leet: (s) => Array.from(s.toLowerCase()).map(c => LEET[c] || c).join(''),
    uwu: (s) => s.replace(/[rl]/g, 'w').replace(/[RL]/g, 'W').replace(/n([aeiou])/g, 'ny$1') + ' uwu',
    rot13: (s) => rot(s, 13),
    atbash: (s) => s.replace(/[a-z]/gi, c => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(b + 25 - (c.charCodeAt(0) - b)); }),
    caesar: (s) => rot(s, 3),
    uncaesar: (s) => rot(s, -3),
    b64enc: (s) => Buffer.from(s).toString('base64'),
    b64dec: (s) => Buffer.from(s, 'base64').toString('utf8'),
    hexenc: (s) => Buffer.from(s).toString('hex'),
    hexdec: (s) => Buffer.from(s.replace(/\s+/g, ''), 'hex').toString('utf8'),
    binenc: (s) => Array.from(Buffer.from(s)).map(b => b.toString(2).padStart(8, '0')).join(' '),
    bindec: (s) => Buffer.from(words(s).map(b => parseInt(b, 2)).filter(n => n >= 0 && n < 256)).toString('utf8'),
    urlenc: (s) => encodeURIComponent(s),
    urldec: (s) => { try { return decodeURIComponent(s); } catch { return '❌ Invalid encoded text'; } },
    morse: (s) => Array.from(s.toLowerCase()).map(c => c === ' ' ? '/' : (MORSE[c] || '')).filter(Boolean).join(' '),
    unmorse: (s) => s.trim().split(/\s+/).map(c => c === '/' ? ' ' : (UNMORSE[c] || '?')).join(''),
    charcount: (s) => `Characters: ${Array.from(s).length}\nWithout spaces: ${s.replace(/\s/g, '').length}`,
    wordcount: (s) => `Words: ${words(s).length}`,
    vowelcount: (s) => `Vowels: ${(s.match(/[aeiou]/gi) || []).length}`,
    ispalindrome: (s) => { const c = s.toLowerCase().replace(/[^a-z0-9]/g, ''); return c && c === [...c].reverse().join('') ? '✅ Palindrome hai' : '❌ Palindrome nahi hai'; },
    repeat3: (s) => `${s} ${s} ${s}`,
    emojispace: (s) => words(s).join(' ✨ '),
    asciiart: (s) => Array.from(s).map(c => c.charCodeAt(0)).join(' '),
    unicodeof: (s) => Array.from(s).map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' '),
    slugify: (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    lorem: () => 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
};

for (const [name, fn] of Object.entries(TOOLS)) {
    reg({ pattern: name, desc: `Text tool: ${name}`, category: 'texttools' },
        async (conn, mek, m, { reply, q, quoted }) => {
            const t = textOf(q, quoted);
            if (!t && name !== 'lorem') return reply(`❌ Text likhein ya kisi message par reply karein.\nExample: .${name} hello world`);
            try { reply(String(fn(t))); } catch (e) { reply('❌ Is text par ye tool nahi chal saka.'); }
        });
}
