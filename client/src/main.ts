import './components/todo-app';

declare const Kakao: any;

if (typeof Kakao !== 'undefined' && import.meta.env.VITE_KAKAO_JS_KEY) {
  Kakao.init(import.meta.env.VITE_KAKAO_JS_KEY);
}

for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

// PWA: 배포 빌드에서만 서비스 워커를 등록해요 (개발 중 캐시로 화면이 꼬이지 않도록)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
