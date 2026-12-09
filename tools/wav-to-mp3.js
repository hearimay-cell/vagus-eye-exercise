// tools/wav/*.wav (16bit mono PCM) -> audio/*.mp3 변환, audio/index.json(파일 목록) 생성
const fs = require('fs');
const path = require('path');

(async () => {
  const lame = await import('@breezystack/lamejs');
  const Mp3Encoder = lame.Mp3Encoder || (lame.default && lame.default.Mp3Encoder);

  const root = path.join(__dirname, '..');
  const wavDir = path.join(__dirname, 'wav');
  const outDir = path.join(root, 'audio');
  fs.mkdirSync(outDir, { recursive: true });

  const files = fs.readdirSync(wavDir).filter(f => f.endsWith('.wav'));
  const list = [];
  let total = 0;

  for (const f of files) {
    const buf = fs.readFileSync(path.join(wavDir, f));
    // WAV 청크 파싱 (fmt, data)
    let pos = 12, sampleRate = 22050, channels = 1, data = null;
    while (pos + 8 <= buf.length) {
      const id = buf.toString('ascii', pos, pos + 4);
      const size = buf.readUInt32LE(pos + 4);
      if (id === 'fmt ') {
        channels = buf.readUInt16LE(pos + 10);
        sampleRate = buf.readUInt32LE(pos + 12);
      } else if (id === 'data') {
        data = buf.subarray(pos + 8, pos + 8 + size);
      }
      pos += 8 + size + (size % 2);
    }
    if (!data || channels !== 1) throw new Error(`지원하지 않는 WAV: ${f}`);

    const samples = new Int16Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length - (data.length % 2)));
    const enc = new Mp3Encoder(1, sampleRate, 48);
    const chunks = [];
    for (let i = 0; i < samples.length; i += 1152) {
      const out = enc.encodeBuffer(samples.subarray(i, i + 1152));
      if (out.length) chunks.push(Buffer.from(out));
    }
    const end = enc.flush();
    if (end.length) chunks.push(Buffer.from(end));
    const mp3 = Buffer.concat(chunks);

    const name = f.replace(/\.wav$/, '.mp3');
    fs.writeFileSync(path.join(outDir, name), mp3);
    list.push(name);
    total += mp3.length;
  }

  fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(list.sort(), null, 0));
  console.log(`MP3 ${list.length}개, 총 ${(total / 1024).toFixed(0)} KB`);
})().catch(e => { console.error(e); process.exit(1); });
