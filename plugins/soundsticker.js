const { cmd } = require('../arslan');
const baileys = require('@whiskeysockets/baileys');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');

if (ffmpegInstaller && ffmpegInstaller.path) {
    ffmpeg.setFfmpegPath(ffmpegInstaller.path);
}

let WebpImage = null;
try {
    WebpImage = require('node-webpmux').Image;
} catch (_) {}

// Configurable limits
const MAX_DURATION_SECONDS = 10;
const MAX_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_STICKER_BYTES = 1000 * 1024;    // 1000 KB
const MAX_AUDIO_BYTES = 512 * 1024;       // 512 KB
const FFMPEG_TIMEOUT_MS = 25000;
const MAX_CONCURRENT_CONVERSIONS = 2;

const TEMP_DIR = path.join(process.cwd(), 'temp_media');
if (!fs.existsSync(TEMP_DIR)) {
    try {
        fs.mkdirSync(TEMP_DIR, { recursive: true });
    } catch (_) {}
}

let activeConversions = 0;
const processingMessages = new Set();

/**
 * Minimal runtime patch for @whiskeysockets/baileys@7.0.0-rc14:
 * WAProto.Message.StickerMessage ends at field 23 in 7.0.0-rc14.
 * WhatsApp Sound Stickers use StickerMessage field 26 (audioMessage, wire tag (26 << 3) | 2 = 210).
 * Normal stickers without audioMessage are encoded identically to stock Baileys.
 */
function ensureSoundStickerProtoPatch(protoLib = baileys?.proto) {
    const StickerMessage = protoLib?.Message?.StickerMessage;
    const AudioMessage = protoLib?.Message?.AudioMessage;
    if (!StickerMessage || typeof StickerMessage.encode !== 'function' || !AudioMessage || typeof AudioMessage.encode !== 'function') {
        return false;
    }
    if (StickerMessage.encode.__soundStickerPatched) {
        return true;
    }

    const origEncode = StickerMessage.encode;
    const patchedEncode = function encodeWithSoundSticker(m, w) {
        const writer = origEncode.call(this, m, w);
        if (m && m.audioMessage != null && Object.prototype.hasOwnProperty.call(m, 'audioMessage')) {
            AudioMessage.encode(m.audioMessage, writer.uint32(210).fork()).ldelim();
        }
        return writer;
    };
    patchedEncode.__soundStickerPatched = true;
    StickerMessage.encode = patchedEncode;
    return true;
}

function unwrapQuotedMessage(rawMsg) {
    let qmsg = rawMsg;
    if (!qmsg) return null;
    if (qmsg.viewOnceMessageV2?.message) qmsg = qmsg.viewOnceMessageV2.message;
    else if (qmsg.viewOnceMessageV2Extension?.message) qmsg = qmsg.viewOnceMessageV2Extension.message;
    else if (qmsg.viewOnceMessage?.message) qmsg = qmsg.viewOnceMessage.message;
    else if (qmsg.ephemeralMessage?.message) qmsg = qmsg.ephemeralMessage.message;
    else if (qmsg.documentWithCaptionMessage?.message) qmsg = qmsg.documentWithCaptionMessage.message;
    return qmsg;
}

async function streamVideoToFile(targetMsg, destPath, m) {
    if (typeof baileys.downloadContentFromMessage === 'function') {
        const stream = await baileys.downloadContentFromMessage(targetMsg, 'video');
        let totalBytes = 0;
        await new Promise((resolve, reject) => {
            const ws = fs.createWriteStream(destPath);
            let settled = false;
            const fail = (err) => {
                if (settled) return;
                settled = true;
                try { ws.destroy(); } catch (_) {}
                try { stream.destroy?.(); } catch (_) {}
                reject(err);
            };
            ws.on('error', fail);
            ws.on('finish', () => {
                if (!settled) {
                    settled = true;
                    resolve();
                }
            });
            stream.on('data', (chunk) => {
                totalBytes += chunk.length;
                if (totalBytes > MAX_INPUT_BYTES) {
                    fail(new Error('MEDIA_TOO_LARGE'));
                }
            });
            stream.on('error', fail);
            stream.pipe(ws);
        });
        return;
    }

    if (m?.quoted && typeof m.quoted.download === 'function') {
        const buf = await m.quoted.download();
        if (!Buffer.isBuffer(buf) || buf.length === 0) throw new Error('DOWNLOAD_EMPTY');
        if (buf.length > MAX_INPUT_BYTES) throw new Error('MEDIA_TOO_LARGE');
        fs.writeFileSync(destPath, buf);
        return;
    }

    throw new Error('DOWNLOAD_UNAVAILABLE');
}

