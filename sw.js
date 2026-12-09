// 오프라인 캐시용 서비스 워커
// 앱 파일을 수정한 뒤 배포할 때는 CACHE_VERSION 숫자를 올려 주세요.
const CACHE_VERSION = 'vagus-eye-v2.2.0';
const APP_SHELL = [
  './',
  './index.html',
  './assets/tailwind.css',
  './assets/icon.svg',
  './manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL)
        // 녹음 음성 파일도 미리 받아 두어 오프라인에서도 안내가 나오도록 함
        .then(() => fetch('./audio/index.json'))
        .then((res) => res.json())
        .then((files) => cache.addAll(files.map((f) => './audio/' + f)))
        .catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // 페이지 자체는 네트워크 우선(최신 버전 반영), 실패 시 캐시
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 그 외(CSS, 아이콘, 웹폰트)는 캐시 우선, 없으면 받아서 캐시
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
