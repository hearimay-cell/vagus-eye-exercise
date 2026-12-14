// index.html에서 앱이 말하는 모든 문장을 뽑아 tools/speech-texts.json 으로 저장 (브라우저 콘솔 없이)
// 사용: node tools/export-speech-texts.js
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const grab = (startMarker, endMarker) => {
  const s = html.indexOf(startMarker);
  const e = html.indexOf(endMarker, s);
  if (s < 0 || e < 0) throw new Error(`index.html에서 찾을 수 없음: ${startMarker}`);
  return html.slice(s, e);
};

const code = [
  'const config = { introSec: 90, restMin: 10 };',
  grab('const PROGRESSIVE_STEPS', 'let sessionState'),
  grab('function buildSessionPhases', '// =========================================================\n    // 7.'),
  grab('function speechKey', 'const RecordedVoice'),
  'return allSpeechTexts().map(t => ({ k: speechKey(t), t }));',
].join('\n');

const items = new Function(code)();
fs.writeFileSync(path.join(__dirname, 'speech-texts.json'),
  '[\n' + items.map(i => '  ' + JSON.stringify(i)).join(',\n') + '\n]\n');
console.log(`문장 ${items.length}개 → tools/speech-texts.json`);
