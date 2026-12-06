/*
 * 야구 3D 장면 (도트로 비춤, 파일은 이 폴더에 나눠 둠: camera·flight·field·render·pitcher·batter·bat·warm, 색은 ../art/palette): 실제 크기의 3차원 좌표 (m)에 경기장·투수·배트·공을 두고 포수 뒤 카메라로 원근 투영
 * - 좌표: x 오른쪽 (1루 쪽), y 위, z 투수 쪽. 홈 플레이트 앞 끝 z = 0, 마운드 z = 18.4
 * - 경기장: 화면 점마다 땅을 거꾸로 찾아 (광선 → 바닥) 잔디 결·내야 흙·파울 라인·베이스·마운드를 칠함 → 진짜 원근
 * - 투수·배트: 구·캡슐 (거리장, SDF)로 만든 입체를 광선으로 비춰 빛 방향대로 4단계 명암 + 테두리 → 입체 도트
 *   투수는 동작 단계 (0 서 있음 → 와인드업 → 던짐 → 마무리)마다, 배트는 높이·휘두른 정도마다 한 번 그려 둠
 * - 공: 실제 물리 (중력 + 회전으로 생기는 힘)로 날아옴, 목표 지점·도착 시간에서 처음 속도를 거꾸로 구함
 *   직구는 떠오르는 힘으로 거의 일직선, 커브는 아래로 강한 힘 (위로 던져 크게 떨어짐), 슬라이더는 바깥쪽으로 휨,
 *   체인지업은 느리게 팔 쪽으로 가라앉고, 커터는 끝에서 살짝 꺾임 (왼손 투수는 좌우 거울)
 */
export * from './math';
export * from './camera';
export * from './flight';
export * from './field';
export * from './render';
export * from './pitcher';
export * from './batter';
export * from './bat';
export * from './warm';
export * from '../art/palette';
