// Postinstall patch for @whiskeysockets/baileys (7.x).
//
// Since 2026-12-11 WhatsApp rejects new pairings from Baileys' default
// "Chrome on desktop" device identity ("Couldn't link device" on the phone).
// Tested fix: use the Mac/Chrome browser together with
// DeviceProps.platformType = ANDROID_PHONE in the registration payload.
// Baileys derives platformType from browser[1], so we pin it here.
// Idempotent and safe: does nothing if the line is not found.
const fs = require('fs');
const path = require('path');

try {
    const file = path.join(path.dirname(require.resolve('@whiskeysockets/baileys/package.json')),
        'lib', 'Utils', 'validate-connection.js');
    let src = fs.readFileSync(file, 'utf8');
    const from = 'platformType: getPlatformType(config.browser[1]),';
    const to = 'platformType: proto.DeviceProps.PlatformType.ANDROID_PHONE,';
    if (src.includes(from)) {
        fs.writeFileSync(file, src.replace(from, to));
        console.log('[patch-baileys] platformType pinned to ANDROID_PHONE');
    } else if (src.includes(to)) {
        console.log('[patch-baileys] already patched');
    } else {
        console.log('[patch-baileys] target line not found, skipped');
    }
} catch (e) {
    console.log('[patch-baileys] skipped:', e.message);
}
