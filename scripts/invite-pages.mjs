// 링크 미리 보기 (카카오톡·메신저 카드): 정적 사이트라 화면마다 다른 미리 보기를 못 주므로
// 게임마다 작은 초대 페이지 i/<게임>.html (그 게임 og 태그 + 바로 본 화면으로 넘김)를 빌드 때 만들고, 첫 화면 index.html에도 og 태그를 넣음
// 미리 보기 그림은 public/og/<게임>.png (npm run og로 만듦). og:image는 절대 주소여야 해서 배포 주소를 씀:
//   ICE_SITE=https://example.com/game/ npm run build  (기본: https://board.ice-forensic.com/)
const SITE = process.env.ICE_SITE ?? 'https://board.ice-forensic.com/';

const GAMES = {
  omok: '오목',
  othello: '오셀로',
  chess: '체스',
  janggi: '장기',
  onecard: '원카드',
  battle: '배틀십',
  baseball: '야구',
  duel: '홈런더비 1대1',
};
/** 미리 보기 그림이 따로 없는 게임은 비슷한 게임 그림으로 */
const IMAGE = { duel: 'baseball' };

const esc = (s) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** og·트위터 카드 태그 */
function meta({ title, desc, image, url }) {
  // url이 없으면 og:url을 넣지 않음 (초대 페이지: og:url을 열어 주는 앱이 # 뒤 방 번호를 잃지 않게)
  return [
    ['og:type', 'website'],
    ['og:site_name', 'ICE BOARD'],
    ['og:locale', 'ko_KR'],
    ['og:locale:alternate', 'en_US'],
    ['og:title', title],
    ['og:description', desc],
    ['og:image', image],
    ['og:image:width', '1200'],
    ['og:image:height', '630'],
    ...(url ? [['og:url', url]] : []),
  ]
    .map(([p, c]) => `<meta property="${p}" content="${esc(c)}" />`)
    .concat([
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="description" content="${esc(desc)}" />`,
    ])
    .join('\n    ');
}

/** 초대 페이지: 미리 보기 태그 + # 뒤 (방 번호·초대 코드)를 그대로 들고 본 화면으로 */
function invitePage(id, name) {
  const title = `${name} 한 게임 어때요? · ICE BOARD`;
  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <meta name="theme-color" content="#0a1222" />
    <title>${esc(title)}</title>
    ${meta({
      title,
      desc: `친구가 ${name} 대결에 초대했어요. 링크를 누르면 바로 들어가요 (설치 없음)`,
      image: `${SITE}og/${IMAGE[id] ?? id}.png`,
    })}
    <script>location.replace('../' + location.hash);</script>
    <style>html{background:#081022;color:#c4ebff;font:16px sans-serif}body{margin:0;display:grid;place-items:center;min-height:100vh}a{color:#c4ebff}</style>
  </head>
  <body>
    <p><a id="go" href="../">ICE BOARD ${esc(name)} 초대로 가기</a></p>
    <script>document.getElementById('go').href = '../' + location.hash;</script>
  </body>
</html>
`;
}

export default function invitePages() {
  return {
    name: 'ice-invite-pages',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '</title>',
        `</title>\n    ${meta({
          title: 'ICE BOARD · 무료 온라인 보드게임',
          desc: '체스·오목·장기·오셀로·원카드·배틀십·야구를 친구와 둘이서. 홈런더비와 테트리스는 혼자서도. 설치 없이 방 번호만 보내면 바로 시작해요.',
          image: `${SITE}og/home.png`,
          url: SITE,
        })}`
      );
    },
    generateBundle() {
      for (const [id, name] of Object.entries(GAMES))
        this.emitFile({
          type: 'asset',
          fileName: `i/${id}.html`,
          source: invitePage(id, name),
        });
    },
  };
}