function probeMediaWithFfmpeg(inputPath) {
    const binPath = ffmpegInstaller?.path || 'ffmpeg';
    return new Promise((resolve, reject) => {
        execFile(binPath, ['-i', inputPath], { timeout: 10000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
            const info = `${stderr || ''}\n${stdout || ''}`;
            if (!info.includes('Input #0') && err) {
                return reject(new Error('INVALID_VIDEO_OR_FFMPEG'));
            }
            const hasVideo = /Stream\s+#\d+:\d+.*Video:/i.test(info);
            const hasAudio = /Stream\s+#\d+:\d+.*Audio:/i.test(info);
            let durationSec = null;
            const durMatch = info.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/i);
            if (durMatch) {
                durationSec = (parseInt(durMatch[1], 10) * 3600) +
                    (parseInt(durMatch[2], 10) * 60) +
                    parseFloat(durMatch[3]);
            }
            resolve({ hasVideo, hasAudio, durationSec });
        });
    });
}

function runFfmpegJob(builderFn, outputPath) {
    return new Promise((resolve, reject) => {
        let finished = false;
        let timer = null;
        const command = builderFn();

        timer = setTimeout(() => {
            if (!finished) {
                finished = true;
                try { command?.kill?.('SIGKILL'); } catch (_) {}
                reject(new Error('FFMPEG_TIMEOUT'));
            }
        }, FFMPEG_TIMEOUT_MS);

        command
            .save(outputPath)
            .on('end', () => {
                if (finished) return;
                finished = true;
                if (timer) clearTimeout(timer);
                resolve(outputPath);
            })
            .on('error', (err) => {
                if (finished) return;
                finished = true;
                if (timer) clearTimeout(timer);
                reject(err);
            });
    });
}

async function addStickerMetadata(webpBuffer) {
    if (!WebpImage) return webpBuffer;
    try {
        const json = {
            'sticker-pack-id': 'PROFESSOR-MD-SOUND',
            'sticker-pack-name': 'PROFESSOR²⁹ MD',
            'sticker-pack-publisher': 'PROFESSOR²⁹ MD',
            'emojis': ['🔊', '⚡']
        };
        const data = JSON.stringify(json);
        const exif = Buffer.concat([
            Buffer.from([
                0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
                0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00
            ]),
            Buffer.from(data, 'utf-8')
        ]);
        exif.writeUIntLE(Buffer.byteLength(data), 14, 4);
        const img = new WebpImage();
        await img.load(webpBuffer);
        img.exif = exif;
        return await img.save(null);
    } catch (_) {
        return webpBuffer;
    }
}

async function convertToAnimatedWebp(inputPath, outputPath, durationLimit) {
    const attempt = async (fps, qv) => {
        await runFfmpegJob(() => ffmpeg(inputPath)
            .inputOptions(['-t', String(durationLimit)])
            .outputOptions([
                '-vcodec', 'libwebp',
                '-vf', `scale='min(512,iw)':'min(512,ih)':force_original_aspect_ratio=decrease,fps=${fps},pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000`,
                '-lossless', '0',
                '-compression_level', '4',
                '-q:v', String(qv),
                '-loop', '0',
                '-an',
                '-vsync', '0'
            ])
            .toFormat('webp'), outputPath);
        return fs.readFileSync(outputPath);
    };

    let buf = await attempt(12, 45);
    buf = await addStickerMetadata(buf);
    if (buf.length > MAX_STICKER_BYTES) {
        buf = await attempt(8, 30);
        buf = await addStickerMetadata(buf);
    }
    if (!buf || buf.length === 0) throw new Error('WEBP_EMPTY');
    if (buf.length > MAX_STICKER_BYTES) throw new Error('STICKER_TOO_LARGE');
    return buf;
}

async function convertToOpusOgg(inputPath, outputPath, durationLimit) {
    await runFfmpegJob(() => ffmpeg(inputPath)
        .inputOptions(['-t', String(durationLimit)])
        .outputOptions([
            '-vn',
            '-c:a', 'libopus',
            '-ac', '1',
            '-ar', '48000',
            '-b:a', '32k',
            '-application', 'voip'
        ])
        .toFormat('ogg'), outputPath);

    const buf = fs.readFileSync(outputPath);
    if (!buf || buf.length === 0) throw new Error('AUDIO_EMPTY');
    if (buf.length > MAX_AUDIO_BYTES) throw new Error('AUDIO_TOO_LARGE');
    return buf;
}

async function buildAndSendSoundSticker(conn, from, mek, webpBuffer, oggBuffer, durationSec) {
    if (!ensureSoundStickerProtoPatch(baileys?.proto)) {
        throw new Error('PROTO_PATCH_UNAVAILABLE');
    }
    if (
        typeof baileys.prepareWAMessageMedia !== 'function' ||
        typeof baileys.generateWAMessageFromContent !== 'function' ||
        typeof conn?.waUploadToServer !== 'function' ||
        typeof conn?.relayMessage !== 'function'
    ) {
        throw new Error('BAILEYS_MEDIA_UNAVAILABLE');
    }

    const [stickerMedia, audioMedia] = await Promise.all([
        baileys.prepareWAMessageMedia({ sticker: webpBuffer }, { upload: conn.waUploadToServer }),
        baileys.prepareWAMessageMedia(
            { audio: oggBuffer, mimetype: 'audio/ogg; codecs=opus', ptt: false, seconds: Math.max(1, Math.round(durationSec || 1)) },
            { upload: conn.waUploadToServer }
        )
    ]);

    if (!stickerMedia?.stickerMessage || !audioMedia?.audioMessage) {
        throw new Error('MEDIA_UPLOAD_FAILED');
    }

    stickerMedia.stickerMessage.isAnimated = true;
    stickerMedia.stickerMessage.stickerSentTs = Date.now();
    stickerMedia.stickerMessage.audioMessage = audioMedia.audioMessage;

    const waMsg = baileys.generateWAMessageFromContent(
        from,
        { stickerMessage: stickerMedia.stickerMessage },
        { userJid: conn.user?.id, quoted: mek }
    );

    await conn.relayMessage(from, waMsg.message, { messageId: waMsg.key.id });
    return waMsg;
}

