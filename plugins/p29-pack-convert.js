// ============================================
// 📐 CONVERTERS PACK - PROFESSOR²⁹ MD
// Usage: .km2mi 10   .kg2lb 5   .c2f 36.6   .mb2gb 2048
// Generated from unit tables below (every pair inside a group).
// ============================================
const { cmd, commands } = require('../arslan');

// [token, factor to base unit]
const GROUPS = {
    Length: [['mm', .001], ['cm', .01], ['m', 1], ['km', 1000], ['in', .0254], ['ft', .3048], ['yd', .9144], ['mi', 1609.344], ['nmi', 1852]],
    Mass: [['mg', 1e-6], ['g', .001], ['kg', 1], ['t', 1000], ['oz', .028349523125], ['lb', .45359237], ['st', 6.35029318]],
    Volume: [['ml', .001], ['l', 1], ['m3', 1000], ['tsp', .00492892], ['tbsp', .0147868], ['floz', .0295735], ['cup', .236588], ['pt', .473176], ['qt', .946353], ['gal', 3.78541]],
    Area: [['sqmm', 1e-6], ['sqcm', 1e-4], ['sqm', 1], ['sqkm', 1e6], ['ha', 1e4], ['sqin', 6.4516e-4], ['sqft', .09290304], ['sqyd', .83612736], ['acre', 4046.8564224], ['sqmi', 2589988.110336]],
    Speed: [['mps', 1], ['kmh', 1 / 3.6], ['mph', .44704], ['knot', .514444], ['fps', .3048]],
    Data: [['bit', .125], ['byte', 1], ['kb', 1024], ['mb', 1024 ** 2], ['gb', 1024 ** 3], ['tb', 1024 ** 4], ['pb', 1024 ** 5]],
    Time: [['msec', .001], ['sec', 1], ['min', 60], ['hr', 3600], ['day', 86400], ['week', 604800], ['month', 2629800], ['year', 31557600]],
    Energy: [['joule', 1], ['kj', 1000], ['cal', 4.184], ['kcal', 4184], ['wh', 3600], ['kwh', 3.6e6]],
    Pressure: [['pa', 1], ['kpa', 1000], ['bar', 1e5], ['psi', 6894.757], ['atm', 101325], ['mmhg', 133.322]],
    Power: [['watt', 1], ['kw', 1000], ['hp', 745.7]],
    Angle: [['deg', Math.PI / 180], ['rad', 1], ['grad', Math.PI / 200]],
};

function fmt(n) {
    if (!isFinite(n)) return String(n);
    const abs = Math.abs(n);
    if (abs !== 0 && (abs >= 1e12 || abs < 1e-6)) return n.toExponential(6);
    return String(parseFloat(n.toPrecision(10)));
}

function reg(name, category, desc, fn) {
    if (commands.some(c => c.pattern === name || (c.alias || []).includes(name))) return;
    cmd({ pattern: name, desc, category, react: "📐", filename: __filename }, fn);
}

function numArg(q) {
    const n = parseFloat(String(q || '').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
}

for (const [group, units] of Object.entries(GROUPS)) {
    for (const [a, fa] of units) {
        for (const [b, fb] of units) {
            if (a === b) continue;
            const name = `${a}2${b}`;
            reg(name, 'convert', `${group}: ${a} to ${b}`, async (conn, mek, m, { reply, q }) => {
                const n = numArg(q);
                if (n === null) return reply(`❌ Number likhein.\nExample: .${name} 10`);
                reply(`📐 *${group}*\n${fmt(n)} ${a} = *${fmt(n * fa / fb)} ${b}*`);
            });
        }
    }
}

// Temperature (not linear, handled separately)
const TEMP = {
    c2f: (c) => c * 9 / 5 + 32, f2c: (f) => (f - 32) * 5 / 9,
    c2k: (c) => c + 273.15, k2c: (k) => k - 273.15,
    f2k: (f) => (f - 32) * 5 / 9 + 273.15, k2f: (k) => (k - 273.15) * 9 / 5 + 32,
};
for (const [name, fn] of Object.entries(TEMP)) {
    const [a, b] = name.split('2');
    reg(name, 'convert', `Temperature: ${a.toUpperCase()} to ${b.toUpperCase()}`, async (conn, mek, m, { reply, q }) => {
        const n = numArg(q);
        if (n === null) return reply(`❌ Number likhein.\nExample: .${name} 36.6`);
        reply(`🌡️ ${fmt(n)}°${a.toUpperCase()} = *${fmt(fn(n))}°${b.toUpperCase()}*`);
    });
}
