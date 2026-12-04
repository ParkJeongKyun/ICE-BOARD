/** 게임 버전 (package.json의 version, vite.config.ts가 빌드 때 넣음) */
declare const __APP_VERSION__: string;

/** 글꼴 파일은 주소로 (vite가 빌드 결과에 넣음) */
declare module '*.woff2' {
  const url: string;
  export default url;
}
/** 그림 파일도 주소로 */
declare module '*.png' {
  const url: string;
  export default url;
}