function safeUnlink(filePath) {
    if (filePath && fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch (_) {}
    }
}

cmd({
    pattern: 'soundsticker',
    alias: ['sstick', 'soundstick'],
    desc: 'Convert a replied video with audio into a native WhatsApp Sound Sticker',
    category: 'tools',
    react: '🔊',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    const opId = crypto.randomBytes(4).toString('hex');
    const msgId = mek?.key?.id || opId;
    let inputPath = null;
    let webpPath = null;
    let oggPath = null;

    if (processingMessages.has(msgId)) return;

    const qmsg = unwrapQuotedMessage(m?.quoted?.message);
    const targetMsg = qmsg?.videoMessage || (qmsg?.documentMessage?.mimetype?.startsWith('video/') ? qmsg.documentMessage : null);

    if (!targetMsg) {
        return reply('🔊 *Sound Sticker*\n> Reply to a short video (with sound) using `.soundsticker`');
    }

    if (targetMsg.seconds && targetMsg.seconds > MAX_DURATION_SECONDS) {
        return reply(`⚠️ Video is too long (${targetMsg.seconds}s). Maximum allowed is ${MAX_DURATION_SECONDS} seconds.`);
    }

    if (activeConversions >= MAX_CONCURRENT_CONVERSIONS) {
        return reply('⏳ Too many Sound Sticker conversions running. Please try again in a few seconds.');
    }

    activeConversions++;
    processingMessages.add(msgId);

    try {
        if (!fs.existsSync(TEMP_DIR)) {
            fs.mkdirSync(TEMP_DIR, { recursive: true });
        }

        const base = `ss_${Date.now()}_${opId}`;
        inputPath = path.join(TEMP_DIR, `${base}.mp4`);
        webpPath = path.join(TEMP_DIR, `${base}.webp`);
        oggPath = path.join(TEMP_DIR, `${base}.ogg`);

        await streamVideoToFile(targetMsg, inputPath, m);

        const probe = await probeMediaWithFfmpeg(inputPath);
        if (!probe.hasVideo) {
            return reply('❌ Invalid video file.');
        }
        if (!probe.hasAudio) {
            return reply('🔇 This video has no audio track. Reply to a video with sound.');
        }
        if (probe.durationSec && probe.durationSec > MAX_DURATION_SECONDS) {
            return reply(`⚠️ Video is too long (${Math.ceil(probe.durationSec)}s). Maximum allowed is ${MAX_DURATION_SECONDS} seconds.`);
        }

        const effectiveDuration = Math.min(probe.durationSec || MAX_DURATION_SECONDS, MAX_DURATION_SECONDS);
        const [webpBuffer, oggBuffer] = await Promise.all([
            convertToAnimatedWebp(inputPath, webpPath, effectiveDuration),
            convertToOpusOgg(inputPath, oggPath, effectiveDuration)
        ]);

        await buildAndSendSoundSticker(conn, from, mek, webpBuffer, oggBuffer, effectiveDuration);
    } catch (err) {
        console.error(`[SoundSticker:${opId}]`, err);
        const code = err?.message || '';
        if (code === 'MEDIA_TOO_LARGE') return reply('❌ Video file is too large (max 15 MB).');
        if (code === 'FFMPEG_TIMEOUT') return reply('⏱️ Conversion timed out. Try a shorter video.');
        if (code === 'STICKER_TOO_LARGE' || code === 'AUDIO_TOO_LARGE') return reply('❌ Converted Sound Sticker exceeds WhatsApp size limits.');
        if (code === 'INVALID_VIDEO_OR_FFMPEG') return reply('❌ Could not process video (invalid file or FFmpeg unavailable).');
        if (code === 'MEDIA_UPLOAD_FAILED' || code === 'PROTO_PATCH_UNAVAILABLE') return reply('❌ Failed to upload or encode Sound Sticker.');
        return reply('❌ Failed to create Sound Sticker.');
    } finally {
        activeConversions = Math.max(0, activeConversions - 1);
        processingMessages.delete(msgId);
        safeUnlink(inputPath);
        safeUnlink(webpPath);
        safeUnlink(oggPath);
    }
});

module.exports = {
    ensureSoundStickerProtoPatch,
    buildAndSendSoundSticker,
    MAX_DURATION_SECONDS,
    MAX_CONCURRENT_CONVERSIONS
};
