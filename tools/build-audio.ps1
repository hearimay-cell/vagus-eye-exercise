# 녹음 음성(TTS 미지원 브라우저용) 생성 스크립트 - Windows 전용
# 1) 앱을 브라우저로 열고 개발자 콘솔에서 아래를 실행해 결과를 tools/speech-texts.json 에 저장
#      copy(JSON.stringify(allSpeechTexts().map(t => ({ k: speechKey(t), t }))))
# 2) PowerShell에서:  powershell -ExecutionPolicy Bypass -File tools/build-audio.ps1
#    (Windows 한국어 음성 'Microsoft Heami'로 WAV를 만든 뒤 node tools/wav-to-mp3.js 로 MP3 변환)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$wavDir = Join-Path $root 'tools\wav'
New-Item -ItemType Directory -Force $wavDir | Out-Null

Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SelectVoice('Microsoft Heami Desktop')
$synth.Rate = -1
$synth.Volume = 100
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(22050, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)

$items = Get-Content -Raw -Encoding UTF8 (Join-Path $root 'tools\speech-texts.json') | ConvertFrom-Json
foreach ($it in $items) {
  $out = Join-Path $wavDir ($it.k + '.wav')
  $synth.SetOutputToWaveFile($out, $format)
  $synth.Speak($it.t)
  $synth.SetOutputToNull()
}
$synth.Dispose()
Write-Output ("WAV " + $items.Count + "개 생성")

node (Join-Path $root 'tools\wav-to-mp3.js')
