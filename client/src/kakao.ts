// 로그인할 때만 필요한 SDK라서, 로그인 화면이 뜰 때 불러와요
const SDK_URL = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js';
const SDK_INTEGRITY = 'sha384-DKYJZ8NLiK8MN4/C5P2dtSmLQ4KwPaoqAfyA/DfmEc1VDxu4yyC7wy6K1Hs90nka';

let loading: Promise<any> | null = null;

function injectSdk(): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.integrity = SDK_INTEGRITY;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('카카오 SDK를 불러오지 못했어요.'));
    };
    document.head.append(script);
  });
}

async function load(): Promise<any> {
  if (!(window as any).Kakao) await injectSdk();
  const kakao = (window as any).Kakao;
  if (!kakao.isInitialized()) kakao.init(import.meta.env.VITE_KAKAO_JS_KEY);
  return kakao;
}

/** SDK를 한 번만 불러와 초기화해요. 실패하면 다음 호출에서 다시 시도해요 */
export function loadKakao(): Promise<any> {
  loading ??= load().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}
