/**
 * yt-dlp engine for .song / .play / .yt / .drama
 *
 * Kyun: free "ytmp3/ytmp4" API sites baar baar band ho jati hain, aur
 * ytdl-core cloud servers par block hai. yt-dlp sab se mazboot YouTube
 * downloader hai. Is ka standalone binary pehli dafa use par GitHub se
 * khud download hota hai (Python ki zaroorat nahi), aur har 3 din baad
 * naya version le leta hai kyun ke YouTube cheezen badalta rehta hai.
 *
 * Optional Railway Variables:
 *   YT_COOKIES   = YouTube cookies (Netscape cookies.txt ka poora text).
 *                  Agar log mein "Sign in to confirm you're not a bot" aaye
 *                  to ye lagana zaroori hai. (Naya/extra Google account use karein.)
 *   YTDLP_ARGS   = extra yt-dlp options (advanced, optional)
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const axios = require('axios');
const { execFile } = require('child_process');

const DIR = path.join(os.tmpdir(), 'professor29-ytdlp');
const BIN = path.join(DIR, 'yt-dlp');
const BIN_URL = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux';
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000; // 3 din

let binPromise = null;

async function downloadBinary() {
    fs.mkdirSync(DIR, { recursive: true });
    const tmp = BIN + '.part';
    const res = await axios.get(BIN_URL, { responseType: 'stream', timeout: 120000, maxRedirects: 10 });
    await new Promise((resolve, reject) => {
        const out = fs.createWriteStream(tmp);
        res.data.on('error', reject);
        out.on('error', reject);
        out.on('finish', resolve);
        res.data.pipe(out);
    });
    if (fs.statSync(tmp).size < 5 * 1024 * 1024) throw new Error('yt-dlp binary download incomplete');
    fs.chmodSync(tmp, 0o755);
    fs.renameSync(tmp, BIN);
    console.log('[yt-dlp] binary ready:', BIN);
}

function ensureBinary() {
    let fresh = false;
    try { fresh = (Date.now() - fs.statSync(BIN).mtimeMs) < MAX_AGE_MS; } catch (_) {}
    if (fresh) return Promise.resolve(BIN);
    if (!binPromise) {
        binPromise = downloadBinary()
            .then(() => BIN)
            .catch((e) => {
                // purana binary mojood ho to wahi use karo
                if (fs.existsSync(BIN)) { console.error('[yt-dlp] update failed, using old binary:', e.message); return BIN; }
                throw e;
            })
            .finally(() => { binPromise = null; });
    }
    return binPromise;
}

function cookiesFile() {
    const c = process.env.YT_COOKIES;
    if (!c || c.trim().length < 20) return null;
    const f = path.join(DIR, 'cookies.txt');
    try {
        fs.mkdirSync(DIR, { recursive: true });
        // Railway variables mein "\n" literal aa jaye to asli new line bana do
        const text = c.includes('\n') ? c : c.replace(/\\n/g, '\n');
        fs.writeFileSync(f, text.trim() + '\n');
        return f;
    } catch (_) { return null; }
}

function run(bin, args, timeoutMs) {
    return new Promise((resolve, reject) => {
        execFile(bin, args, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
            if (err) {
                const lines = String(stderr || err.message).split('\n').filter(l => /ERROR/i.test(l));
                return reject(new Error('yt-dlp: ' + (lines.pop() || err.message).replace(/^.*ERROR:\s*/i, '').slice(0, 300)));
            }
            resolve(String(stdout || ''));
        });
    });
}

/**
 * YouTube video/audio ko file mein download karta hai.
 * @param {string} url
 * @param {'audio'|'video'} kind
 * @param {{maxBytes?:number, timeoutMs?:number}} opts
 * @returns {Promise<{file:string,size:number,title:string|null,source:string}>}
 */
async function ytdlpToFile(url, kind = 'audio', { maxBytes = 95 * 1024 * 1024, timeoutMs = 15 * 60 * 1000 } = {}) {
    const bin = await ensureBinary();
    const ext = kind === 'audio' ? 'm4a' : 'mp4';
    const file = path.join(DIR, `dl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);

    // Aise formats jin mein audio+video pehle se ek sath hon (ffmpeg merge ki zaroorat nahi)
    const format = kind === 'audio'
        ? 'bestaudio[ext=m4a]/bestaudio[acodec^=mp4a]/18/bestaudio'
        : '18/best[ext=mp4][vcodec!=none][acodec!=none][height<=480]/best[ext=mp4][vcodec!=none][acodec!=none]';

    const args = [
        '--no-playlist', '--no-warnings', '--no-progress', '--no-part',
        '--js-runtimes', `node:${process.execPath}`,
        '-f', format,
        '--max-filesize', String(maxBytes),
        '--print', 'title', '--no-simulate',
        '-o', file,
    ];
    const ck = cookiesFile();
    if (ck) args.push('--cookies', ck);
    if (process.env.YTDLP_ARGS) args.push(...process.env.YTDLP_ARGS.split(/\s+/).filter(Boolean));
    args.push(url);

    try {
        const out = await run(bin, args, timeoutMs);
        if (!fs.existsSync(file)) throw new Error('yt-dlp: file nahi bani (shayad max size se bari thi)');
        const size = fs.statSync(file).size;
        if (size < 20000) throw new Error('yt-dlp: empty/too small file');
        const title = out.split('\n').map(s => s.trim()).filter(Boolean)[0] || null;
        return { file, size, title, source: 'yt-dlp' };
    } catch (e) {
        try { fs.unlinkSync(file); } catch (_) {}
        throw e;
    }
}

/** Same as ytdlpToFile but returns a Buffer (file khud delete ho jati hai). */
async function ytdlpToBuffer(url, kind = 'audio', opts = {}) {
    const r = await ytdlpToFile(url, kind, opts);
    try {
        return { buffer: fs.readFileSync(r.file), title: r.title, source: r.source };
    } finally {
        try { fs.unlinkSync(r.file); } catch (_) {}
    }
}

// Bot start hote hi binary background mein tayyar kar lo, taa ke pehli
// .song command ko intezar na karna pare.
setTimeout(() => { ensureBinary().catch(e => console.error('[yt-dlp] prefetch failed:', e.message)); }, 15000).unref?.();

module.exports = { ytdlpToFile, ytdlpToBuffer, ensureBinary };
