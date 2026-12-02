const axios = require('axios');

module.exports = {
  name: 'truecaller',
  category: 'general',
  description: 'Kisi bhi mobile number ki region, country aur operator details check karein.',
  usage: 'truecaller <phone number>',
  aliases: ['number', 'caller'],

  async execute(sock, msg, args, extra) {
    try {
      const number = args[0];
      const prefix = extra.config?.prefix || '.';

      // Agar user ne number nahi diya
      if (!number) {
        return extra.reply(`Usage: ${prefix}${this.usage}\nExample: ${prefix}truecaller +923001234567`);
      }

      await extra.react('🔍');
      await extra.reply('🔍 Number ki details search ki ja rahi hain...');

      // Offline lookup (libphonenumber-js) — external API pe depend nahi
      const { parsePhoneNumberFromString } = require('libphonenumber-js/max');
      const cleanNumber = number.replace(/[^0-9]/g, '');
      const pn = parsePhoneNumberFromString('+' + cleanNumber.replace(/^00/, '').replace(/^0(3\d{9})$/, '92$1'));
      if (!pn || !pn.isPossible()) {
        return extra.reply(`❌ Is number ki koi details nahi mili. Sahi format use karein (e.g., +923001234567).`);
      }
      const PK = [
        [/^3[0]\d|^32\d/, 'Jazz (Mobilink / Warid)'],
        [/^31\d|^37[01]/, 'Zong (CMPak)'],
        [/^33\d/, 'Ufone'],
        [/^34\d/, 'Telenor'],
        [/^355/, 'SCO (AJK / GB)'],
      ];
      let operator = 'Unknown';
      if (pn.country === 'PK') { const m = PK.find(x => x[0].test(pn.nationalNumber)); if (m) operator = m[1]; }
      let country = pn.country || 'Unknown';
      try { country = new Intl.DisplayNames(['en'], { type: 'region' }).of(pn.country) || country; } catch (_) {}
      const lineType = pn.getType() || 'Unknown';

      const resultText = `*🔍 ᑭᖇOᖴESSOᖇ ²⁹ ᗰᗪ🍷🚩 Number Lookup*\n\n` +
        `📱 *Number:* ${pn.formatInternational()}\n` +
        `🌍 *Country:* ${country} (+${pn.countryCallingCode})\n` +
        `📡 *Operator/Network:* ${operator}\n` +
        `📶 *Line type:* ${lineType}\n\n` +
        `ℹ️ _Operator sirf prefix se pata chalta hai (MNP se alag ho sakta hai)._`;

      await extra.reply(resultText);
      await extra.react('✅');

    } catch (error) {
      console.error("[CMD TRUECALLER] Error:", error.message);
      await extra.reply(`❌ Number lookup mein masla aaya. Dobara try karein.`);
    }
  }
};
