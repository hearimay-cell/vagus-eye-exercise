// Azure 신경망 음성으로 녹음 음성(audio/*.mp3)을 다시 만드는 스크립트
//
// 준비: Azure Portal에서 "Speech service"(무료 F0 요금제) 리소스를 만들고 키와 지역을 확인
// 실행 (PowerShell):
//   $env:AZURE_SPEECH_KEY = '발급받은 키'
//   $env:AZURE_SPEECH_REGION = 'koreacentral'     # 리소스를 만든 지역
//   node tools/build-audio-azure.js --samples      # 음성별 샘플 → tools/samples/ (먼저 들어보고 고르기)
//   node tools/build-audio-azure.js --voice ko-KR-SunHiNeural   # 29개 전체 생성 → audio/
//
// 옵션: --voice <이름>  --rate <-10% 등>  --pitch <0% 등>
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
// 키는 환경변수 또는 tools/azure-key.txt(1줄: 키, 2줄: 지역, git에 올라가지 않음)에서 읽음
const keyFile = path.join(__dirname, 'azure-key.txt');
const [fileKey, fileRegion] = fs.existsSync(keyFile)
  ? fs.readFileSync(keyFile, 'utf8').split(/\r?\n/).map(s => s.trim()) : [];
const KEY = process.env.AZURE_SPEECH_KEY || fileKey;
const REGION = process.env.AZURE_SPEECH_REGION || fileRegion || 'koreacentral';
const VOICE = opt('--voice', 'ko-KR-SunHiNeural');
const RATE = opt('--rate', '-10%');
const PITCH = opt('--pitch', '0%');
const SAMPLE_VOICES = ['ko-KR-SunHiNeural', 'ko-KR-SeoHyeonNeural', 'ko-KR-JiMinNeural', 'ko-KR-YuJinNeural',
  'ko-KR-InJoonNeural', 'ko-KR-HyunsuNeural', 'ko-KR-BongJinNeural', 'ko-KR-GookMinNeural'];

if (!KEY) { console.error('AZURE_SPEECH_KEY 환경변수를 먼저 설정하세요.'); process.exit(1); }

const root = path.join(__dirname, '..');
const items = JSON.parse(fs.readFileSync(path.join(__dirname, 'speech-texts.json'), 'utf8'));
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function synth(text, voice) {
  const ssml = `<speak version="1.0" xml:lang="ko-KR"><voice name="${voice}">` +
    `<prosody rate="${RATE}" pitch="${PITCH}">${esc(text)}</prosody></voice></speak>`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': KEY,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'vagus-eye-exercise-audio-build',
      },
      body: ssml,
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if ((res.status === 429 || res.status >= 500) && attempt < 5) { await new Promise(r => setTimeout(r, 1500 * attempt)); continue; }
    throw new Error(`Azure 오류 ${res.status} ${res.statusText}: ${await res.text()}`);
  }
}

(async () => {
  if (args.includes('--samples')) {
    const dir = path.join(__dirname, 'samples');
    fs.mkdirSync(dir, { recursive: true });
    const text = items.find(i => i.t.startsWith('미주신경 이완 안구운동을 시작합니다'))?.t || items[0].t;
    for (const v of SAMPLE_VOICES) {
      try { fs.writeFileSync(path.join(dir, `${v}.mp3`), await synth(text, v)); console.log('샘플', v); }
      catch (e) { console.warn('건너뜀', v, e.message.split('\n')[0]); }
    }
    console.log(`샘플 위치: ${dir}`);
    return;
  }

  const outDir = path.join(root, 'audio');
  fs.mkdirSync(outDir, { recursive: true });
  const list = [];
  let total = 0;
  for (const it of items) {
    const mp3 = await synth(it.t, VOICE);
    fs.writeFileSync(path.join(outDir, `${it.k}.mp3`), mp3);
    list.push(`${it.k}.mp3`);
    total += mp3.length;
  }
  fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(list.sort(), null, 0));
  console.log(`${VOICE}: MP3 ${list.length}개, 총 ${(total / 1024).toFixed(0)} KB`);
})().catch(e => { console.error(e.message); process.exit(1); });
