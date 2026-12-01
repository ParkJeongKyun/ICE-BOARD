const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./bundler-BVrr8Hdq.js","./rolldown-runtime-BLXQ4ufn.js","./jsQR-CSlYdt_r.js"])))=>i.map(i=>d[i]);
import{r as e}from"./rolldown-runtime-BLXQ4ufn.js";import{a as t,c as n,i as r,n as i,o as a,r as o,s,t as c}from"./vendor-CPEnci6p.js";(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var l=e(n(),1),u=s(),d=e=>e===e.toUpperCase()?`w`:`b`,f=e=>e.toLowerCase(),p=e=>e===`w`?`b`:`w`,m=e=>e&63,h=e=>e>>6&63,g=e=>e>>12,_=(e,t,n=0)=>e|t<<6|n<<12,v=[`p`,`n`,`b`,`r`,`q`],y={n:1,b:2,r:3,q:4},b=`rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1`;function x(e){let[t,n,r,i,a]=e.trim().split(/\s+/),o=[];for(let e of t.replace(/\//g,``))if(/\d/.test(e))for(let t=0;t<+e;t++)o.push(null);else o.push(e);if(o.length!==64)throw Error(`FEN 판 모양이 틀림`);let s=0;r.includes(`K`)&&(s|=1),r.includes(`Q`)&&(s|=2),r.includes(`k`)&&(s|=4),r.includes(`q`)&&(s|=8);let c=i&&i!==`-`?`abcdefgh`.indexOf(i[0])+(8-i[1])*8:-1;return{b:o,turn:n===`b`?`b`:`w`,castle:s,ep:c,half:a?+a:0}}var S=e=>e.b.map(e=>e??`.`).join(``)+e.turn+e.castle+e.ep,C=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]],w=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]],T=[[-1,0],[1,0],[0,-1],[0,1]],E=[[-1,-1],[-1,1],[1,-1],[1,1]],D=(e,t)=>e>=0&&e<8&&t>=0&&t<8;function O(e,t,n){let r=t>>3,i=t&7,a=n===`w`,o=r+(a?1:-1),s=a?`P`:`p`;if(D(o,i-1)&&e[o*8+i-1]===s||D(o,i+1)&&e[o*8+i+1]===s)return!0;let c=a?`N`:`n`;for(let[t,n]of C)if(D(r+t,i+n)&&e[(r+t)*8+i+n]===c)return!0;let l=a?`K`:`k`;for(let[t,n]of w)if(D(r+t,i+n)&&e[(r+t)*8+i+n]===l)return!0;let[u,d,f]=a?[`R`,`B`,`Q`]:[`r`,`b`,`q`];for(let[t,n]of T)for(let a=1;D(r+t*a,i+n*a);a++){let o=e[(r+t*a)*8+i+n*a];if(o){if(o===u||o===f)return!0;break}}for(let[t,n]of E)for(let a=1;D(r+t*a,i+n*a);a++){let o=e[(r+t*a)*8+i+n*a];if(o){if(o===d||o===f)return!0;break}}return!1}var k=(e,t)=>e.indexOf(t===`w`?`K`:`k`),A=(e,t=e.turn)=>O(e.b,k(e.b,t),p(t));function ee(e,t,n=!1){let{b:r,turn:i}=e,a=i===`w`;for(let o=0;o<64;o++){let s=r[o];if(!s||d(s)!==i)continue;let c=o>>3,l=o&7,u=f(s),p=e=>{let t=r[e];return!!t&&d(t)!==i};if(u===`p`){let i=a?-1:1,s=a?0:7,u=e=>{if(e>>3===s)for(let n=4;n>=1;n--)t.push(_(o,e,n));else t.push(_(o,e))},d=o+i*8;if(!n&&D(c+i,l)&&!r[d]){u(d);let e=a?6:1,n=o+i*16;c===e&&!r[n]&&t.push(_(o,n))}for(let n of[-1,1]){if(!D(c+i,l+n))continue;let r=(c+i)*8+l+n;p(r)?u(r):r===e.ep&&t.push(_(o,r))}continue}if(u===`n`||u===`k`){for(let[e,i]of u===`n`?C:w){if(!D(c+e,l+i))continue;let a=(c+e)*8+l+i;(p(a)||!n&&!r[a])&&t.push(_(o,a))}u===`k`&&!n&&j(e,o,t);continue}let m=u===`r`?T:u===`b`?E:[...T,...E];for(let[e,i]of m)for(let a=1;D(c+e*a,l+i*a);a++){let s=(c+e*a)*8+l+i*a;if(!r[s])n||t.push(_(o,s));else{p(s)&&t.push(_(o,s));break}}}}function j(e,t,n){let{b:r,turn:i,castle:a}=e,o=i===`w`,s=o?60:4;if(t!==s)return;let c=p(i);a&(o?1:4)&&!r[s+1]&&!r[s+2]&&r[s+3]===(o?`R`:`r`)&&(O(r,s,c)||O(r,s+1,c)||O(r,s+2,c)||n.push(_(s,s+2))),a&(o?2:8)&&!r[s-1]&&!r[s-2]&&!r[s-3]&&r[s-4]===(o?`R`:`r`)&&(O(r,s,c)||O(r,s-1,c)||O(r,s-2,c)||n.push(_(s,s-2)))}var M={60:3,63:1,56:2,4:12,7:4,0:8};function te(e,t){let n=m(t),r=h(t),i=e.b,a=i[n],o=f(a),s={cap:i[r],capSq:r,castle:e.castle,ep:e.ep,half:e.half,moved:a};o===`p`&&r===e.ep&&!i[r]&&(s.capSq=r+(d(a)===`w`?8:-8),s.cap=i[s.capSq],i[s.capSq]=null),i[r]=a,i[n]=null;let c=g(t);if(c&&(i[r]=d(a)===`w`?v[c].toUpperCase():v[c]),o===`k`&&Math.abs(r-n)===2){let e=r>n,t=e?n+3:n-4,a=e?n+1:n-1;i[a]=i[t],i[t]=null}return e.castle&=~((M[n]??0)|(M[r]??0)),e.ep=o===`p`&&Math.abs(r-n)===16?(n+r)/2:-1,e.half=o===`p`||s.cap?0:e.half+1,e.turn=p(e.turn),s}function N(e,t,n){let r=m(t),i=h(t),a=e.b;if(a[r]=n.moved,a[i]=null,n.cap&&(a[n.capSq]=n.cap),f(n.moved)===`k`&&Math.abs(i-r)===2){let e=i>r,t=e?r+3:r-4,n=e?r+1:r-1;a[t]=a[n],a[n]=null}e.castle=n.castle,e.ep=n.ep,e.half=n.half,e.turn=p(e.turn)}function P(e,t=!1){let n=[];ee(e,n,t);let r=e.turn,i=[];for(let t of n){let n=te(e,t);O(e.b,k(e.b,r),p(r))||i.push(t),N(e,t,n)}return i}var ne=e=>({b:e.b.slice(),turn:e.turn,castle:e.castle,ep:e.ep,half:e.half});function re(e=b){let t=x(e);return{...t,moves:[],keys:[S(t)],result:null,reason:null}}function ie(e){let t=e.filter(e=>e&&f(e)!==`k`);return!t.length||t.length===1&&(f(t[0])===`n`||f(t[0])===`b`)}function ae(e,t){if(e.result||!P(e).includes(t))return null;let n=ne(e);te(n,t);let r=[...e.keys,S(n)],i={...n,moves:[...e.moves,t],keys:r,result:null,reason:null};return P(n).length?n.half>=100?(i.result=`draw`,i.reason=`50수 규칙`):r.filter(e=>e===r[r.length-1]).length>=3?(i.result=`draw`,i.reason=`3회 반복`):ie(n.b)&&(i.result=`draw`,i.reason=`기물 부족`):A(n)?(i.result=e.turn,i.reason=`체크메이트`):(i.result=`draw`,i.reason=`스테일메이트`),i}function oe(e,t=b){let n=re(t);for(let t of e){let e=ae(n,t);if(!e)throw Error(`둘 수 없는 수: ${t}`);n=e}return n}function se(e){let t={p:8,n:2,b:2,r:2,q:1},n={w:[],b:[]};for(let r of[`w`,`b`]){let i={};for(let t of e.b)t&&d(t)===r&&(i[f(t)]=(i[f(t)]??0)+1);let a=0;for(let e of[`q`,`r`,`b`,`n`])a+=Math.max(0,(i[e]??0)-t[e]);for(let e of[`q`,`r`,`b`,`n`,`p`]){let o=e===`p`?t.p-(i.p??0)-a:Math.max(0,t[e]-(i[e]??0));for(let t=0;t<o;t++)n[r].push(e)}}return n}var ce=16384,le=16392,ue=1.5,de=[`마상마상`,`상마상마`,`마상상마`,`상마마상`],fe=[[`h`,`e`,`h`,`e`],[`e`,`h`,`e`,`h`],[`h`,`e`,`e`,`h`],[`e`,`h`,`h`,`e`]],pe={k:0,a:3,e:3,h:5,r:13,c:7,p:2},me=e=>e===e.toUpperCase()?`c`:`h`,he=e=>e.toLowerCase(),ge=e=>e===`c`?`h`:`c`,_e=(e,t)=>e===`c`?t.toUpperCase():t,ve=e=>e&127,ye=e=>e>>7&127,be=(e,t)=>e|t<<7,xe=e=>e>=16384&&e<16388,Se=e=>Math.floor(e/9),Ce=e=>e%9,F=(e,t)=>e>=0&&e<10&&t>=0&&t<9?e*9+t:-1,we=(e,t)=>t>=3&&t<=5&&(e>=0&&e<=2||e>=7&&e<=9),Te=(e,t)=>e<=2&&t<=2||e>=7&&t>=7;function Ee(e,t,n,r){if(!we(e,t)||!we(n,r)||!Te(e,n))return!1;let i=(e,t)=>t===4&&(e===1||e===8);return i(e,t)||i(n,r)}var De=(e,t,n)=>n>=3&&n<=5&&(e===`h`?t>=0&&t<=2:t>=7&&t<=9);function Oe(){let e=Array(90).fill(null),t=(t,n)=>{e[F(n,0)]=_e(t,`r`),e[F(n,8)]=_e(t,`r`),e[F(n,3)]=_e(t,`a`),e[F(n,5)]=_e(t,`a`)};t(`h`,0),t(`c`,9),e[F(1,4)]=`k`,e[F(8,4)]=`K`;for(let t of[1,7])e[F(2,t)]=`c`,e[F(7,t)]=`C`;for(let t of[0,2,4,6,8])e[F(3,t)]=`p`,e[F(6,t)]=`P`;return e}function ke(e,t,n){let r=t===`c`?[1,2,6,7]:[7,6,2,1],i=t===`c`?9:0;fe[n].forEach((n,a)=>e[F(i,r[a])]=_e(t,n))}function Ae(){return{b:Oe(),turn:`c`,moves:[],setup:[null,null],keys:[],passes:0,plies:0,result:null,reason:null,score:null}}var je=e=>e.setup[0]===null||e.setup[1]===null,Me=[[-1,0],[1,0],[0,-1],[0,1]],Ne=[[-1,-1],[-1,1],[1,-1],[1,1]];function Pe(e,t,n,r=!1){let i=e.b,a=e=>e!==null&&me(e)===t,o=(e,t)=>{let o=i[t];a(o)||(!r||o)&&n.push(be(e,t))};for(let e=0;e<90;e++){let s=i[e];if(!s||me(s)!==t)continue;let c=Se(e),l=Ce(e);switch(he(s)){case`k`:case`a`:for(let[n,r]of Me)De(t,c+n,l+r)&&o(e,F(c+n,l+r));for(let[n,r]of Ne)De(t,c+n,l+r)&&Ee(c,l,c+n,l+r)&&o(e,F(c+n,l+r));break;case`r`:for(let[t,n]of Me)for(let r=1;;r++){let a=F(c+t*r,l+n*r);if(a<0||(o(e,a),i[a]))break}if(we(c,l))for(let[t,n]of Ne)for(let r=1;;r++){let a=c+t*(r-1),s=l+n*(r-1);if(!Ee(a,s,a+t,s+n))break;let u=F(a+t,s+n);if(o(e,u),i[u])break}break;case`c`:{let t=(t,o)=>{let s=i[t];return o?s?(!a(s)&&he(s)!==`c`&&n.push(be(e,t)),`stop`):(r||n.push(be(e,t)),`go`):s?he(s)===`c`?`stop`:`screen`:`go`};for(let[e,n]of Me){let r=!1;for(let i=1;;i++){let a=F(c+e*i,l+n*i);if(a<0)break;let o=t(a,r);if(o===`stop`)break;o===`screen`&&(r=!0)}}if(we(c,l))for(let[e,n]of Ne){let r=!1;for(let i=1;;i++){let a=c+e*(i-1),o=l+n*(i-1);if(!Ee(a,o,a+e,o+n))break;let s=t(F(a+e,o+n),r);if(s===`stop`)break;s===`screen`&&(r=!0)}}break}case`h`:for(let[t,n]of Me){let r=F(c+t,l+n);if(!(r<0||i[r]))for(let r of[-1,1]){let i=F(c+2*t+r*n,l+2*n+r*t);i>=0&&o(e,i)}}break;case`e`:for(let[t,n]of Me){let r=F(c+t,l+n);if(!(r<0||i[r]))for(let r of[-1,1]){let a=r*n,s=r*t,u=F(c+2*t+a,l+2*n+s);if(u<0||i[u])continue;let d=F(c+3*t+2*a,l+3*n+2*s);d>=0&&o(e,d)}}break;case`p`:{let n=t===`c`?-1:1;for(let[t,r]of[[n,0],[0,-1],[0,1]]){let n=F(c+t,l+r);n>=0&&o(e,n)}for(let t of[-1,1])Ee(c,l,c+n,l+t)&&o(e,F(c+n,l+t));break}}}}function Fe(e,t){let n=_e(t,`k`),r=t===`c`?[7,8,9]:[0,1,2];for(let t of r)for(let r=3;r<=5;r++)if(e.b[t*9+r]===n)return t*9+r;return-1}function Ie(e,t,n){let r=e.b,i=Se(t),a=Ce(t),o=(e,t)=>{let i=r[e];return i!==null&&me(i)===n&&he(i)===t};for(let[e,t]of Me){let n=!1;for(let s=1;;s++){let c=F(i+e*s,a+t*s);if(c<0)break;let l=r[c];if(l){if(n){if(o(c,`c`))return!0;break}if(o(c,`r`))return!0;if(he(l)===`c`)break;n=!0}}}if(we(i,a))for(let[e,t]of Ne){let n=!1;for(let s=1;;s++){let c=i+e*(s-1),l=a+t*(s-1);if(!Ee(c,l,c+e,l+t))break;let u=F(c+e,l+t),d=r[u];if(d){if(n){if(o(u,`c`))return!0;break}if(o(u,`r`))return!0;if(he(d)===`c`)break;n=!0}}}for(let[e,t]of Me)for(let n of[-1,1]){let s=i-2*e-n*t,c=a-2*t-n*e,l=F(s,c);if(!(l<0||!o(l,`h`))&&!r[F(s+e,c+t)])return!0}for(let[e,t]of Me)for(let n of[-1,1]){let s=n*t,c=n*e,l=i-3*e-2*s,u=a-3*t-2*c,d=F(l,u);if(!(d<0||!o(d,`e`))&&!r[F(l+e,u+t)]&&!r[F(l+2*e+s,u+2*t+c)])return!0}let s=n===`c`?-1:1;for(let[e,t]of[[i-s,a],[i,a-1],[i,a+1]]){let n=F(e,t);if(n>=0&&o(n,`p`))return!0}for(let e of[-1,1]){let t=F(i-s,a-e);if(t>=0&&o(t,`p`)&&Ee(i-s,a-e,i,a))return!0}return!1}var Le=e=>{let t=Fe(e,e.turn);return t>=0&&Ie(e,t,ge(e.turn))};function Re(e,t){let n=ve(t),r=ye(t),i=e.b[r];return e.b[r]=e.b[n],e.b[n]=null,e.turn=ge(e.turn),i}function ze(e,t,n){let r=ve(t),i=ye(t);e.b[r]=e.b[i],e.b[i]=n,e.turn=ge(e.turn)}function Be(e,t=!1){let n=e.turn,r=[];Pe(e,n,r,t);let i=[];for(let t of r){let r=Re(e,t),a=Fe(e,n);a>=0&&!Ie(e,a,ge(n))&&i.push(t),ze(e,t,r)}return i}function Ve(e){let t=Fe(e,`h`),n=Fe(e,`c`);if(t<0||n<0||Ce(t)!==Ce(n))return!1;for(let r=t+9;r<n;r+=9)if(e.b[r])return!1;return!0}function He(e){let t=[0,ue];for(let n of e.b)n&&(t[me(n)===`c`?0:1]+=pe[he(n)]);return t}function Ue(e){let t={k:1,a:2,e:2,h:2,r:2,c:2,p:5},n={c:{...t},h:{...t}};if(je(e))return{c:[],h:[]};for(let t of e.b)t&&n[me(t)][he(t)]--;let r={c:[],h:[]},i=[`r`,`c`,`h`,`e`,`a`,`p`];for(let e of[`c`,`h`])for(let t of i)for(let i=0;i<n[e][t];i++)r[e].push(t);return r}var We=e=>e.b.map(e=>e??`.`).join(``)+e.turn,Ge=e=>!e.result&&!je(e)&&!Le(e);function Ke(e,t){let n=He(e);return{...e,result:n[0]>n[1]?`c`:`h`,reason:t,score:n}}function qe(e,t){if(e.result)return null;if(je(e)){if(!xe(t))return null;let n=t-ce,r=e.b.slice(),i=e.turn;ke(r,i,n);let a=i===`c`?[n,e.setup[1]]:[e.setup[0],n],o={...e,b:r,setup:a,turn:ge(i),moves:[...e.moves,t]};return je(o)||(o.keys=[We(o)]),o}if(t===16392){if(Le(e))return null;let n={...e,turn:ge(e.turn),moves:[...e.moves,t],passes:e.passes+1,plies:e.plies+1};return n.keys=[...e.keys,We(n)],n.passes>=2?Ke(n,`둘 다 쉼`):Je(n)}if(!Be(e).includes(t))return null;let n=e.b.slice(),r={...e,b:n,moves:[...e.moves,t],passes:0,plies:e.plies+1};return Re(r,t),r.keys=[...e.keys,We(r)],Je(r)}function Je(e){if(!Be(e).length&&Le(e))return{...e,result:ge(e.turn),reason:`외통`};if(Ve(e))return{...e,result:`draw`,reason:`빅장`};let t=e.keys[e.keys.length-1];return e.keys.filter(e=>e===t).length>=3?Ke(e,`같은 수 반복`):e.plies>=200?Ke(e,`수 제한`):e}function Ye(e){let t=Ae();for(let n of e){let e=qe(t,n);if(!e)throw Error(`둘 수 없는 수: ${n}`);t=e}return t}var Xe=1e3,Ze=2048,Qe=3e4,$e=[`♠`,`♥`,`♦`,`♣`],et=[`A`,`2`,`3`,`4`,`5`,`6`,`7`,`8`,`9`,`10`,`J`,`Q`,`K`],tt=e=>e>=52,nt=e=>tt(e)?-1:Math.floor(e/13),rt=e=>tt(e)?0:e%13+1,it=e=>e&63,at=e=>(e>>6)-1,ot=(e,t=-1)=>e|t+1<<6,st=e=>e===53||nt(e)===1||nt(e)===2;function ct(e){return e===52?5:e===53?7:rt(e)===2?2:rt(e)===1?nt(e)===0?5:3:0}var lt=e=>rt(e)>=11;function ut(e){return e===52?`흑백 조커`:e===53?`컬러 조커`:$e[nt(e)]+et[rt(e)-1]}function dt(e){let t=e+0x6d2b79f5|0,n=Math.imul(t^t>>>15,t|1);return n^=n+Math.imul(n^n>>>7,n|61),[((n^n>>>14)>>>0)/4294967296,t]}function ft(e,t){let n=e.slice(),r=t;for(let e=n.length-1;e>0;e--){let[t,i]=dt(r);r=i;let a=Math.floor(t*(e+1));[n[e],n[a]]=[n[a],n[e]]}return[n,r]}function pt(){return{deck:[],hands:[[],[]],pile:[],turn:0,attack:0,suit:null,free:!1,rng:0,dealt:!1,moves:[],result:null,reason:null}}var mt=e=>e.pile[e.pile.length-1];function ht(e,t){if(!e.dealt||e.result!==null||!e.hands[e.turn].includes(t)||e.attack>0&&!ct(t))return!1;if(tt(t)||e.free)return!0;let n=mt(e);if(tt(n))return!0;let r=e.suit??nt(n);return nt(t)===r||e.suit===null&&rt(t)===rt(n)}function gt(e){if(e.result!==null)return[];if(!e.dealt)return[Ze];let t=[];for(let n of new Set(e.hands[e.turn]))if(ht(e,n)){if(rt(n)===7)for(let e=0;e<4;e++)t.push(ot(n,e));else t.push(ot(n))}return t.push(Xe),t}function _t(e,t,n){for(let r=0;r<n;r++){if(!e.deck.length){if(e.pile.length<=1)return;let t=e.pile.pop();[e.deck,e.rng]=ft(e.pile,e.rng),e.pile=[t]}e.hands[t].push(e.deck.pop())}}var vt=e=>+(e===0);function yt(e,t){if(e.result!==null)return null;let n={...e,deck:e.deck.slice(),hands:[e.hands[0].slice(),e.hands[1].slice()],pile:e.pile.slice(),moves:[...e.moves,t]};if(!e.dealt){if(t<2048||t>=32048)return null;let e=Array.from({length:54},(e,t)=>t);[n.deck,n.rng]=ft(e,(t-Ze)*0x9e3779b1);for(let e=0;e<7;e++)n.hands[0].push(n.deck.pop()),n.hands[1].push(n.deck.pop());return n.pile=[n.deck.pop()],n.free=tt(n.pile[0]),n.dealt=!0,n}let r=e.turn;if(t===1e3)return _t(n,r,e.attack>0?e.attack:1),n.attack=0,n.turn=vt(r),n.hands[r].length>20?{...n,result:vt(r),reason:`파산 (20장 넘음)`}:bt(n);if(t<0||t>=320)return null;let i=it(t),a=at(t);return i>53||!ht(e,i)||(rt(i)===7?a<0||a>3:a!==-1)?null:(n.hands[r].splice(n.hands[r].indexOf(i),1),n.pile.push(i),n.suit=rt(i)===7?a:null,n.free=tt(i),n.attack=e.attack+ct(i),n.hands[r].length?(n.turn=lt(i)?r:vt(r),bt(n)):{...n,result:r,reason:`카드를 다 냈어요`})}function bt(e){if(e.moves.length<500)return e;let[t,n]=[e.hands[0].length,e.hands[1].length];return{...e,result:t===n?`draw`:t<n?0:1,reason:`수 제한 (적게 든 쪽 승리)`}}function xt(e){let t=pt();for(let n of e){let e=yt(t,n);if(!e)throw Error(`둘 수 없는 수: ${n}`);t=e}return t}var St=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]],Ct=e=>e===`black`?`white`:`black`;function wt(){let e=Array(64).fill(null);return e[27]=`white`,e[36]=`white`,e[28]=`black`,e[35]=`black`,{board:e,turn:`black`,moves:[],result:null,flipped:[]}}function Tt(e,t,n){if(n<0||n>=64||e[n])return[];let r=Math.floor(n/8),i=n%8,a=[];for(let[n,o]of St){let s=[],c=r+n,l=i+o;for(;c>=0&&c<8&&l>=0&&l<8&&e[c*8+l]===Ct(t);)s.push(c*8+l),c+=n,l+=o;s.length&&c>=0&&c<8&&l>=0&&l<8&&e[c*8+l]===t&&a.push(...s)}return a}function Et(e,t){let n=[];for(let r=0;r<64;r++)Tt(e,t,r).length&&n.push(r);return n}function Dt(e){if(e.result)return[];let t=Et(e.board,e.turn);return t.length?t:[64]}var Ot=(e,t)=>e.board.filter(e=>e===t).length;function kt(e,t){if(e.result)return null;let n=Et(e.board,e.turn),r;if(t===64){if(n.length)return null;r={...e,turn:Ct(e.turn),moves:[...e.moves,t],flipped:[]}}else{let n=Tt(e.board,e.turn,t);if(!n.length)return null;let i=e.board.slice();i[t]=e.turn;for(let t of n)i[t]=e.turn;r={...e,board:i,turn:Ct(e.turn),moves:[...e.moves,t],flipped:n}}if(!Et(r.board,r.turn).length&&!Et(r.board,Ct(r.turn)).length){let e=Ot(r,`black`),t=Ot(r,`white`);r.result=e===t?`draw`:e>t?`black`:`white`}return r}function At(e){let t=wt();for(let n of e){let e=kt(t,n);if(!e)throw Error(`둘 수 없는 수: ${n}`);t=e}return t}var jt=[5,4,3,3,2],Mt=[`항공모함`,`전함`,`순양함`,`잠수함`,`구축함`],Nt=4096,Pt=2e4,Ft=e=>+(e===0);function It(e){let t=e*0x9e3779b1|0,n=()=>{t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,t|1);return e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296};for(;;){let e=new Set,t=[],r=!0;for(let i of jt){let a=!1;for(let r=0;r<200&&!a;r++){let r=n()<.5,o=Math.floor(n()*(r?10:10-i+1)),s=Math.floor(n()*(r?10-i+1:10)),c=Array.from({length:i},(e,t)=>r?o*10+s+t:(o+t)*10+s);if(!c.some(t=>e.has(t))){t.push(c);for(let t of c)for(let n=-1;n<=1;n++)for(let r=-1;r<=1;r++){let i=Math.floor(t/10)+n,a=t%10+r;i>=0&&i<10&&a>=0&&a<10&&e.add(i*10+a)}a=!0}}if(!a){r=!1;break}}if(r)return t}}function Lt(){return{fleets:[null,null],shots:[[],[]],turn:0,moves:[],result:null}}var Rt=e=>!e.fleets[0]||!e.fleets[1];function zt(e,t,n){return e.shots[t].includes(n)?e.fleets[Ft(t)]?.some(e=>e.includes(n))?`hit`:`miss`:null}function Bt(e,t){let n=e.fleets[t];if(!n)return[];let r=new Set(e.shots[Ft(t)]);return n.flatMap((e,t)=>e.every(e=>r.has(e))?[t]:[])}function Vt(e){if(e.result!==null)return[];if(Rt(e))return[Nt];let t=new Set(e.shots[e.turn]);return Array.from({length:100},(e,t)=>t).filter(e=>!t.has(e))}function Ht(e,t){if(e.result!==null)return null;let n=e.turn;if(Rt(e)){if(t<4096||t>=24096||e.fleets[n])return null;let r=[e.fleets[0],e.fleets[1]];return r[n]=It(t-Nt),{...e,fleets:r,turn:Ft(n),moves:[...e.moves,t]}}if(t<0||t>=100||e.shots[n].includes(t))return null;let r=[e.shots[0].slice(),e.shots[1].slice()];r[n].push(t);let i={...e,shots:r,turn:Ft(n),moves:[...e.moves,t]};return Bt(i,Ft(n)).length===jt.length&&(i.result=n),i}function Ut(e){let t=Lt();for(let n of e){let e=Ht(t,n);if(!e)throw Error(`둘 수 없는 수: ${n}`);t=e}return t}var Wt=()=>({board:Array(225).fill(null),turn:`black`,moves:[],result:null,line:null}),Gt=e=>e===`black`?`white`:`black`,Kt=(e,t)=>t*15+e,qt=(e,t)=>e>=0&&t>=0&&e<15&&t<15,Jt=(e,t)=>!e.result&&Number.isInteger(t)&&t>=0&&t<225&&e.board[t]===null,Yt=[[1,0],[0,1],[1,1],[1,-1]];function Xt(e,t){let n=e[t];if(!n)return[];let r=t%15,i=Math.floor(t/15),a=[t];for(let[o,s]of Yt){let c=[t];for(let t of[1,-1]){let a=r+o*t,l=i+s*t;for(;qt(a,l)&&e[Kt(a,l)]===n;)c.push(Kt(a,l)),a+=o*t,l+=s*t}c.length>a.length&&(a=c)}return a.sort((e,t)=>e-t)}function Zt(e,t){if(!Jt(e,t))return e;let n=e.board.slice();n[t]=e.turn;let r=[...e.moves,t],i=Xt(n,t);return i.length>=5?{board:n,turn:e.turn,moves:r,result:e.turn,line:i}:r.length===225?{board:n,turn:Gt(e.turn),moves:r,result:`draw`,line:null}:{board:n,turn:Gt(e.turn),moves:r,result:null,line:null}}function Qt(e){let t=Wt();for(let n of e){let e=Zt(t,n);if(e===t)throw Error(`둘 수 없는 수: ${n}`);t=e}return t}var $t=[`직구`,`커브`,`슬라이더`],en=(e,t)=>100+e*16+t,tn=e=>Math.floor((e-100)/16),nn=e=>(e-100)%16,rn=e=>e>=100&&tn(e)<3&&nn(e)<13,an=(e,t)=>1+e*20+t,on=e=>Math.floor((e-1)/20),sn=e=>(e-1)%20,cn=e=>e>=1&&e<100&&on(e)<3&&sn(e)<19,ln=e=>(e-9)*20,un=e=>e<9,dn=e=>e<9?Math.floor(e/3):e===9?-1:e===10?3:1,fn=()=>({inning:0,half:0,outs:0,balls:0,strikes:0,bases:[!1,!1,!1],runs:[0,0],halfBase:0,pending:null,moves:[],result:null,reason:null,last:null}),pn=e=>+(e.half===0),mn=e=>e.half,hn=e=>e.pending===null?mn(e):pn(e);function gn(e){if(e.result!==null)return[];let t=[];if(e.pending===null)for(let e=0;e<3;e++)for(let n=0;n<13;n++)t.push(en(e,n));else{t.push(0);for(let e=0;e<3;e++)for(let n=0;n<19;n++)t.push(an(e,n))}return t}function _n(e,t,n){let r=e*0x9e3779b1^t*97+7^n*131+3;return r=Math.imul(r^r>>>16,73244475),r=Math.imul(r^r>>>16,73244475),((r^r>>>16)>>>0)/4294967296}function vn(e,t){let n=Math.abs(ln(sn(t))),r=n<=20?3:n<=50?2:+(n<=90);if(r===0)return 0;let i=nn(e),a=Math.abs(dn(i)-on(t));if(a>=2)return 0;let o=r+ +(a===0)-+!un(i);return Math.max(0,o)}function yn(e,t,n){if(t===0)return un(nn(e))?`strike`:`ball`;let r=vn(e,t);if(r<=0)return`whiff`;let i=_n(n,e,t),a=Math.abs(ln(sn(t)));return r===1?a>=50||i<.5?`foul`:`out`:r===2?i<.42?`single`:i<.55?`double`:i<.7?`foul`:`out`:r===3?i<.4?`single`:i<.62?`double`:i<.67?`triple`:i<.82?`homer`:`out`:i<.3?`single`:i<.55?`double`:i<.62?`triple`:i<.92?`homer`:`out`}function bn(e,t){let n=0,r=[!1,!1,!1];for(let i=2;i>=0;i--)e[i]&&(i+t>=3?n++:r[i+t]=!0);return t>=4?n++:r[t-1]=!0,{bases:r,scored:n}}function xn(e){let[t,n,r]=e;return{bases:[!0,t||n,t&&n||r],scored:t&&n&&r?1:0}}function Sn(e,t){if(e.result!==null||!Number.isInteger(t))return null;let n=[...e.moves,t];if(e.pending===null)return rn(t)?{...e,pending:t,moves:n}:null;if(t!==0&&!cn(t))return null;let r=e.pending,i=yn(r,t,n.length),{outs:a,balls:o,strikes:s,bases:c}=e,l=0,u=!1;switch(i){case`ball`:o++,o>=4&&(i=`walk`,{bases:c,scored:l}=xn(c),u=!0);break;case`strike`:case`whiff`:s++,s>=3&&(i=`strikeout`,a++,u=!0);break;case`foul`:s<2&&s++;break;case`out`:a++,u=!0;break;default:{let e={single:1,double:2,triple:3,homer:4}[i];({bases:c,scored:l}=bn(c,e)),u=!0}}u&&(o=0,s=0);let d=[...e.runs],f=pn(e);d[f]+=l;let{inning:p,half:m,halfBase:h}=e,g=null,_=null,v=d[f]-e.halfBase;return m===1&&d[0]>d[1]?(g=0,_=`끝내기`):(a>=3||v>=10)&&(a=0,o=0,s=0,c=[!1,!1,!1],m===0?m=1:d[0]===d[1]?p+1>=3?(g=`draw`,_=`연장 끝 동점`):(p++,m=0):(g=d[0]>d[1]?0:1,_=`경기 끝`),h=d[+(m===0)]),{inning:p,half:m,outs:a,balls:o,strikes:s,bases:c,runs:d,halfBase:h,pending:null,moves:n,result:g,reason:_,last:{pitch:r,swing:t,outcome:i,scored:l}}}function Cn(e){let t=fn();for(let n of e){let e=Sn(t,n);if(!e)throw Error(`bad move ${n}`);t=e}return t}var wn=(e,t)=>Array.from({length:t},(t,n)=>e+n),Tn={omok:{id:`omok`,name:`오목`,sides:[`흑`,`백`],init:Wt,play:(e,t)=>{let n=Zt(e,t);return n===e?null:n},toMove:e=>e.turn===`black`?0:1,winner:e=>e.result===`draw`?`draw`:e.result?e.result===`black`?0:1:null,replay:Qt,legal:e=>e.result?[]:e.board.flatMap((e,t)=>e?[]:[t]),fixed:0},chess:{id:`chess`,name:`체스`,sides:[`백`,`흑`],init:()=>re(),play:ae,toMove:e=>e.turn===`w`?0:1,winner:e=>e.result===`draw`?`draw`:e.result?e.result===`w`?0:1:null,replay:e=>oe(e),legal:e=>e.result?[]:P(e),fixed:0},janggi:{id:`janggi`,name:`장기`,sides:[`초`,`한`],init:Ae,play:qe,toMove:e=>e.turn===`c`?0:1,winner:e=>e.result===`draw`?`draw`:e.result?e.result===`c`?0:1:null,replay:Ye,legal:e=>e.result?[]:je(e)?wn(ce,4):[...Be(e),...Ge(e)?[le]:[]],fixed:0},onecard:{id:`onecard`,name:`원카드`,sides:[`선공`,`후공`],init:pt,play:yt,toMove:e=>e.turn,winner:e=>e.result,replay:xt,legal:e=>e.result===null?e.dealt?gt(e):wn(Ze,Qe):[],fixed:1},othello:{id:`othello`,name:`오셀로`,sides:[`흑`,`백`],init:wt,play:kt,toMove:e=>e.turn===`black`?0:1,winner:e=>e.result===`draw`?`draw`:e.result?e.result===`black`?0:1:null,replay:At,legal:Dt,auto:e=>{let t=Dt(e);return t.length===1&&t[0]===64?64:null},fixed:0},battle:{id:`battle`,name:`배틀십`,sides:[`선공`,`후공`],init:Lt,play:Ht,toMove:e=>e.turn,winner:e=>e.result,replay:Ut,legal:e=>e.result===null?Rt(e)?wn(Nt,Pt):Vt(e):[],fixed:2},baseball:{id:`baseball`,name:`야구`,sides:[`홈`,`원정`],init:fn,play:Sn,toMove:hn,winner:e=>e.result,replay:Cn,legal:gn,fixed:0}},En=e=>typeof e==`string`&&Object.hasOwn(Tn,e);function Dn(e,t,n){let r=e.init(),i=[];for(let n of t.moves)i.push({who:e.toMove(r),auto:e.auto?.(r)===n}),r=e.play(r,n)??r;for(let t=i.length-1;t>=e.fixed;t--)if((n===null||i[t].who===n)&&!i[t].auto)return t;return-1}var On=(e,t,n)=>Dn(e,t,n)>=0;function kn(e,t,n){let r=Dn(e,t,n);return r<0?t:e.replay(t.moves.slice(0,r))}var An=[`좋은 수!`,`흠…`,`잘 부탁해요`,`한 판 더?`,`GG`],jn=e=>e===`undo`||e===`rematch`,Mn=e=>e===`host`||e===`guest`,I=(e,t,n)=>typeof e==`number`&&Number.isInteger(e)&&e>=t&&e<=n,Nn=e=>e.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g,` `).trim().slice(0,120);function Pn(e){if(e.length>65536)return null;let t;try{t=JSON.parse(e)}catch{return null}if(!t||typeof t!=`object`)return null;let n=t;switch(n.t){case`hello`:return I(n.v,0,1e6)&&typeof n.name==`string`?{t:`hello`,v:n.v,name:n.name.replace(/[\u0000-\u001f\u007f]/g,``).slice(0,16)}:null;case`start`:return En(n.game)&&typeof n.guestFirst==`boolean`&&I(n.round,1,1e6)&&I(n.e,0,1e9)?{t:`start`,game:n.game,guestFirst:n.guestFirst,round:n.round,e:n.e}:null;case`move`:return I(n.i,0,32768)&&I(n.n,0,2e3)&&I(n.r,1,1e6)&&I(n.e,0,1e9)?{t:`move`,i:n.i,n:n.n,r:n.r,e:n.e}:null;case`syncReq`:return{t:`syncReq`};case`sync`:return En(n.game)&&Array.isArray(n.moves)&&n.moves.length<=2e3&&n.moves.every(e=>I(e,0,32768))&&typeof n.guestFirst==`boolean`&&I(n.round,1,1e6)&&(n.resigned===null||Mn(n.resigned))&&I(n.e,0,1e9)&&(n.ask===null||typeof n.ask==`object`&&jn(n.ask.what)&&Mn(n.ask.by))?{t:`sync`,game:n.game,moves:n.moves,guestFirst:n.guestFirst,round:n.round,resigned:n.resigned,ask:n.ask?{what:n.ask.what,by:n.ask.by}:null,e:n.e}:null;case`ask`:return jn(n.what)&&I(n.r,1,1e6)&&I(n.n,0,2e3)&&I(n.e,0,1e9)?{t:`ask`,what:n.what,r:n.r,n:n.n,e:n.e}:null;case`answer`:return(n.what===`undo`||n.what===`rematch`)&&typeof n.ok==`boolean`&&I(n.r,1,1e6)&&I(n.n,0,2e3)&&I(n.e,0,1e9)?{t:`answer`,what:n.what,ok:n.ok,r:n.r,n:n.n,e:n.e}:null;case`resign`:return I(n.r,1,1e6)&&I(n.e,0,1e9)?{t:`resign`,r:n.r,e:n.e}:null;case`emote`:return An.includes(n.id)?{t:`emote`,id:n.id}:null;case`chat`:{let e=typeof n.text==`string`?Nn(n.text):``;return e?{t:`chat`,text:e}:null}}return null}var Fn=`ice-board/lang`;function In(){try{let e=localStorage.getItem(Fn);if(e===`ko`||e===`en`)return e}catch{}let e=typeof navigator<`u`?navigator.language:`ko`;return/^ko\b/i.test(e??``)?`ko`:`en`}var Ln=In(),Rn=new Set;typeof document<`u`&&(document.documentElement.lang=Ln);var zn=()=>Ln;function Bn(e){if(e!==Ln){Ln=e;try{localStorage.setItem(Fn,e)}catch{}document.documentElement.lang=e,Rn.forEach(e=>e())}}function Vn(){return(0,l.useSyncExternalStore)(e=>(Rn.add(e),()=>Rn.delete(e)),zn,zn)}var L=(e,t)=>Ln===`en`?t:e,Hn={체크메이트:`Checkmate`,스테일메이트:`Stalemate`,"50수 규칙":`50-move rule`,"3회 반복":`Threefold repetition`,"기물 부족":`Insufficient material`,외통:`Checkmate`,빅장:`Facing generals`,"둘 다 쉼":`Both passed`,"같은 수 반복":`Repetition`,"수 제한":`Move limit`,한수쉼:`Pass`,"카드를 다 냈어요":`Played all cards`,"파산 (20장 넘음)":`Bust (over 20 cards)`,"수 제한 (적게 든 쪽 승리)":`Move limit (fewer cards wins)`,"좋은 수!":`Nice move!`,"흠…":`Hmm…`,"잘 부탁해요":`Good luck!`,"한 판 더?":`Rematch?`,"응답 코드예요. 상대에게 받은 초대 코드를 넣어 주세요":`That's an answer code. Enter the invite code you received`,"초대 코드예요. 상대가 보낸 응답 코드를 넣어 주세요":`That's an invite code. Enter the answer code your opponent sent`,"접속 코드가 아니에요. 처음부터 끝까지 다 복사됐는지 확인해 주세요":`Not a connection code. Make sure you copied all of it`,"코드가 잘렸거나 바뀌었어요. 다시 복사해 주세요":`The code is cut off or changed. Please copy it again`,끝내기:`Walk-off`,"경기 끝":`Final`,"연장 끝 동점":`Tied after extras`,"상대가 무르기를 거절했어요":`Opponent declined the undo`,"상대가 새 판을 거절했어요":`Opponent declined the rematch`},Un=e=>Ln===`en`?Hn[e]??e:e,Wn=`modulepreload`,Gn=function(e,t){return new URL(e,t).href},Kn={},qn={},Jn=function(e){return e.pathname.endsWith(`.css`)},Yn=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},Xn=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=Gn(t,n);let r=s(t),i=Jn(r);return Yn(Kn,r.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=i?e.styles:e.all,n=i?qn[r.href]:void 0;if(!n&&t.has(r.href))return;let o=document.createElement(`link`);if(o.rel=i?`stylesheet`:Wn,i||(o.as=`script`),o.crossOrigin=``,o.href=r.href,a&&o.setAttribute(`nonce`,a),n&&delete qn[r.href],n?.isConnected?n.replaceWith(o):document.head.appendChild(o),i)return new Promise((e,t)=>{let n=i=>{o.removeEventListener(`load`,n),o.removeEventListener(`error`,n),i.type===`error`?(qn[r.href]=o,t(Error(`Unable to preload CSS for ${r}`))):e(i)};o.addEventListener(`load`,n),o.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})},Zn=`23456789ABCDEFGHJKMNPQRSTUVWXYZ`,Qn=`ice-board-0x1ce-`,$n={iceServers:[{urls:`stun:stun.l.google.com:19302`},{urls:`stun:stun.cloudflare.com:3478`}]},er=3e4,tr=18e4,nr=1e4,rr=6e3,ir=`\0bye`,ar=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),e=>Zn[e%31]).join(``);function or(e){let t=e.match(/#room=([A-Za-z0-9]+)/),n=(t?t[1]:e).replace(/[\s-]/g,``).toUpperCase();return n.length===6&&[...n].every(e=>Zn.includes(e))?n:null}function sr(e){return e===`peer-unavailable`?L(`방을 찾지 못했어요. 방 번호를 확인하거나 방장에게 새 방을 만들어 달라고 해 주세요`,`Room not found. Check the room code or ask the host to create a new room.`):e===`browser-incompatible`?L(`이 브라우저에서는 직접 연결을 쓸 수 없어요. 다른 브라우저로 열어 주세요`,`This browser doesn't support direct connections. Please open it in another browser.`):L(`연결 서버에 닿지 못했어요. 잠시 뒤 다시 하거나 아래 [코드로 연결]을 써 주세요`,`Couldn't reach the connection server. Try again later or use [Connect with codes] below.`)}var cr=15e3,lr=new Set([`network`,`socket-error`,`socket-closed`,`disconnected`]);async function ur(e){let{Peer:t}=await Xn(async()=>{let{Peer:e}=await import(`./bundler-BVrr8Hdq.js`);return{Peer:e}},__vite__mapDeps([0,1]),import.meta.url),n=e?new t(e,{config:$n,debug:0}):new t({config:$n,debug:0});try{await new Promise((e,t)=>{let r=setTimeout(()=>t({type:`timeout`}),cr);n.once(`open`,()=>{clearTimeout(r),e()}),n.once(`error`,e=>{clearTimeout(r),t(e)})})}catch(e){throw n.destroy(),e}return n}var dr=class e{peer;code;room;state=`waiting`;onState=()=>{};problem=null;conn=null;inbox=[];handler=null;opened=!1;token;timer;deadline;tries=0;grace;backoff=1e3;again;constructor(e,t,n=null){this.peer=e,this.code=t,this.room=n,this.token=n?ar()+ar():null,globalThis.__iceLinks?.push(this),e.on(`error`,e=>{if(this.opened)return;let t=e.type??``;lr.has(t)||t!==`webrtc`&&t!==`negotiation-failed`&&(this.problem=sr(t),this.set(`failed`))}),e.on(`disconnected`,()=>this.rejoin()),e.on(`open`,()=>{this.backoff=1e3,this.room&&this.state===`unstable`&&!this.conn&&this.retry()}),addEventListener(`online`,this.wake),document.addEventListener(`visibilitychange`,this.wake),addEventListener(`pagehide`,this.farewell)}get done(){return this.state===`closed`||this.state===`failed`}rejoin(){this.done||this.peer.destroyed||(clearTimeout(this.again),this.again=setTimeout(()=>{this.peer.disconnected&&!this.peer.destroyed&&!this.done&&this.peer.reconnect()},this.backoff),this.backoff=Math.min(15e3,this.backoff*2))}wake=()=>{document.visibilityState===`hidden`||this.done||(this.peer.disconnected&&!this.peer.destroyed?(this.backoff=1e3,clearTimeout(this.again),this.peer.reconnect()):this.room&&this.state===`unstable`&&!this.conn&&this.retry())};farewell=()=>{this.conn?.open&&this.conn.send(ir)};get pc(){return this.conn?.peerConnection??null}static async host(){for(let t=0;;t++){let n=ar();try{let t=new e(await ur(Qn+n),n);return t.peer.on(`connection`,e=>t.incoming(e)),t}catch(e){if(e.type!==`unavailable-id`||t>=4)throw Error(sr(e.type??``))}}}static async join(t){let n;try{n=await ur()}catch(e){throw Error(sr(e.type??``))}let r=new e(n,null,t);return r.use(r.dial()),r}dial(){return this.peer.connect(Qn+this.room,{reliable:!0,serialization:`raw`,metadata:{token:this.token}})}incoming(e){if(this.done)return void e.close();let t=e.metadata?.token;if(!this.opened)return this.conn?.close(),this.token=typeof t==`string`?t:null,this.use(e);if(!this.token||t!==this.token)return void e.close();let n=this.conn;this.conn=null,n?.close(),this.use(e)}retry(){if(!(this.done||!this.room||this.conn)){if(this.peer.disconnected)return this.wake();this.use(this.dial())}}use(e){this.conn=e;let t=this.opened;t||this.set(`connecting`),clearTimeout(this.timer),this.timer=setTimeout(()=>{this.conn!==e||e.open||(t?(this.conn=null,e.close(),this.redial()):this.code?this.backToWaiting(e):this.set(`failed`))},t?nr:er),e.on(`open`,()=>{if(this.conn!==e)return;this.opened=!0,clearTimeout(this.timer),clearTimeout(this.deadline),this.deadline=void 0,this.tries=0,clearTimeout(this.grace),this.set(`open`);let t=e.peerConnection;t?.addEventListener(`connectionstatechange`,()=>{if(this.conn!==e)return;let n=t.connectionState;n===`failed`?this.lost(e):n===`disconnected`?(this.set(`unstable`),clearTimeout(this.grace),this.grace=setTimeout(()=>this.lost(e),rr)):n===`connected`&&(clearTimeout(this.grace),this.set(`open`))})}),e.on(`data`,t=>{if(this.conn!==e)return;if(t===ir){this.conn=null,this.set(`closed`);return}let n=typeof t==`string`?Pn(t):null;n&&(this.handler?this.handler(n):this.inbox.push(n))}),e.on(`close`,()=>{this.conn===e&&(this.opened?this.lost(e):this.code||this.set(`closed`))}),e.on(`error`,()=>{if(this.conn===e){if(this.opened)return this.lost(e);this.code?this.backToWaiting(e):this.set(`failed`)}})}lost(e){this.conn!==e||this.done||(this.conn=null,clearTimeout(this.grace),clearTimeout(this.timer),e.close(),this.set(`unstable`),this.deadline===void 0&&(this.deadline=setTimeout(()=>{this.state===`unstable`&&this.set(`closed`)},tr)),this.redial())}redial(){this.room&&!this.done&&(clearTimeout(this.timer),this.timer=setTimeout(()=>this.retry(),this.tries++===0?0:2e3))}backToWaiting(e){clearTimeout(this.timer),e.close(),this.conn===e&&(this.conn=null),this.done||(this.state=`waiting`,this.onState(`waiting`))}set(e){this.state===e||this.done||(this.state=e,this.onState(e),this.done&&this.cleanup())}cleanup(){clearTimeout(this.timer),clearTimeout(this.deadline),clearTimeout(this.grace),clearTimeout(this.again),removeEventListener(`online`,this.wake),document.removeEventListener(`visibilitychange`,this.wake),removeEventListener(`pagehide`,this.farewell)}listen(e){if(this.handler=e,!e)return;let t=this.inbox;this.inbox=[],t.forEach(e)}send(e){this.conn?.open&&this.conn.send(JSON.stringify(e))}close(){let e=this.conn;this.conn=null,this.state=`closed`,this.cleanup(),e?.open&&e.send(ir),setTimeout(()=>{e?.close(),this.peer.destroy()},e?.open?150:0)}},fr={invite:`ICE2I`,answer:`ICE2A`},pr={invite:`ICE1I`,answer:`ICE1A`};function mr(e){let t=``;for(let n of e)t+=String.fromCharCode(n);return btoa(t).replace(/\+/g,`-`).replace(/\//g,`_`).replace(/=+$/,``)}function hr(e){let t=e.replace(/-/g,`+`).replace(/_/g,`/`);return t.length%4==1&&(t=t.slice(0,-1)),t+=`=`.repeat((4-t.length%4)%4),Uint8Array.from(atob(t),e=>e.charCodeAt(0))}async function gr(e,t){let n=new Blob([e]).stream().pipeThrough(t);return new Uint8Array(await new Response(n).arrayBuffer())}var _r=[`actpass`,`active`,`passive`],vr=[4,4,16,16,16],yr=e=>e===1||e===4,br=10;function xr(e){let t=e.split(`%`)[0];if(!/^[0-9a-f:]+$/i.test(t)||!t.includes(`:`))return null;let[n,r,i]=t.split(`::`);if(i!==void 0)return null;let a=n?n.split(`:`):[],o=r!==void 0&&r?r.split(`:`):[],s=r===void 0?0:8-a.length-o.length;if(s<0||r===void 0&&a.length!==8)return null;let c=[...a,...Array(s).fill(`0`),...o];return c.length!==8||c.some(e=>!/^[0-9a-f]{1,4}$/i.test(e))?null:c.flatMap(e=>{let t=parseInt(e,16);return[t>>8,t&255]})}var Sr=/^[\x21-\x7e]{1,255}$/,Cr=/^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i;function wr(e){let t=e.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);if(!t)return!1;let n=t.slice(1).map(Number);return n.some(e=>e>255)?!1:n[0]===10||n[0]===172&&n[1]>=16&&n[1]<=31||n[0]===192&&n[1]===168}function Tr(e,t){let n=t=>e.match(RegExp(`^a=${t}:(.+)$`,`m`))?.[1]?.trim(),r=n(`ice-ufrag`),i=n(`ice-pwd`),a=n(`fingerprint`),o=n(`setup`);if(!r||!i||!a||!o||!Sr.test(r)||!Sr.test(i)||!_r.includes(o))return null;let[s,c]=a.split(` `);if(s.toLowerCase()!==`sha-256`||!c)return null;let l=c.split(`:`).map(e=>parseInt(e,16));if(l.length!==32||l.some(e=>!(e>=0&&e<=255)))return null;let u=[];for(let t of e.matchAll(/^a=candidate:(.+)$/gm)){let e=t[1].trim().split(/\s+/);if(e.length<8||e[1]!==`1`||e[2].toLowerCase()!==`udp`)continue;let n=+e[5];if(!(n>0&&n<65536))continue;let r=e[4].match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/),i=e[4].match(Cr),a=r||i||/^fe80:/i.test(e[4])?null:xr(e[4]);a&&(e[7]===`host`||e[7]===`srflx`)?u.push({t:e[7]===`host`?3:4,addr:a,port:n}):r&&(e[7]===`host`||e[7]===`srflx`)?u.push({t:e[7]===`host`?0:1,addr:r.slice(1).map(Number),port:n}):i&&e[7]===`host`&&u.push({t:2,addr:i.slice(1).join(``).match(/../g).map(e=>parseInt(e,16)),port:n})}let d=new Set,f=u.filter(e=>{let t=`${e.addr}:${e.port}`;return!d.has(t)&&(d.add(t),!0)});if(!f.length)return null;let p=t&&wr(t)?f.filter(e=>e.t===2).map(e=>({t:0,addr:t.trim().split(`.`).map(Number),port:e.port})):[];return{setup:o,ufrag:r,pwd:i,fp:l,cands:[...f.filter(e=>yr(e.t)),...p,...f.filter(e=>!yr(e.t))].slice(0,br)}}function Er(e){let t=[_r.indexOf(e.setup)];for(let n of[e.ufrag,e.pwd]){t.push(n.length);for(let e of n)t.push(e.charCodeAt(0))}t.push(...e.fp,e.cands.length);for(let n of e.cands)t.push(n.t,...n.addr,n.port>>8,n.port&255);return Uint8Array.from(t)}function Dr(e){let t=0,n=n=>{if(t+n>e.length)throw Error(`짧음`)},r=()=>(n(1),e[t++]),i=()=>{let i=r();n(i);let a=String.fromCharCode(...e.slice(t,t+i));if(t+=i,!Sr.test(a))throw Error(`글자`);return a},a=_r[r()];if(!a)throw Error(`역할`);let o=i(),s=i();n(32);let c=[...e.slice(t,t+32)];t+=32;let l=r();if(!l||l>br)throw Error(`후보`);let u=[];for(let i=0;i<l;i++){let i=r();if(i>4)throw Error(`후보 종류`);let a=vr[i];n(a+2);let o=[...e.slice(t,t+a)];t+=a;let s=e[t]<<8|e[t+1];t+=2,u.push({t:i,addr:o,port:s})}return{setup:a,ufrag:o,pwd:s,fp:c,cands:u}}function Or(e){let t=e=>e.toString(16).padStart(2,`0`),n=[`v=0`,`o=- ${Date.now()} 2 IN IP4 127.0.0.1`,`s=-`,`t=0 0`,`a=group:BUNDLE 0`,`a=msid-semantic: WMS`,`m=application 9 UDP/DTLS/SCTP webrtc-datachannel`,`c=IN IP4 0.0.0.0`,`a=ice-ufrag:${e.ufrag}`,`a=ice-pwd:${e.pwd}`,`a=fingerprint:sha-256 ${e.fp.map(e=>t(e).toUpperCase()).join(`:`)}`,`a=setup:${e.setup}`,`a=mid:0`,`a=sctp-port:5000`,`a=max-message-size:262144`];return e.cands.forEach((e,r)=>{let i=e.t===2?e.addr.map(t).join(``).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,`$1-$2-$3-$4-$5`)+`.local`:e.t>=3?Array.from({length:8},(t,n)=>(e.addr[n*2]<<8|e.addr[n*2+1]).toString(16)).join(`:`):e.addr.join(`.`),a=yr(e.t),o=(a?100:126)*2**24+(65535-r)*256+255,s=e.t===4?`::`:`0.0.0.0`;n.push(`a=candidate:${r+1} 1 udp ${o} ${i} ${e.port} typ ${a?`srflx raddr ${s} rport 0`:`host`}`)}),n.push(`a=end-of-candidates`),n.join(`\r
`)+`\r
`}function kr(e){let t={local:0,public:0,relay:0};for(let n of e.matchAll(/ typ (host|srflx|prflx|relay)/g))n[1]===`host`?t.local++:n[1]===`relay`?t.relay++:t.public++;return t}async function Ar(e,t,n){let r=Tr(t,n);if(r)return fr[e]+mr(Er(r));let i=await gr(new TextEncoder().encode(t),new CompressionStream(`deflate-raw`));return pr[e]+mr(i)}var jr=e=>e.match(/^[A-Za-z0-9_-]+/)?.[0]??``;async function Mr(e,t){let n=t.replace(/[\s'"`]/g,``),r=e===`invite`?`answer`:`invite`;if(n.startsWith(fr[r])||n.startsWith(pr[r]))throw Error(e===`invite`?`응답 코드예요. 상대에게 받은 초대 코드를 넣어 주세요`:`초대 코드예요. 상대가 보낸 응답 코드를 넣어 주세요`);let i=n.startsWith(fr[e]);if(!i&&!n.startsWith(pr[e]))throw Error(`접속 코드가 아니에요. 처음부터 끝까지 다 복사됐는지 확인해 주세요`);try{if(i)return Or(Dr(hr(jr(n.slice(fr[e].length)))));let t=new TextDecoder().decode(await gr(hr(jr(n.slice(pr[e].length))),new DecompressionStream(`deflate-raw`)));if(!t.startsWith(`v=0`))throw Error();return t}catch{throw Error(`코드가 잘렸거나 바뀌었어요. 다시 복사해 주세요`)}}var Nr={iceServers:[{urls:`stun:stun.l.google.com:19302`},{urls:`stun:stun.cloudflare.com:3478`}]},Pr=2500,Fr=18e4,Ir=4e3,Lr=class e{pc=new RTCPeerConnection(Nr);ch=null;state=`waiting`;onState=()=>{};inbox=[];opened=!1;timer;retry;round=0;handler=null;listen(e){if(this.handler=e,!e)return;let t=this.inbox;this.inbox=[],t.forEach(e)}constructor(){(globalThis.__links??=[]).push(this),this.pc.onconnectionstatechange=()=>{let e=this.pc.connectionState;e===`failed`?this.opened&&this.set(`failed`):e===`closed`?this.set(`closed`):e===`disconnected`&&this.state===`open`?this.set(`unstable`):e===`connected`&&this.state===`unstable`&&this.set(`open`)}}set(e){this.state!==e&&this.state!==`closed`&&this.state!==`failed`&&(this.state=e,this.onState(e))}use(e){this.ch=e,e.onopen=()=>{this.opened=!0,clearTimeout(this.timer),clearInterval(this.retry),this.set(`open`)},e.onclose=()=>this.set(`closed`),e.onmessage=e=>{let t=typeof e.data==`string`?Pn(e.data):null;t&&(this.handler?this.handler(t):this.inbox.push(t))}}async gathered(){return this.pc.iceGatheringState!==`complete`&&await new Promise(e=>{let t=setTimeout(e,Pr);this.pc.addEventListener(`icegatheringstatechange`,()=>{this.pc.iceGatheringState===`complete`&&(clearTimeout(t),e())})}),this.pc.localDescription.sdp}static async invite(){let t=new e;try{return t.use(t.pc.createDataChannel(`game`,{ordered:!0})),await t.pc.setLocalDescription(await t.pc.createOffer()),{link:t,code:await Ar(`invite`,await t.gathered())}}catch(e){throw t.close(),e}}static async join(t){let n=await Mr(`invite`,t),r=new e;try{return r.pc.ondatachannel=e=>r.use(e.channel),await r.pc.setRemoteDescription({type:`offer`,sdp:n}),await r.pc.setLocalDescription(await r.pc.createAnswer()),r.set(`connecting`),r.waitOpen(),{link:r,code:await Ar(`answer`,await r.gathered())}}catch(e){throw r.close(),e}}async accept(e){let t=await Mr(`answer`,e);if(this.pc.signalingState!==`have-local-offer`)throw Error(L(`이미 응답 코드를 넣었어요`,`Answer code already entered`));await this.pc.setRemoteDescription({type:`answer`,sdp:t}),this.set(`connecting`),this.waitOpen()}send(e){this.ch?.readyState===`open`&&this.ch.send(JSON.stringify(e))}waitOpen(){clearTimeout(this.timer),this.timer=setTimeout(()=>{clearInterval(this.retry),this.opened||this.set(`failed`)},Fr),clearInterval(this.retry),this.retry=setInterval(()=>this.knockAgain(),Ir)}knockAgain(){if(this.opened||this.state===`closed`)return clearInterval(this.retry);let e=this.pc.iceConnectionState;if(e===`failed`||e===`disconnected`){this.round++;for(let e of(this.pc.remoteDescription?.sdp??``).split(/\r?\n/)){let t=e.match(/^a=candidate:(\S+)( .*)$/);t&&this.pc.addIceCandidate({candidate:`candidate:r${this.round}x${t[1]}${t[2]}`.slice(0,400),sdpMLineIndex:0}).catch(()=>{})}}}close(){clearTimeout(this.timer),clearInterval(this.retry),this.state=`closed`,this.ch?.close(),this.pc.close()}},Rr=e(i(),1),zr=new URL(`ui-font-BJvTusH-.woff2`,import.meta.url).href,Br=`@media (max-width: 640px)`,R={bg:`#081022`,panel:`#102040`,panelDeep:`#0b1730`,line:`#2c4f78`,lineStrong:`#5d8fbf`,text:`#eaf6ff`,sub:`#9fbbd8`,faint:`#7c9aba`,ice:`#c4ebff`,iceDeep:`#7cbfe8`,accent:`#8ee0ff`,ink:`#081022`,red:`#ff6b78`,gold:`#ffe27a`},Vr=o`
  @font-face {
    font-family: 'Galmuri11';
    src: url(${zr}) format('woff2');
    font-display: swap;
  }
  * { box-sizing: border-box; }
  html, body, #root { height: 100%; }
  html { background: ${R.bg}; }
  body {
    margin: 0;
    background: transparent;
    color: ${R.text};
    font-family: 'Galmuri11', monospace;
    font-size: 15px;
    line-height: 1.5;
    -webkit-font-smoothing: none;
    -webkit-tap-highlight-color: transparent;
    overscroll-behavior: none;
  }
  button, textarea, input { font: inherit; color: inherit; }
  /* 두 번 눌러 확대하지 않게 (단추·판), 입력칸은 글 고르기 가능 */
  button, canvas { touch-action: manipulation; }
  textarea, input { user-select: text; }
  :focus-visible { outline: 2px dashed ${R.accent}; outline-offset: 3px; }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
  }
`,z=(e,t)=>a`
  box-shadow:
    0 -2px 0 0 ${e},
    0 2px 0 0 ${e},
    -2px 0 0 0 ${e},
    2px 0 0 0 ${e}
      ${t?`, 0 6px 0 0 ${t}, -2px 4px 0 0 ${t}, 2px 4px 0 0 ${t}`:``};
`,Hr=a`
  background: ${R.panel};
  ${z(R.line)}
`,Ur={plain:{bg:R.panel,fg:R.text,edge:R.lineStrong,depth:`#06101f`,hover:`#16294f`},ice:{bg:R.ice,fg:R.ink,edge:`#ffffff`,depth:R.iceDeep,hover:`#dbf4ff`},red:{bg:R.panel,fg:R.red,edge:`#b04a5a`,depth:`#3a1220`,hover:`#2a1830`}},B=t.button`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45em;
  min-height: 2.6em;
  margin: 2px 2px 6px;
  padding: 0 1em;
  border: 0;
  border-radius: 0;
  cursor: pointer;
  white-space: nowrap;
  color: ${({$tone:e=`plain`})=>Ur[e].fg};
  background: ${({$tone:e=`plain`})=>Ur[e].bg};
  ${({$tone:e=`plain`})=>z(Ur[e].edge,Ur[e].depth)}
  transition: transform 0.05s;

  &:hover:not(:disabled) {
    background: ${({$tone:e=`plain`})=>Ur[e].hover};
  }
  &:active:not(:disabled) {
    transform: translateY(4px);
    ${({$tone:e=`plain`})=>z(Ur[e].edge)}
  }
  /* 못 누름: 어떤 빛깔이든 같은 흐린 모양 (얼음빛 단추가 더 눈에 띄는 일 없게), 두께도 없앰 */
  &:disabled {
    cursor: default;
    color: ${R.faint};
    background: ${R.panelDeep};
    ${z(R.line)}
    transform: translateY(4px);
  }
`,Wr=t.h2`
  display: flex;
  flex-direction: column;
  gap: 0.3em;
  margin: 0;
  font-size: 1.6em;
  font-weight: 400;

  &::before {
    content: ${({$over:e})=>e?`'${e}'`:`none`};
    font-size: 0.5em;
    letter-spacing: 0.2em;
    color: ${R.accent};
  }
`,V=c(),Gr=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/Qr.tsx`;function Kr({text:e,size:t=240}){let n=(0,l.useRef)(null);return(0,l.useEffect)(()=>{let r=n.current;if(!r)return;let i=(0,Rr.default)(0,`L`);i.addData(e,`Byte`),i.make();let a=i.getModuleCount(),o=devicePixelRatio||1,s=Math.max(1,Math.floor(t*o/(a+8))),c=s*(a+8);r.width=c,r.height=c,r.style.width=`${c/o}px`,r.style.height=`${c/o}px`;let l=r.getContext(`2d`);l.fillStyle=`#ffffff`,l.fillRect(0,0,c,c),l.fillStyle=`#0a1222`;for(let e=0;e<a;e++)for(let t=0;t<a;t++)i.isDark(e,t)&&l.fillRect((t+4)*s,(e+4)*s,s,s)},[e,t]),(0,V.jsxDEV)(qr,{children:(0,V.jsxDEV)(`canvas`,{ref:n,role:`img`,"aria-label":L(`초대 링크 QR 코드`,`Invite link QR code`)},void 0,!1,{fileName:Gr,lineNumber:46,columnNumber:7},this)},void 0,!1,{fileName:Gr,lineNumber:45,columnNumber:5},this)}var qr=t.div`
  display: inline-flex;
  padding: 6px;
  background: #ffffff;
  ${z(R.lineStrong)}
  canvas {
    display: block;
    image-rendering: pixelated;
  }
`,Jr=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/QrScan.tsx`;function Yr({onText:t,onClose:n}){let r=(0,l.useRef)(null),[i,a]=(0,l.useState)(null),o=(0,l.useRef)(t);return o.current=t,(0,l.useEffect)(()=>{let t=null,n=0,i=!0;return(async()=>{try{if(t=await navigator.mediaDevices.getUserMedia({video:{facingMode:`environment`},audio:!1}),!i)return t.getTracks().forEach(e=>e.stop());let a=r.current;a.srcObject=t,await a.play();let s=window.BarcodeDetector,c=s?new s({formats:[`qr_code`]}):null,l=c?null:(await Xn(async()=>{let{default:t}=await import(`./jsQR-CSlYdt_r.js`).then(t=>e(t.default,1));return{default:t}},__vite__mapDeps([2,1]),import.meta.url)).default,u=document.createElement(`canvas`),d=u.getContext(`2d`,{willReadFrequently:!0}),f=async()=>{if(!i)return;let e=null;if(a.videoWidth)try{if(c)e=(await c.detect(a))[0]?.rawValue??null;else if(l){let t=Math.min(1,640/a.videoWidth);u.width=Math.round(a.videoWidth*t),u.height=Math.round(a.videoHeight*t),d.drawImage(a,0,0,u.width,u.height);let n=d.getImageData(0,0,u.width,u.height);e=l(n.data,n.width,n.height)?.data??null}}catch{e=null}e&&i?(i=!1,o.current(e)):n=window.setTimeout(f,200)};f()}catch{i&&a(L(`카메라를 쓸 수 없어요. 권한을 허용하거나 코드를 붙여 넣어 주세요`,`Can't use the camera. Allow camera access or paste the code instead.`))}})(),()=>{i=!1,clearTimeout(n),t?.getTracks().forEach(e=>e.stop())}},[]),(0,V.jsxDEV)(Xr,{children:[i?(0,V.jsxDEV)(`p`,{children:i},void 0,!1,{fileName:Jr,lineNumber:99,columnNumber:9},this):(0,V.jsxDEV)(V.Fragment,{children:[(0,V.jsxDEV)(`video`,{ref:r,muted:!0,playsInline:!0,"aria-label":L(`QR 찍는 카메라`,`QR scanner camera`)},void 0,!1,{fileName:Jr,lineNumber:102,columnNumber:11},this),(0,V.jsxDEV)(`p`,{children:L(`상대 화면의 응답 QR을 네모 안에 비춰 주세요`,`Point at the answer QR on your opponent's screen`)},void 0,!1,{fileName:Jr,lineNumber:108,columnNumber:11},this)]},void 0,!0,{fileName:Jr,lineNumber:101,columnNumber:9},this),(0,V.jsxDEV)(B,{onClick:n,children:L(`닫기`,`Close`)},void 0,!1,{fileName:Jr,lineNumber:116,columnNumber:7},this)]},void 0,!0,{fileName:Jr,lineNumber:97,columnNumber:5},this)}var Xr=t.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
  padding: 0.6em;
  background: ${R.panelDeep};
  ${z(R.line)}

  video {
    width: min(100%, 320px);
    aspect-ratio: 1;
    object-fit: cover;
    background: #000;
  }
  p {
    margin: 0;
    font-size: 0.85em;
    color: ${R.sub};
    text-align: center;
  }
`,Zr=(e,t=null)=>({role:e,kind:t,round:1,guestFirst:!1,game:t?Tn[t].init():null,peerName:null,started:!1,ask:null,resigned:null,notice:null,emote:null,chat:[],mismatch:!1,epoch:0}),Qr=e=>e.role===`guest`===e.guestFirst?0:1,$r=e=>Tn[e.kind],ei=e=>$r(e).toMove(e.game),ti=e=>!!e.resigned||!!e.game&&$r(e).winner(e.game)!==null,ni=e=>e.started&&!!e.game&&!ti(e)&&ei(e)===Qr(e),ri=e=>ni(e)&&(e.ask?.by!==`me`||e.ask.what!==`undo`),ii=e=>({t:`start`,game:e.kind,guestFirst:e.guestFirst,round:e.round,e:e.epoch}),ai=(e,t)=>t===`me`==(e.role===`host`)?`host`:`guest`;function oi(e){let t={...e,epoch:e.epoch+1};return{s:t,send:[{t:`sync`,game:t.kind,moves:t.game.moves,guestFirst:t.guestFirst,round:t.round,resigned:t.resigned?ai(t,t.resigned):null,ask:t.ask?{what:t.ask.what,by:ai(t,t.ask.by)}:null,e:t.epoch}]}}var si=e=>e.role===`host`?oi(e):{s:e,send:[{t:`syncReq`}]};function ci(e){let t={...e,round:e.round+1,guestFirst:!e.guestFirst,game:$r(e).init(),started:!0,ask:null,resigned:null,epoch:e.epoch+1};return{s:t,send:[ii(t)]}}function li(e,t){let n=e.game,r=t===`me`?Qr(e):1-Qr(e);return{...e,game:kn($r(e),n,r)}}var ui=(e,t,n)=>[...e,{text:t,by:n,at:Date.now()}].slice(-30),di=e=>({t:`hello`,v:6,name:e});function fi(e,t){let n=(t=e,n=[])=>({s:t,send:n});switch(t.t){case`hello`:{if(t.v!==6)return n({...e,peerName:t.name,mismatch:!0});let r={...e,peerName:t.name};return e.role===`host`?e.started?oi(r):n({...r,started:!0},[ii(r)]):n(r)}case`start`:return e.role===`guest`?n({...e,kind:t.game,round:t.round,guestFirst:t.guestFirst,game:Tn[t.game].init(),started:!0,ask:null,resigned:null,epoch:t.e}):n();case`move`:{let r=1-Qr(e),i=e.started&&e.game&&t.r===e.round&&(e.role===`guest`||t.e===e.epoch)&&!ti(e)&&ei(e)===r&&t.n===e.game.moves.length?$r(e).play(e.game,t.i):null;return i?n({...e,game:i,ask:e.ask?.what===`undo`?null:e.ask}):si(e)}case`syncReq`:return e.role===`host`&&e.started?oi(e):n();case`sync`:if(e.role!==`guest`)return n();try{let r=Tn[t.game].replay(t.moves),i=e=>e===`guest`?`me`:`peer`;return n({...e,kind:t.game,game:r,round:t.round,guestFirst:t.guestFirst,started:!0,ask:t.ask?{what:t.ask.what,by:i(t.ask.by)}:null,resigned:t.resigned?i(t.resigned):null,epoch:t.e})}catch{return n()}case`ask`:return!e.started||!e.game||t.r!==e.round||e.role===`host`&&t.e!==e.epoch||t.what===`undo`&&(t.n!==e.game.moves.length||ti(e))?n():e.ask?.by===`me`?e.ask.what===`rematch`&&t.what===`rematch`?e.role===`host`?ci(e):n():e.role===`host`?n(e,[{t:`answer`,what:t.what,ok:!1,r:t.r,n:t.n,e:e.epoch}]):n(e,[{t:`syncReq`}]):n({...e,ask:{what:t.what,by:`peer`}});case`answer`:return e.ask?.by!==`me`||e.ask.what!==t.what||t.r!==e.round?t.ok&&t.what===`undo`&&t.r===e.round?si(e):n():e.role===`host`&&t.e!==e.epoch?n():t.ok?t.what===`undo`?t.n===e.game.moves.length?n({...li(e,`me`),ask:null}):si({...e,ask:null}):e.role===`host`?ci(e):n({...e,ask:null}):n({...e,ask:null,notice:t.what===`undo`?`상대가 무르기를 거절했어요`:`상대가 새 판을 거절했어요`});case`resign`:return t.r===e.round?e.role===`host`&&t.e!==e.epoch?n():ti(e)?e.role===`host`?oi(e):n():n({...e,resigned:`peer`,ask:e.ask?.what===`undo`?null:e.ask}):si(e);case`emote`:return n({...e,emote:{id:t.id,by:`peer`,at:Date.now()}});case`chat`:return n({...e,chat:ui(e.chat,t.text,`peer`)})}}function pi(e,t){let n={s:e,send:[]};switch(t.t){case`place`:{if(!ri(e))return n;let r=$r(e).play(e.game,t.i);if(!r)return n;let i={t:`move`,i:t.i,n:e.game.moves.length,r:e.round,e:e.epoch};return e.ask?.by===`peer`&&e.ask.what===`undo`?{s:{...e,game:r,ask:null},send:[{t:`answer`,what:`undo`,ok:!1,r:e.round,n:e.game.moves.length,e:e.epoch},i]}:{s:{...e,game:r},send:[i]}}case`ask`:{if(e.ask||!e.started||!e.game)return n;let r=On($r(e),e.game,Qr(e));return t.what===`undo`&&(ti(e)||!r)?n:{s:{...e,ask:{what:t.what,by:`me`}},send:[{t:`ask`,what:t.what,r:e.round,n:e.game.moves.length,e:e.epoch}]}}case`reply`:{if(e.ask?.by!==`peer`)return n;let r=e.ask.what,i={t:`answer`,what:r,ok:t.ok,r:e.round,n:e.game.moves.length,e:e.epoch};if(!t.ok)return{s:{...e,ask:null},send:[i]};if(r===`undo`)return{s:{...li(e,`peer`),ask:null},send:[i]};if(e.role===`host`){let t=ci(e);return{s:t.s,send:[i,...t.send]}}return{s:{...e,ask:null},send:[i]}}case`resign`:return ti(e)||!e.started?n:{s:{...e,resigned:`me`,ask:e.ask?.what===`undo`?null:e.ask},send:[{t:`resign`,r:e.round,e:e.epoch}]};case`emote`:return{s:{...e,emote:{id:t.id,by:`me`,at:Date.now()}},send:[{t:`emote`,id:t.id}]};case`chat`:{let r=Nn(t.text);return r?{s:{...e,chat:ui(e.chat,r,`me`)},send:[{t:`chat`,text:r}]}:n}case`dismiss`:return{s:{...e,notice:null},send:[]}}}var mi=e=>e.kind&&e.game&&e.started?{role:e.role,kind:e.kind,round:e.round,guestFirst:e.guestFirst,moves:e.game.moves,resigned:e.resigned,peerName:e.peerName}:null;function hi(e){if(!e||typeof e!=`object`)return null;let t=e;if(t.role!==`host`&&t.role!==`guest`||!En(t.kind)||typeof t.guestFirst!=`boolean`||!Number.isInteger(t.round)||t.round<1||!Array.isArray(t.moves)||t.resigned!==null&&t.resigned!==`me`&&t.resigned!==`peer`)return null;try{return{...Zr(t.role,t.kind),round:t.round,guestFirst:t.guestFirst,game:Tn[t.kind].replay(t.moves),started:!0,resigned:t.resigned,peerName:typeof t.peerName==`string`?t.peerName.slice(0,16):null}}catch{return null}}var H={name:`ice-board/name`,level:`ice-board/level`,game:`ice-board/game`,flat:`ice-board/flat`,buzz:`ice-board/buzz`,lan:`ice-board/lan`,side:`ice-board/side`,taps:`ice-board/taps`,local:`ice-board/save/local`,ai:`ice-board/save/ai`,online:`ice-board/save/online`,screen:`ice-board/screen`};function gi(e){try{let t=localStorage.getItem(e);return t===null?null:JSON.parse(t)}catch{return null}}function _i(e,t){try{t===null?localStorage.removeItem(e):localStorage.setItem(e,JSON.stringify(t))}catch{}}var vi=e=>e===`easy`||e===`normal`||e===`hard`,yi=e=>Array.isArray(e)&&e.length<=2e3&&e.every(Number.isInteger);function bi(e,t){if(!yi(t))return null;try{return Tn[e].replay(t)}catch{return null}}var xi=()=>{let e=gi(H.name);return typeof e==`string`?e.slice(0,16):``},Si=e=>_i(H.name,e.slice(0,16)),Ci=()=>{let e=gi(H.level);return vi(e)?e:`normal`},wi=e=>_i(H.level,e),Ti=()=>{let e=gi(H.game);return En(e)?e:`omok`},Ei=e=>_i(H.game,e),Di=()=>gi(H.flat)===!0,Oi=e=>_i(H.flat,e),ki=()=>{let e=gi(H.taps);return typeof e==`number`&&e>=0?e:0},Ai=e=>_i(H.taps,e),ji=()=>{let e=gi(H.lan);return typeof e==`string`?e.slice(0,15):``},Mi=e=>_i(H.lan,e.slice(0,15)),Ni=()=>{let e=gi(H.side);return e===0||e===1||e===`random`?e:0},Pi=e=>_i(H.side,e),Fi=()=>gi(H.buzz)!==!1,Ii=e=>_i(H.buzz,e);function Li(e){let t=gi(H.local);return t&&typeof t==`object`?bi(e,t[e]):null}function Ri(e,t){let n=gi(H.local)??{};_i(H.local,{...typeof n==`object`?n:{},[e]:t&&t.moves.length?t.moves:void 0})}function zi(){let e=gi(H.ai);if(!e||!En(e.kind)||!vi(e.level)||e.me!==0&&e.me!==1)return null;let t=bi(e.kind,e.moves);return t?{kind:e.kind,level:e.level,me:e.me,game:t}:null}var Bi=e=>_i(H.ai,e&&{kind:e.kind,level:e.level,me:e.me,moves:e.game.moves});function Vi(){return hi(gi(H.online))}function Hi(e){let t=e?mi(e):null;_i(H.online,t)}function Ui(){let e=gi(H.screen);return e?.t===`ai`?{t:`ai`}:e?.t===`local`&&En(e.kind)?{t:`local`,kind:e.kind}:null}var Wi=e=>_i(H.screen,e),U=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/Connect.tsx`;async function Gi(e){try{return await navigator.clipboard.writeText(e),!0}catch{let t=document.createElement(`textarea`);t.value=e,t.style.cssText=`position:fixed;top:0;left:0;opacity:0`,document.body.append(t),t.focus(),t.setSelectionRange(0,e.length);try{return document.execCommand?.(`copy`)??!1}finally{t.remove()}}}var Ki=()=>L(`이 브라우저에서는 직접 연결을 쓸 수 없어요. 다른 브라우저로 열어 주세요`,`This browser doesn't support direct connections. Please open it in another browser.`),qi=e=>`${location.href.split(`#`)[0]}#join=${e}`,Ji=()=>location.hash.startsWith(`#join=`)?location.hash.slice(6):null,Yi=e=>`${location.href.split(`#`)[0]}#answer=${e}`,Xi=()=>location.hash.startsWith(`#answer=`)?location.hash.slice(8):null,Zi=`ice-board/connect`,Qi=e=>{let t=e.match(/#(?:answer|join)=(.+)$/);return(t?t[1]:e).trim()};function $i({role:e,initial:t,resuming:n=!1,onReady:r,onBack:i}){let[a,o]=(0,l.useState)(null),[s,c]=(0,l.useState)(null),[u,d]=(0,l.useState)(t??``),[f,p]=(0,l.useState)(`waiting`),[m,h]=(0,l.useState)(null),[g,_]=(0,l.useState)(!1),[v,y]=(0,l.useState)(null),b=(0,l.useRef)(!1),[x,S]=(0,l.useState)(ji),[C,w]=(0,l.useState)(!1);(0,l.useEffect)(()=>{if(a)return p(a.state),a.onState=e=>{p(e),e===`open`&&!b.current&&(b.current=!0,r(a))},()=>{a.onState=()=>{}}},[a,r]);let T=(0,l.useRef)(null);T.current=a,(0,l.useEffect)(()=>()=>void(!b.current&&T.current?.close()),[]),(0,l.useEffect)(()=>{if(e!==`host`)return;let t=!0;return Lr.invite().then(({link:e,code:n})=>{if(!t)return e.close();o(e),c(n)}).catch(()=>t&&h(Ki())),()=>{t=!1}},[e]),(0,l.useEffect)(()=>{e===`guest`&&t&&O(t)},[]);let E=(0,l.useRef)(!1),D=(0,l.useRef)(!1);(0,l.useEffect)(()=>(D.current=!1,()=>{D.current=!0}),[]);async function O(e){if(!E.current){E.current=!0,_(!0),h(null);try{let t=await Lr.join(e);if(D.current)return t.link.close();o(t.link),c(t.code)}catch(e){h(Un(e.message)),E.current=!1}finally{_(!1)}}}(0,l.useEffect)(()=>{Mi(x);let t=a?.pc.localDescription?.sdp;if(!t)return;let n=!0;return Ar(e===`host`?`invite`:`answer`,t,wr(x)?x:void 0).then(e=>n&&c(e)),()=>{n=!1}},[x,a,e]);async function k(e=u){if(a&&a.pc.signalingState===`have-local-offer`){_(!0),h(null);try{await a.accept(Qi(e))}catch(e){h(Un(e.message))}finally{_(!1)}}}let A=async e=>{s&&await Gi(e===`link`?qi(s):s)&&(y(e),setTimeout(()=>y(null),1600))},ee=async()=>{if(!s)return;let t=e===`host`?{title:L(`ICE BOARD 초대`,`ICE BOARD invite`),url:qi(s)}:{title:L(`ICE BOARD 응답 코드`,`ICE BOARD answer code`),text:s};if(typeof navigator.share==`function`&&(!navigator.canShare||navigator.canShare(t)))try{await navigator.share(t);return}catch(e){if(e.name===`AbortError`)return}await A(e===`host`?`link`:`code`)},[j,M]=(0,l.useState)(!1),te=(0,l.useRef)(k);te.current=k,(0,l.useEffect)(()=>{if(e!==`host`||typeof BroadcastChannel>`u`)return;let t=new BroadcastChannel(Zi);return t.onmessage=e=>{e.data?.t===`answer`&&e.data.code&&(t.postMessage({t:`got`}),d(e.data.code),te.current(e.data.code))},()=>t.close()},[e]);let N=f===`failed`||f===`closed`;ra();let P=(0,V.jsxDEV)(`details`,{className:`lan`,children:[(0,V.jsxDEV)(`summary`,{children:L(`같은 와이파이인데 연결이 안 되면`,`Same Wi-Fi but can't connect?`)},void 0,!1,{fileName:U,lineNumber:260,columnNumber:7},this),(0,V.jsxDEV)(`p`,{children:[L(`둘 중 한 명만 이 기기 IP를 넣어 주세요 (와이파이 설정 → IP 주소).`,`Only one of you needs to enter this device's IP (Wi-Fi settings → IP address).`),e===`host`?L(` 넣은 뒤 초대를 다시 보내 주세요`,` Then send the invite again.`):``]},void 0,!0,{fileName:U,lineNumber:263,columnNumber:7},this),(0,V.jsxDEV)(`input`,{inputMode:`decimal`,placeholder:`192.168.0.12`,value:x,maxLength:15,onChange:e=>S(e.target.value.replace(/[^\d.]/g,``))},void 0,!1,{fileName:U,lineNumber:275,columnNumber:7},this),x&&(0,V.jsxDEV)(`small`,{children:wr(x)?L(`코드에 담았어요`,`Added to the code`):L(`내부 IP 모양이 아니에요`,`That doesn't look like a local IP`)},void 0,!1,{fileName:U,lineNumber:283,columnNumber:9},this)]},void 0,!0,{fileName:U,lineNumber:259,columnNumber:5},this);return(0,V.jsxDEV)(oa,{children:[(0,V.jsxDEV)(`header`,{children:[(0,V.jsxDEV)(B,{onClick:i,"aria-label":L(`뒤로`,`Back`),children:`←`},void 0,!1,{fileName:U,lineNumber:295,columnNumber:9},this),(0,V.jsxDEV)(Wr,{$over:L(`서버 없이 코드로 연결`,`Connect with codes (no server)`),children:n?L(`다시 연결`,`Reconnect`):L(`코드로 연결`,`Connect with codes`)},void 0,!1,{fileName:U,lineNumber:298,columnNumber:9},this)]},void 0,!0,{fileName:U,lineNumber:294,columnNumber:7},this),ta&&(0,V.jsxDEV)(aa,{children:[(0,V.jsxDEV)(`p`,{children:L(`카카오톡 안에서 열면 대화방으로 돌아갈 때 연결이 끊겨요`,`Opened inside KakaoTalk, the connection drops when you go back to the chat`)},void 0,!1,{fileName:U,lineNumber:309,columnNumber:11},this),(0,V.jsxDEV)(B,{$tone:`ice`,onClick:()=>na(t?qi(t):location.href),children:L(`다른 브라우저로 열기`,`Open in another browser`)},void 0,!1,{fileName:U,lineNumber:315,columnNumber:11},this)]},void 0,!0,{fileName:U,lineNumber:308,columnNumber:9},this),e===`host`?(0,V.jsxDEV)(V.Fragment,{children:[(0,V.jsxDEV)(sa,{"data-done":!!u,children:[(0,V.jsxDEV)(`b`,{children:`1`},void 0,!1,{fileName:U,lineNumber:329,columnNumber:13},this),(0,V.jsxDEV)(`div`,{children:[(0,V.jsxDEV)(`h3`,{children:L(`초대 링크 보내기`,`Send the invite link`)},void 0,!1,{fileName:U,lineNumber:331,columnNumber:15},this),(0,V.jsxDEV)(ca,{readOnly:!0,value:s??`…`,onFocus:e=>e.target.select()},void 0,!1,{fileName:U,lineNumber:332,columnNumber:15},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[(0,V.jsxDEV)(B,{$tone:`ice`,disabled:!s,onClick:ee,children:v===`link`?L(`링크 복사됨`,`Link copied`):L(`공유하기`,`Share`)},void 0,!1,{fileName:U,lineNumber:338,columnNumber:17},this),(0,V.jsxDEV)(B,{disabled:!s,onClick:()=>M(e=>!e),"aria-expanded":j,children:j?L(`QR 닫기`,`Hide QR`):L(`QR 코드`,`QR code`)},void 0,!1,{fileName:U,lineNumber:343,columnNumber:17},this),(0,V.jsxDEV)(B,{disabled:!s,onClick:()=>A(`code`),children:v===`code`?L(`복사됨`,`Copied`):L(`코드 복사`,`Copy code`)},void 0,!1,{fileName:U,lineNumber:350,columnNumber:17},this)]},void 0,!0,{fileName:U,lineNumber:337,columnNumber:15},this),(0,V.jsxDEV)(`p`,{children:L(`보낸 뒤 이 화면으로 돌아와 응답 코드를 기다려 주세요`,`After sending, come back here and wait for the answer code`)},void 0,!1,{fileName:U,lineNumber:356,columnNumber:15},this),j&&s&&(0,V.jsxDEV)(`div`,{className:`qr`,children:[(0,V.jsxDEV)(Kr,{text:qi(s)},void 0,!1,{fileName:U,lineNumber:364,columnNumber:19},this),(0,V.jsxDEV)(`p`,{children:L(`상대 휴대폰 카메라로 찍으면 바로 참가 화면이 열려요`,`Scanning it with a phone camera opens the join screen`)},void 0,!1,{fileName:U,lineNumber:365,columnNumber:19},this)]},void 0,!0,{fileName:U,lineNumber:363,columnNumber:17},this),P]},void 0,!0,{fileName:U,lineNumber:330,columnNumber:13},this)]},void 0,!0,{fileName:U,lineNumber:328,columnNumber:11},this),(0,V.jsxDEV)(sa,{children:[(0,V.jsxDEV)(`b`,{children:`2`},void 0,!1,{fileName:U,lineNumber:377,columnNumber:13},this),(0,V.jsxDEV)(`div`,{children:[(0,V.jsxDEV)(`h3`,{children:L(`응답 코드 넣기`,`Enter the answer code`)},void 0,!1,{fileName:U,lineNumber:379,columnNumber:15},this),(0,V.jsxDEV)(ca,{placeholder:`ICE2A…`,value:u,onChange:e=>d(e.target.value),disabled:f===`connecting`},void 0,!1,{fileName:U,lineNumber:380,columnNumber:15},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[(0,V.jsxDEV)(B,{$tone:`ice`,disabled:!u.trim()||g||f===`connecting`||!a,onClick:()=>k(),children:f===`connecting`?L(`연결하는 중…`,`Connecting…`):L(`연결`,`Connect`)},void 0,!1,{fileName:U,lineNumber:387,columnNumber:17},this),(0,V.jsxDEV)(B,{disabled:!a||f===`connecting`,onClick:()=>w(e=>!e),"aria-expanded":C,children:L(`QR 찍기`,`Scan QR`)},void 0,!1,{fileName:U,lineNumber:398,columnNumber:17},this)]},void 0,!0,{fileName:U,lineNumber:386,columnNumber:15},this),C&&(0,V.jsxDEV)(Yr,{onClose:()=>w(!1),onText:e=>{w(!1),d(Qi(e)),k(e)}},void 0,!1,{fileName:U,lineNumber:407,columnNumber:17},this)]},void 0,!0,{fileName:U,lineNumber:378,columnNumber:13},this)]},void 0,!0,{fileName:U,lineNumber:376,columnNumber:11},this)]},void 0,!0,{fileName:U,lineNumber:327,columnNumber:9},this):(0,V.jsxDEV)(V.Fragment,{children:[(0,V.jsxDEV)(sa,{"data-done":!!s,children:[(0,V.jsxDEV)(`b`,{children:`1`},void 0,!1,{fileName:U,lineNumber:422,columnNumber:13},this),(0,V.jsxDEV)(`div`,{children:[(0,V.jsxDEV)(`h3`,{children:L(`초대 코드 넣기`,`Enter the invite code`)},void 0,!1,{fileName:U,lineNumber:424,columnNumber:15},this),(0,V.jsxDEV)(ca,{placeholder:`ICE2I…`,value:u,onChange:e=>d(e.target.value),disabled:!!s},void 0,!1,{fileName:U,lineNumber:425,columnNumber:15},this),(0,V.jsxDEV)(`div`,{className:`row`,children:(0,V.jsxDEV)(B,{$tone:`ice`,disabled:!u.trim()||g||!!s,onClick:()=>O(u),children:g&&!s?`…`:L(`다음`,`Next`)},void 0,!1,{fileName:U,lineNumber:432,columnNumber:17},this)},void 0,!1,{fileName:U,lineNumber:431,columnNumber:15},this)]},void 0,!0,{fileName:U,lineNumber:423,columnNumber:13},this)]},void 0,!0,{fileName:U,lineNumber:421,columnNumber:11},this),(0,V.jsxDEV)(sa,{"data-off":!s,children:[(0,V.jsxDEV)(`b`,{children:`2`},void 0,!1,{fileName:U,lineNumber:443,columnNumber:13},this),(0,V.jsxDEV)(`div`,{children:[(0,V.jsxDEV)(`h3`,{children:L(`응답 코드 보내기`,`Send the answer code`)},void 0,!1,{fileName:U,lineNumber:445,columnNumber:15},this),(0,V.jsxDEV)(ca,{readOnly:!0,value:s??``,placeholder:``,onFocus:e=>e.target.select()},void 0,!1,{fileName:U,lineNumber:446,columnNumber:15},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[(0,V.jsxDEV)(B,{$tone:`ice`,disabled:!s,onClick:ee,children:v===`code`?L(`복사됨`,`Copied`):L(`공유하기`,`Share`)},void 0,!1,{fileName:U,lineNumber:453,columnNumber:17},this),(0,V.jsxDEV)(B,{disabled:!s,onClick:()=>M(e=>!e),"aria-expanded":j,children:j?L(`QR 닫기`,`Hide QR`):L(`QR 코드`,`QR code`)},void 0,!1,{fileName:U,lineNumber:458,columnNumber:17},this),(0,V.jsxDEV)(B,{disabled:!s,onClick:()=>A(`code`),children:L(`복사`,`Copy`)},void 0,!1,{fileName:U,lineNumber:465,columnNumber:17},this)]},void 0,!0,{fileName:U,lineNumber:452,columnNumber:15},this),j&&s?(0,V.jsxDEV)(`div`,{className:`qr`,children:[(0,V.jsxDEV)(Kr,{text:Yi(s)},void 0,!1,{fileName:U,lineNumber:471,columnNumber:19},this),(0,V.jsxDEV)(`p`,{children:L(`방장이 [QR 찍기]나 휴대폰 카메라로 찍으면 바로 연결돼요`,`Connects as soon as the host scans it with [Scan QR] or a phone camera`)},void 0,!1,{fileName:U,lineNumber:472,columnNumber:19},this)]},void 0,!0,{fileName:U,lineNumber:470,columnNumber:17},this):(0,V.jsxDEV)(`p`,{children:L(`보낸 뒤 이 화면으로 바로 돌아와 주세요 (닫으면 연결이 끊겨요)`,`After sending, come straight back here (closing it drops the connection)`)},void 0,!1,{fileName:U,lineNumber:480,columnNumber:17},this),s&&P]},void 0,!0,{fileName:U,lineNumber:444,columnNumber:13},this)]},void 0,!0,{fileName:U,lineNumber:442,columnNumber:11},this)]},void 0,!0,{fileName:U,lineNumber:420,columnNumber:9},this),(m||N||f===`connecting`)&&(0,V.jsxDEV)(la,{"data-tone":m||N?`bad`:`wait`,role:`status`,children:m??(N?L(`연결하지 못했어요`,`Couldn't connect`):e===`guest`?L(`방장이 응답 코드를 넣으면 연결돼요 (3분까지 기다려요)`,`Connects once the host enters the answer code (waits up to 3 minutes)`):L(`연결하는 중…`,`Connecting…`))},void 0,!1,{fileName:U,lineNumber:494,columnNumber:9},this),N&&a&&(0,V.jsxDEV)(ia,{pc:a.pc},void 0,!1,{fileName:U,lineNumber:506,columnNumber:26},this),N&&(0,V.jsxDEV)(B,{onClick:i,children:L(`처음으로`,`Home`)},void 0,!1,{fileName:U,lineNumber:507,columnNumber:18},this)]},void 0,!0,{fileName:U,lineNumber:293,columnNumber:5},this)}function ea({code:e,onHome:t}){let[n,r]=(0,l.useState)(null),[i,a]=(0,l.useState)(!1);return(0,l.useEffect)(()=>{if(typeof BroadcastChannel>`u`)return r(!1);let t=new BroadcastChannel(Zi);t.onmessage=e=>e.data?.t===`got`&&r(!0),t.postMessage({t:`answer`,code:Qi(e)});let n=setTimeout(()=>r(e=>e??!1),1500);return()=>{clearTimeout(n),t.close()}},[e]),(0,V.jsxDEV)(oa,{children:[(0,V.jsxDEV)(`header`,{children:(0,V.jsxDEV)(Wr,{$over:`ONLINE`,children:L(`응답 코드`,`Answer code`)},void 0,!1,{fileName:U,lineNumber:540,columnNumber:9},this)},void 0,!1,{fileName:U,lineNumber:539,columnNumber:7},this),n===null&&(0,V.jsxDEV)(la,{"data-tone":`wait`,children:L(`방장 화면으로 보내는 중…`,`Sending to the host's screen…`)},void 0,!1,{fileName:U,lineNumber:543,columnNumber:9},this),n&&(0,V.jsxDEV)(la,{"data-tone":`wait`,role:`status`,children:L(`방장 화면으로 보냈어요. 이 창은 닫고 원래 화면으로 돌아가 주세요`,`Sent to the host's screen. Close this window and go back`)},void 0,!1,{fileName:U,lineNumber:548,columnNumber:9},this),n===!1&&(0,V.jsxDEV)(V.Fragment,{children:[(0,V.jsxDEV)(la,{"data-tone":`bad`,role:`status`,children:L(`열려 있는 방장 화면을 찾지 못했어요. 코드를 복사해 방장 화면에 붙여 넣어 주세요`,`Couldn't find an open host screen. Copy the code and paste it on the host's screen`)},void 0,!1,{fileName:U,lineNumber:557,columnNumber:11},this),(0,V.jsxDEV)(ca,{readOnly:!0,value:Qi(e),onFocus:e=>e.target.select()},void 0,!1,{fileName:U,lineNumber:563,columnNumber:11},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[(0,V.jsxDEV)(B,{$tone:`ice`,onClick:async()=>a(await Gi(Qi(e))),children:i?L(`복사됨`,`Copied`):L(`코드 복사`,`Copy code`)},void 0,!1,{fileName:U,lineNumber:569,columnNumber:13},this),(0,V.jsxDEV)(B,{onClick:t,children:L(`처음으로`,`Home`)},void 0,!1,{fileName:U,lineNumber:575,columnNumber:13},this)]},void 0,!0,{fileName:U,lineNumber:568,columnNumber:11},this)]},void 0,!0,{fileName:U,lineNumber:556,columnNumber:9},this)]},void 0,!0,{fileName:U,lineNumber:538,columnNumber:5},this)}var ta=typeof navigator<`u`&&/KAKAOTALK/i.test(navigator.userAgent),na=e=>location.href=`kakaotalk://web/openExternal?url=`+encodeURIComponent(e);function ra(){(0,l.useEffect)(()=>{let e=null,t=!0,n=async()=>{try{let n=await navigator.wakeLock?.request(`screen`);t?e=n??null:n?.release()}catch{}},r=()=>document.visibilityState===`visible`&&void n();return n(),document.addEventListener(`visibilitychange`,r),()=>{t=!1,document.removeEventListener(`visibilitychange`,r),e?.release()}},[])}function ia({pc:e}){let t=kr(e?.localDescription?.sdp??``),n=kr(e?.remoteDescription?.sdp??``),r=!t.public||!n.public;return(0,V.jsxDEV)(`p`,{className:`why`,children:[r?L(`바깥 주소를 알아내지 못했어요. 와이파이·데이터가 켜져 있는지 확인하고 다시 해 주세요.`,`Couldn't find your public address. Check that Wi-Fi or mobile data is on and try again.`):L(`두 네트워크가 서로 직접 닿지 않아요. 휴대폰 데이터·회사·학교 망에서 자주 생겨요. 한쪽을 와이파이로 바꿔 다시 해 보세요.`,`The two networks can't reach each other directly. This often happens on mobile data or work/school networks. Switch one side to Wi-Fi and try again.`),(0,V.jsxDEV)(`small`,{children:L(`내 주소 내부 ${t.local} · 외부 ${t.public} / 상대 주소 내부 ${n.local} · 외부 ${n.public}`,`Mine: local ${t.local} · public ${t.public} / Theirs: local ${n.local} · public ${n.public}`)},void 0,!1,{fileName:U,lineNumber:640,columnNumber:7},this)]},void 0,!0,{fileName:U,lineNumber:630,columnNumber:5},this)}var aa=t.div`
  display: flex;
  flex-direction: column;
  gap: 0.6em;
  padding: 0.8em 0.9em;
  background: ${R.panel};
  ${z(R.accent,`#040a16`)}
  p {
    margin: 0;
    font-size: 0.85em;
    color: ${R.text};
  }
`,oa=t.main`
  display: flex;
  flex-direction: column;
  gap: 1em;
  width: min(36rem, 100%);
  margin: 0 auto;
  padding: 1.6em 1em 3em;

  .lan {
    font-size: 0.85em;
    color: ${R.sub};
    summary {
      cursor: pointer;
      color: ${R.text};
    }
    p {
      margin: 0.4em 0;
    }
    input {
      width: min(12em, 100%);
      padding: 0.45em 0.6em;
      border: 0;
      font: inherit;
      color: ${R.text};
      background: ${R.panelDeep};
      ${z(R.line)}
    }
    small {
      margin-left: 0.6em;
      color: ${R.faint};
    }
  }

  .why {
    margin: 0;
    font-size: 0.85em;
    line-height: 1.6;
    color: ${R.sub};
    small {
      display: block;
      margin-top: 0.3em;
      color: ${R.faint};
    }
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.9em;
    margin-bottom: 0.4em;
  }
`,sa=t.section`
  display: flex;
  gap: 0.9em;
  padding: 1.1em;
  ${Hr}

  > b {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.8em;
    height: 1.8em;
    border-radius: 50%;
    font-size: 0.85em;
    color: ${R.ink};
    background: ${R.ice};
  }
  > div {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.6em;
  }
  h3 {
    margin: 0.15em 0 0;
    font-size: 1em;
  }
  p {
    margin: 0;
    font-size: 0.85em;
    line-height: 1.5;
    color: ${R.sub};
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5em;
  }
  .qr {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5em;
    padding: 0.4em 0;
    p {
      text-align: center;
    }
  }
  &[data-done='true'] > b {
    background: ${R.accent};
  }
  &[data-off='true'] {
    opacity: 0.45;
  }

  ${Br} {
    padding: 0.9em;
    .row > * {
      flex: 1;
    }
  }
`,ca=t.textarea`
  width: 100%;
  height: 5.2em;
  padding: 0.6em 0.7em;
  border: 0;
  resize: none;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.78em;
  line-height: 1.4;
  word-break: break-all;
  color: ${R.ice};
  background: ${R.bg};
  ${z(R.lineStrong)}

  &::placeholder {
    color: ${R.faint};
    font-family: inherit;
  }
  &:disabled {
    opacity: 0.6;
  }
`,la=t.p`
  margin: 0;
  padding: 0.8em 1em;
  font-size: 0.88em;
  line-height: 1.5;
  color: ${R.sub};
  background: ${R.panelDeep};

  &[data-tone='wait'] {
    color: ${R.ice};
  }
  &[data-tone='bad'] {
    color: ${R.red};
    ${z(`rgba(239, 111, 108, 0.35)`)}
  }
`,W=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/Room.tsx`,ua=e=>`${location.href.split(`#`)[0]}#room=${e}`,da=()=>or(location.hash);function fa({role:e,initial:t,resuming:n=!1,onReady:r,onManual:i,onBack:a}){let[o,s]=(0,l.useState)(null),[c,u]=(0,l.useState)(`waiting`),[d,f]=(0,l.useState)(null),[p,m]=(0,l.useState)(t??``),[h,g]=(0,l.useState)(!1),[_,v]=(0,l.useState)(!1),[y,b]=(0,l.useState)(!1),x=(0,l.useRef)(!1),S=(0,l.useRef)(null);S.current=o,ra(),(0,l.useEffect)(()=>{if(!o)return;let e=e=>{u(e),e===`failed`&&o.problem&&f(o.problem),e===`open`&&!x.current&&(x.current=!0,r(o))};return o.onState=e,e(o.state),()=>{o.onState=()=>{}}},[o,r]),(0,l.useEffect)(()=>()=>void(!x.current&&S.current?.close()),[]);let[C,w]=(0,l.useState)(0);(0,l.useEffect)(()=>{if(e!==`host`)return;let t=!0;return dr.host().then(e=>t?s(e):e.close()).catch(e=>t&&f(e.message)),()=>{t=!1}},[e,C]);let T=()=>{o?.close(),s(null),u(`waiting`),f(null),w(e=>e+1)},E=(0,l.useRef)(!1),D=(0,l.useRef)(!1);(0,l.useEffect)(()=>(D.current=!1,()=>{D.current=!0}),[]);async function O(e){let t=or(e);if(!t)return f(L(`방 번호 6자리를 넣어 주세요`,`Enter the 6-character room code`));if(!E.current){E.current=!0,g(!0),f(null);try{let e=await dr.join(t);if(D.current)return e.close();s(e)}catch(e){f(e.message)}finally{E.current=!1,g(!1)}}}(0,l.useEffect)(()=>{e===`guest`&&t&&O(t)},[]);let k=()=>{o?.close(),s(null),u(`waiting`),f(null)},A=o?.code??null,ee=async()=>{if(!A)return;let e={title:L(`ICE BOARD 초대`,`ICE BOARD invite`),url:ua(A)};if(typeof navigator.share==`function`&&(!navigator.canShare||navigator.canShare(e)))try{await navigator.share(e);return}catch(e){if(e.name===`AbortError`)return}await Gi(ua(A))&&(v(!0),setTimeout(()=>v(!1),1600))},j=c===`failed`||c===`closed`,M=e===`guest`&&!o;return(0,V.jsxDEV)(oa,{children:[(0,V.jsxDEV)(`header`,{children:[(0,V.jsxDEV)(B,{onClick:a,"aria-label":L(`뒤로`,`Back`),children:`←`},void 0,!1,{fileName:W,lineNumber:176,columnNumber:9},this),(0,V.jsxDEV)(Wr,{$over:L(`온라인`,`Online`),children:n?L(`다시 연결`,`Reconnect`):e===`host`?L(`방 만들기`,`Create room`):L(`방 들어가기`,`Join room`)},void 0,!1,{fileName:W,lineNumber:179,columnNumber:9},this)]},void 0,!0,{fileName:W,lineNumber:175,columnNumber:7},this),ta&&(0,V.jsxDEV)(aa,{children:[(0,V.jsxDEV)(`p`,{children:L(`카카오톡 안에서 열면 대화방으로 돌아갈 때 연결이 끊겨요`,`Opened inside KakaoTalk, the connection drops when you go back to the chat`)},void 0,!1,{fileName:W,lineNumber:190,columnNumber:11},this),(0,V.jsxDEV)(B,{$tone:`ice`,onClick:()=>na(t?ua(t):location.href),children:L(`다른 브라우저로 열기`,`Open in another browser`)},void 0,!1,{fileName:W,lineNumber:196,columnNumber:11},this)]},void 0,!0,{fileName:W,lineNumber:189,columnNumber:9},this),e===`host`?(0,V.jsxDEV)(sa,{children:(0,V.jsxDEV)(`div`,{children:[(0,V.jsxDEV)(`h3`,{children:L(`방 번호 보내기`,`Send the room code`)},void 0,!1,{fileName:W,lineNumber:210,columnNumber:13},this),(0,V.jsxDEV)(ma,{"aria-label":L(`방 번호`,`Room code`),children:A??`······`},void 0,!1,{fileName:W,lineNumber:211,columnNumber:13},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[(0,V.jsxDEV)(B,{$tone:`ice`,disabled:!A,onClick:ee,children:_?L(`링크 복사됨`,`Link copied`):L(`공유하기`,`Share`)},void 0,!1,{fileName:W,lineNumber:213,columnNumber:15},this),(0,V.jsxDEV)(B,{disabled:!A,onClick:()=>b(e=>!e),"aria-expanded":y,children:y?L(`QR 닫기`,`Hide QR`):L(`QR 코드`,`QR code`)},void 0,!1,{fileName:W,lineNumber:218,columnNumber:15},this)]},void 0,!0,{fileName:W,lineNumber:212,columnNumber:13},this),y&&A&&(0,V.jsxDEV)(`div`,{className:`qr`,children:[(0,V.jsxDEV)(Kr,{text:ua(A)},void 0,!1,{fileName:W,lineNumber:228,columnNumber:17},this),(0,V.jsxDEV)(`p`,{children:L(`상대 휴대폰 카메라로 찍으면 바로 들어와요`,`Your opponent can scan it with their phone camera to join`)},void 0,!1,{fileName:W,lineNumber:229,columnNumber:17},this)]},void 0,!0,{fileName:W,lineNumber:227,columnNumber:15},this),(0,V.jsxDEV)(`p`,{children:L(`상대가 들어오면 바로 시작해요. 이 화면을 켜 두세요`,`The game starts as soon as your opponent joins. Keep this screen open`)},void 0,!1,{fileName:W,lineNumber:237,columnNumber:13},this)]},void 0,!0,{fileName:W,lineNumber:209,columnNumber:11},this)},void 0,!1,{fileName:W,lineNumber:208,columnNumber:9},this):(0,V.jsxDEV)(sa,{children:(0,V.jsxDEV)(`div`,{children:[(0,V.jsxDEV)(`h3`,{children:L(`방 번호 넣기`,`Enter the room code`)},void 0,!1,{fileName:W,lineNumber:248,columnNumber:13},this),(0,V.jsxDEV)(ha,{value:p,placeholder:`K7Q2XM`,maxLength:64,autoCapitalize:`characters`,autoComplete:`off`,spellCheck:!1,"aria-label":L(`방 번호`,`Room code`),onChange:e=>{m(e.target.value),M&&or(e.target.value)&&O(e.target.value)},onKeyDown:e=>e.key===`Enter`&&M&&void O(p),disabled:!M||h},void 0,!1,{fileName:W,lineNumber:249,columnNumber:13},this),(0,V.jsxDEV)(`div`,{className:`row`,children:(0,V.jsxDEV)(B,{$tone:`ice`,disabled:!p.trim()||h||!M,onClick:()=>O(p),children:h?`…`:L(`들어가기`,`Join`)},void 0,!1,{fileName:W,lineNumber:269,columnNumber:15},this)},void 0,!1,{fileName:W,lineNumber:268,columnNumber:13},this)]},void 0,!0,{fileName:W,lineNumber:247,columnNumber:11},this)},void 0,!1,{fileName:W,lineNumber:246,columnNumber:9},this),(d||j||c===`connecting`||e===`host`&&A)&&(0,V.jsxDEV)(la,{"data-tone":d||j?`bad`:`wait`,role:`status`,children:d??(j?L(`연결하지 못했어요`,`Couldn't connect`):c===`connecting`?L(`연결하는 중…`,`Connecting…`):L(`상대가 들어오기를 기다리는 중…`,`Waiting for opponent…`))},void 0,!1,{fileName:W,lineNumber:285,columnNumber:9},this),j&&!d&&(0,V.jsxDEV)(ia,{pc:o?.pc??null},void 0,!1,{fileName:W,lineNumber:294,columnNumber:28},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[e===`guest`&&(j||d)&&o&&(0,V.jsxDEV)(B,{onClick:k,children:L(`다시 넣기`,`Try again`)},void 0,!1,{fileName:W,lineNumber:297,columnNumber:11},this),e===`host`&&(j||d)&&(0,V.jsxDEV)(B,{$tone:`ice`,onClick:T,children:L(`새 방 만들기`,`New room`)},void 0,!1,{fileName:W,lineNumber:300,columnNumber:11},this)]},void 0,!0,{fileName:W,lineNumber:295,columnNumber:7},this),(0,V.jsxDEV)(pa,{onClick:i,children:[L(`연결이 안 되나요?`,`Can't connect?`),` `,(0,V.jsxDEV)(`u`,{children:L(`코드로 연결`,`Use codes`)},void 0,!1,{fileName:W,lineNumber:307,columnNumber:9},this)]},void 0,!0,{fileName:W,lineNumber:305,columnNumber:7},this)]},void 0,!0,{fileName:W,lineNumber:174,columnNumber:5},this)}var pa=t.button`
  align-self: center;
  padding: 0.6em 0.4em;
  border: 0;
  font: inherit;
  font-size: 0.85em;
  cursor: pointer;
  color: ${R.sub};
  background: none;
  u {
    color: ${R.ice};
    text-underline-offset: 3px;
  }
  &:hover u {
    color: ${R.text};
  }
`,ma=t.div`
  padding: 0.35em 0.5em;
  font-size: 2.2em;
  letter-spacing: 0.25em;
  text-align: center;
  color: ${R.ice};
  background: ${R.panelDeep};
  ${z(R.line)}
`,ha=t.input`
  width: 100%;
  padding: 0.35em 0.5em;
  border: 0;
  font: inherit;
  font-size: 2em;
  letter-spacing: 0.25em;
  text-align: center;
  text-transform: uppercase;
  color: ${R.ice};
  background: ${R.panelDeep};
  ${z(R.lineStrong)}
  &::placeholder {
    color: ${R.faint};
    opacity: 0.5;
  }
  &:disabled {
    color: ${R.sub};
  }
`;function ga(e){let t=e?14:10,n=e?4:12,r=14*t+18,i={x:6,y:10,w:214,h:r};return{cw:14,ch:t,x0:i.x+9,y0:i.y+9,top:i,depth:n,w:226,h:10+r+n+14}}var _a=(e,t)=>({x:e.x0+t%15*e.cw,y:e.y0+Math.floor(t/15)*e.ch});function va(e,t,n){let r=Math.round((t-e.x0)/e.cw),i=Math.round((n-e.y0)/e.ch);return r<0||i<0||r>=15||i>=15?null:i*15+r|0}var G={ice0:`#eaf7ff`,ice1:`#d3ecfa`,ice2:`#bddff3`,ice3:`#a6d0ea`,groove:`#6f9cc0`,grooveLight:`#f4fbff`,face:[`#9bc9e6`,`#82b5d8`,`#6a9fc7`,`#5585b0`,`#43709a`],icicle:`#cfeaf9`,icicleDark:`#8dbadb`,snow:`#ffffff`,snowShade:`#cfe3f2`,shadow:`rgba(2, 8, 20, 0.55)`,mark:`#ff5f6d`,cursor:`#ffe27a`};function ya(e){let t=e|0;return()=>{t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,t|1);return e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}var K=(e,t,n,r,i=1,a=1)=>{e.fillStyle=r,e.fillRect(Math.round(t),Math.round(n),i,a)};function ba(e,t){let n=t.x0+14*t.cw,r=t.y0+14*t.ch;for(let i=0;i<15;i++){let a=t.y0+i*t.ch,o=t.x0+i*t.cw;K(e,t.x0,a+1,G.grooveLight,n-t.x0+1,1),K(e,o+1,t.y0,G.grooveLight,1,r-t.y0+1)}for(let i=0;i<15;i++){let a=t.y0+i*t.ch,o=t.x0+i*t.cw;K(e,t.x0,a,G.groove,n-t.x0+1,1),K(e,o,t.y0,G.groove,1,r-t.y0+1)}for(let n of[3,7,11])for(let r of[3,7,11])K(e,t.x0+r*t.cw-1,t.y0+n*t.ch-1,G.groove,3,3)}function xa(e,t=!0){let n=document.createElement(`canvas`);n.width=e.w,n.height=e.h;let r=n.getContext(`2d`),i=ya(1225),{x:a,y:o,w:s,h:c}=e.top;for(let t=0;t<4;t++)r.globalAlpha=.18+t*.08,K(r,a+4+t*2,o+c+e.depth+3+t,`#020810`,s-8-t*4,4-t);r.globalAlpha=1;for(let t=0;t<e.depth;t++){let n=G.face[Math.min(G.face.length-1,Math.floor(t/e.depth*G.face.length))];K(r,a,o+c+t,n,s,1)}for(let t=0;t<s;t+=3+Math.floor(i()*5)){let n=2+Math.floor(i()*(e.depth-3));K(r,a+t,o+c+1+Math.floor(i()*3),`rgba(255,255,255,0.18)`,1,n)}K(r,a,o+c,`#c4e4f6`,s,1);for(let t=3;t<s-3;t+=4+Math.floor(i()*7)){let n=2+Math.floor(i()*6);for(let i=0;i<n;i++){let s=i<n-2?2:1;K(r,a+t,o+c+e.depth+i,i===0?G.icicle:i<n-1?G.icicleDark:G.icicle,s,1)}}K(r,a,o,G.ice1,s,c);for(let e=0;e<s*c/9;e++){let e=a+Math.floor(i()*s),t=o+Math.floor(i()*c),n=i();K(r,e,t,n<.45?G.ice0:n<.85?G.ice2:G.ice3,n<.2?2:1,1)}for(let e=0;e<5;e++){let e=a+4+Math.floor(i()*(s-8)),t=o+4+Math.floor(i()*(c-8));for(let n=0;n<7+Math.floor(i()*8)&&(K(r,e,t,G.ice3),e+=i()<.5?1:-1,t+=+(i()<.6),!(e<a+2||e>a+s-3||t>o+c-3));n++);}K(r,a,o,`#ffffff`,s,1),K(r,a,o,`#ffffff`,1,c),K(r,a+s-1,o,G.ice3,1,c),t&&ba(r,e);let l=(e,t,n)=>{K(r,e,t,G.snow,n,2),K(r,e+1,t-1,G.snow,n-2,1),K(r,e,t+2,G.snowShade,n,1)};l(a-1,o-1,9),l(a+s-8,o-1,9),l(a+Math.floor(s*.42),o-1,6);for(let e=0;e<s;e+=9+Math.floor(i()*12))K(r,a+e,o+c-1,G.snow,3+Math.floor(i()*4),1);return n}function Sa(e,t,n,r){K(e,t,n,`#ffffff`),r&&(K(e,t-1,n,`#bfe9ff`),K(e,t+1,n,`#bfe9ff`),K(e,t,n-1,`#bfe9ff`),K(e,t,n+1,`#bfe9ff`))}var Ca=new Map;function wa(e){let t=Ca.get(e);return t||Ca.set(e,t=ka(e,11,.6).toDataURL()),t}function Ta(e,t,n,r){let i=devicePixelRatio||1,a=Math.min(n*i/e,r*i/t),o=i>=2?Math.floor(a*4)/4:Math.floor(a);return Math.max(1,o)/i}function Ea(e,t,n,r,i=G.cursor){let a=Math.max(4,Math.round(6*r)),o=Math.max(2,Math.round(2*r));for(let r of[-1,1])for(let s of[-1,1]){let c=Math.round(t+r*a),l=Math.round(n+s*a*.75);K(e,r<0?c:c-o+1,l,i,o,1),K(e,c,s<0?l:l-o+1,i,1,o)}}var Da=new Map,Oa={black:[`#04080f`,`#0a1424`,`#13233b`,`#1a304f`,`#24426a`,`#3a6a98`,`#9fe6ff`],white:[`#5c84a6`,`#8fb0cb`,`#b9d2e6`,`#d6e7f4`,`#ecf5fc`,`#ffffff`,`#ffffff`]};function ka(e,t,n){let r=Math.round(n*20)/20,i=`disc${e}${t}x${r}`,a=Da.get(i);if(a)return a;let o=Oa[e],s=t/2,c=Math.max(2,t*r/2),l=r>=.95?0:Math.max(1,Math.round(t*.15*Math.sqrt(1-r*r))),u=Math.ceil(c*2)+l,d=document.createElement(`canvas`);d.width=t,d.height=u;let f=d.getContext(`2d`),p=(e,t)=>((e+.5-s)/s)**2+((t+.5-c)/c)**2<=1,m=(e,t)=>((e+.5-s)/s)**2+((t+.5-c-l)/c)**2<=1,h=(e,t)=>t+.5>=c&&t+.5<=c+l&&Math.abs(e+.5-s)<=s,g=(e,n)=>e>=0&&n>=0&&e<t&&n<u&&(p(e,n)||m(e,n)||h(e,n));for(let e=0;e<u;e++)for(let n=0;n<t;n++)if(g(n,e)){if(!g(n-1,e)||!g(n+1,e)||!g(n,e-1)||!g(n,e+1))K(f,n,e,o[0]);else if(p(n,e)){let t=(n+.5-s)/s,r=(e+.5-c)/c,i=t*t+r*r,a=-.45*t-.55*r+.6*(1-i);K(f,n,e,o[a>.55?5:a>.15?4:3])}else{let t=Math.abs(n+.5-s)/s;K(f,n,e,o[t>.75?1:2])}}let _=Math.round(s-s*.45),v=Math.round(c-c*.5);return K(f,_,v,o[6],Math.max(1,Math.round(t*.18)),1),t>=11&&K(f,_-1,v+1,o[6],1,1),Da.set(i,d),d}function Aa(e,t,n,r,i,a,o=0,s=1,c=`all`,l=!0){let u=Math.max(5,Math.round(13*i))|1,d=ka(t,u,a),f=Math.round(n-u/2),p=Math.round(r+u*a/2),m=p-d.height-Math.round(o);if(c!==`stone`&&s===1){l&&(e.save(),e.globalAlpha=.16*Math.max(.3,1-o/(12*i)),e.translate(f,p+Math.round(o*.6)),e.scale(1,-.6),e.drawImage(d,0,-d.height),e.restore());let t=Math.max(.55,1-o/(24*i)),r=u/2*1.02*t;Na(e,n+u*.08,p-u*a/2,r,Math.max(1,r*a),Math.max(.12,.36-o/(25*i)))}return c!==`under`&&(e.globalAlpha=s,e.drawImage(d,f,m),e.globalAlpha=1),{top:m,d:u}}function ja(){let e=typeof matchMedia<`u`&&matchMedia(`(orientation: landscape) and (max-height: 540px)`).matches;return Math.max(200,innerHeight-(e?24:250))}function Ma(e=12){if(Fi())try{navigator.vibrate?.(e)}catch{}}function Na(e,t,n,r,i,a){let o=(a,o)=>{let s=Math.max(1,r*a),c=Math.max(.6,i*a);e.globalAlpha=o,e.fillStyle=G.shadow;for(let r=Math.floor(-c);r<=Math.ceil(c);r++){let i=(r+.5)/c;if(Math.abs(i)>1)continue;let a=Math.round(s*Math.sqrt(1-i*i));a>0&&e.fillRect(Math.round(t)-a,Math.round(n)+r,a*2,1)}};o(1,a*.45),o(.68,a*.6),e.globalAlpha=1}var Pa=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],Fa=(e,t)=>[e[0]-t[0],e[1]-t[1],e[2]-t[2]],Ia=e=>{let t=Math.hypot(e[0],e[1],e[2]);return[e[0]/t,e[1]/t,e[2]/t]};function La(e,t,n,r,i){let a=t/e,o=[0,1.05*a+.25,-.62],s=Ia(Fa([0,0,a*.42],o)),c=[1,0,0],l=[0,s[2],-s[1]],u=(e,t,n)=>{let r=Fa([e-.5,n,(1-t)*a],o),i=Pa(r,s);return{x:Pa(r,c)/i,y:-Pa(r,l)/i}},d=n/(u(1,1,0).x-u(0,1,0).x),f=u(0,0,0).y*d,p=u(0,1,-.045).y*d,m=Math.ceil(n+8),h=Math.ceil(p-f+r+i),g=m/2,_=r-f,v=(e,t,n=0)=>{let r=u(e,t,n);return{x:g+r.x*d,y:_+r.y*d}};return{w:m,h,thick:.045,project:v,scaleAt:(t,n)=>v(t+.5/e,n).x-v(t-.5/e,n).x,squashAt(e,t){let n=.02,r=v(e+n,t).x-v(e-n,t).x,i=v(e,t+n/a).y-v(e,t-n/a).y;return Math.min(1,Math.max(.2,i/r))},unproject(e,t){let n=(e-g)/d,r=-(t-_)/d,i=[s[0]+n*c[0]+r*l[0],s[1]+n*c[1]+r*l[1],s[2]+n*c[2]+r*l[2]];if(i[1]>=0)return null;let u=-o[1]/i[1],f=o[0]+u*i[0],p=o[2]+u*i[2],m=f+.5,h=1-p/a;return m>=0&&m<=1&&h>=0&&h<=1?{u:m,v:h}:null}}}var Ra=e=>[1,3,5].map(t=>parseInt(e.slice(t,t+2),16));function za(e,t,n,r,i,a,o){let s=document.createElement(`canvas`);s.width=e.w,s.height=e.h;let c=s.getContext(`2d`),l=t.getContext(`2d`).getImageData(0,0,t.width,t.height).data,u=c.createImageData(e.w,e.h),d=u.data,f=new Set(r.map(e=>Ra(e).join(`,`))),p=(e,r)=>{let i=Math.min(n.w-1,Math.max(0,Math.floor(e*n.w)))+n.x,a=((Math.min(n.h-1,Math.max(0,Math.floor(r*n.h)))+n.y)*t.width+i)*4;return[l[a],l[a+1],l[a+2]]},m=e.project(0,1,-e.thick),h=e.project(1,1,-e.thick);for(let e=0;e<6;e++){c.globalAlpha=.08+e*.05,c.fillStyle=`#020810`;let t=e*3;c.fillRect(Math.round(m.x+t),Math.round(m.y+2+e),Math.round(h.x-m.x-t*2),3)}c.globalAlpha=1;let g=c.getImageData(0,0,e.w,e.h).data;d.set(g);let _=e.project(0,0),v=Math.floor(_.y),y=Math.ceil(e.project(0,1).y),b=[.2,.5,.8];for(let t=v;t<=y;t++)for(let n=0;n<e.w;n++){let r=e.unproject(n+.5,t+.5);if(!r)continue;let i=0,a=null;for(let r of b)for(let o of b){let s=e.unproject(n+o,t+r);if(!s)continue;let c=p(s.u,s.v);f.has(c.join(`,`))&&(i++,a=c)}let o=i>=2&&a?a:p(r.u,r.v),s=.9+.1*r.v,c=(t*e.w+n)*4;d[c]=o[0]*s,d[c+1]=o[1]*s,d[c+2]=o[2]*s,d[c+3]=255}c.putImageData(u,0,0),o?.(c);let x=e.project(0,1).y,S=Math.max(2,Math.round(m.y-x));for(let t=0;t<=S;t++){let n=-e.thick*(t/S),r=e.project(0,1,n),a=e.project(1,1,n);c.fillStyle=t===0?`#d4edfb`:i[Math.min(i.length-1,Math.floor(t/(S+1)*i.length))],c.fillRect(Math.round(r.x),Math.round(r.y),Math.round(a.x-r.x),1)}let C=9,w=()=>(C=C*16807%0x7fffffff)/0x7fffffff;for(let t=.01;t<.99;t+=.012+w()*.03){let n=e.project(t,1,-e.thick*.2);c.fillStyle=`rgba(255,255,255,0.16)`,c.fillRect(Math.round(n.x),Math.round(n.y),1,Math.max(1,Math.round(S*(.3+w()*.6))))}for(let t=.02;t<.98;t+=.02+w()*.045){let n=e.project(t,1,-e.thick),r=2+Math.floor(w()*7);for(let e=0;e<r;e++)c.fillStyle=e<r-1?a[1]:a[0],c.fillRect(Math.round(n.x),Math.round(n.y)+e,e<r-2?2:1,1);c.fillStyle=a[0],c.fillRect(Math.round(n.x),Math.round(n.y),1,Math.max(1,r-2))}for(let t=0;t<=60;t++){let n=t/60,r=e.project(n,0);c.fillStyle=`#ffffff`,c.fillRect(Math.round(r.x),Math.round(r.y),1,1)}for(let t=0;t<=80;t++){let n=t/80,r=e.project(0,n),i=e.project(1,n);c.fillStyle=`rgba(255,255,255,0.85)`,c.fillRect(Math.round(r.x),Math.round(r.y),1,1),c.fillStyle=`rgba(120,170,210,0.9)`,c.fillRect(Math.round(i.x)-1,Math.round(i.y),1,1)}let T=(t,n)=>{let r=e.project(t,n),i=Math.max(4,Math.round(e.scaleAt(t,n)*7));c.fillStyle=`#ffffff`,c.fillRect(Math.round(r.x-i/2),Math.round(r.y)-1,i,2),c.fillRect(Math.round(r.x-i/2)+1,Math.round(r.y)-2,i-2,1),c.fillStyle=`#cfe3f2`,c.fillRect(Math.round(r.x-i/2),Math.round(r.y)+1,i,1)};return T(.02,.01),T(.98,.01),T(.02,.995),T(.98,.995),s}function Ba(e,t,n,r,i,a,o){let s=t.project(n,r),c=t.project(i,a);if(e.fillStyle=o,Math.abs(c.y-s.y)<.5){e.fillRect(Math.round(Math.min(s.x,c.x)),Math.round(s.y),Math.round(Math.abs(c.x-s.x))+1,1);return}let l=Math.ceil(Math.max(Math.abs(c.x-s.x),Math.abs(c.y-s.y)));for(let t=0;t<=l;t++){let n=t/l;e.fillRect(Math.round(s.x+(c.x-s.x)*n),Math.round(s.y+(c.y-s.y)*n),1,1)}}var Va=`#2f6591`,Ha=[`#ffffff`,`#e4f6ff`,`#bfe8ff`,`#8fd2f5`,`#5fb4e6`],Ua={shatter:900,ring:650,crystals:1e9,snow:2600,line:900},Wa=e=>e[Math.floor(Math.random()*e.length)],Ga=new WeakMap;function Ka(e){let t=Ga.get(e);if(t)return t;let n=document.createElement(`canvas`);n.width=e.width,n.height=e.height;let r=n.getContext(`2d`);r.drawImage(e,0,0),r.globalCompositeOperation=`source-atop`,r.fillStyle=`rgba(190, 236, 255, 0.62)`,r.fillRect(0,0,n.width,n.height),r.fillStyle=`rgba(255, 255, 255, 0.85)`;for(let e=-n.height;e<n.width;e+=5)for(let t=0;t<n.height;t++)(t+e)%9==0&&r.fillRect(e+t*.5,t,1,1);return Ga.set(e,n),n}function qa(e,t,n,r){let i=[],a=18+Math.floor(r.width/2);for(let e=0;e<a;e++){let e=Math.random()*Math.PI*2,a=25+Math.random()*55;i.push({x:t+(Math.random()-.5)*r.width*.6,y:n-Math.random()*r.height*.8,vx:Math.cos(e)*a,vy:Math.sin(e)*a-40,c:Wa(Ha),s:Math.random()<.3?2:1})}return{kind:`shatter`,t0:e,x:t,y:n,sprite:r,shards:i}}var Ja=(e,t,n,r,i)=>({kind:`ring`,t0:e,x:t,y:n,r,q:i});function Ya(e,t,n,r){return{kind:`crystals`,t0:e,x:t,y:n,k:r,spikes:Array.from({length:9},(e,t)=>({a:t/9*Math.PI*2+Math.random()*.4,len:(5+Math.random()*6)*r}))}}function Xa(e,t,n){return{kind:`snow`,t0:e,w:t,h:n,flakes:Array.from({length:Math.round(t*n/500)},()=>({x:Math.random()*t,y:-Math.random()*n*.8,v:25+Math.random()*35,d:Math.random()*6}))}}var Za=(e,t,n)=>({kind:`line`,t0:e,a:t,b:n}),Qa=(e,t,n,r,i=1,a=1)=>{e.fillStyle=r,e.fillRect(Math.round(t),Math.round(n),i,a)};function $a(e,t,n){let r=[];for(let i of t){let t=n-i.t0;if(t>Ua[i.kind]||(r.push(i),t<0))continue;let a=t/Ua[i.kind];switch(i.kind){case`shatter`:{if(t<180){let n=Ka(i.sprite);e.drawImage(n,Math.round(i.x-n.width/2),Math.round(i.y-n.height+1)),e.fillStyle=`#ffffff`;let r=i.x,a=i.y-n.height*.55,o=t/180;for(let t=0;t<4;t++){let i=t*1.7+.4;for(let t=0;t<n.width*.45*o;t++)e.fillRect(Math.round(r+Math.cos(i)*t+Math.sin(t*1.3)*.6),Math.round(a+Math.sin(i)*t),1,1)}break}let n=(t-180)/1e3;e.globalAlpha=Math.max(0,1-(t-180)/(Ua.shatter-180));for(let t of i.shards){let r=t.x+t.vx*n,i=t.y+t.vy*n+160*n*n;Qa(e,r,i+1,Va,t.s,t.s),Qa(e,r,i,t.c,t.s,t.s)}e.globalAlpha=1;break}case`ring`:{let t=3+i.r*a;e.globalAlpha=1-a;let n=Math.max(12,Math.round(t*3));for(let r of[0,1])for(let a=0;a<n;a++){let o=a/n*Math.PI*2,s=i.x+Math.cos(o)*t,c=i.y+Math.sin(o)*t*i.q;r===0?Qa(e,s,c+1,Va):Qa(e,s,c,a%3==0?`#ffffff`:`#bfe8ff`)}e.globalAlpha=1;break}case`crystals`:{let n=Math.min(1,t/500);for(let t of i.spikes){let r=t.len*n;for(let n=0;n<r;n++)Qa(e,i.x+Math.cos(t.a)*n,i.y+Math.sin(t.a)*n*.45-n*.6,n>r-2?`#ffffff`:n%2?`#bfe8ff`:`#8fd2f5`)}Math.sin(t/120)>.6&&Qa(e,i.x+Math.sin(t/300)*6*i.k,i.y-9*i.k,`#ffffff`,1,1);break}case`snow`:{let n=t/1e3;e.globalAlpha=Math.min(1,(Ua.snow-t)/600);for(let t of i.flakes){let r=t.y+t.v*n;r<0||r>i.h||Qa(e,t.x+Math.sin(n*2+t.d)*3,r,t.d>4?`#ffffff`:`#d4efff`)}e.globalAlpha=1;break}case`line`:{let n=Math.ceil(Math.hypot(i.b.x-i.a.x,i.b.y-i.a.y)),r=Math.min(1,t/450)*n,a=Math.min(1,(Ua.line-t)/500);for(let o=0;o<=r;o++){let s=i.a.x+(i.b.x-i.a.x)*o/n,c=i.a.y+(i.b.y-i.a.y)*o/n,l=r-o<5&&r<n;e.globalAlpha=l?1:a*.9,Qa(e,s,c-2,Va,1,4),Qa(e,s,c-1,l||(o+Math.floor(t/80))%7==0?`#ffffff`:`#bfe8ff`,1,2)}e.globalAlpha=1;break}}}return r}var eo=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/boardKit.tsx`;function to(e,t,n){let[r,i]=(0,l.useState)(2);return(0,l.useEffect)(()=>{let r=n.current;if(!r)return;let a=()=>i(Ta(e,t,r.clientWidth,ja()));a();let o=new ResizeObserver(a);return o.observe(r),addEventListener(`resize`,a),()=>{o.disconnect(),removeEventListener(`resize`,a)}},[e,t,n]),r}var no=e=>t=>{let n=[e.project(0,0),e.project(1,0),e.project(1,1),e.project(0,1)];t.beginPath(),t.moveTo(n[0].x,n[0].y);for(let e of n.slice(1))t.lineTo(e.x,e.y);t.closePath(),t.clip()};function ro(e,t,n){for(let r=e.length-1;r>=0;r--){let i=e[r],a=Math.floor(t-i.left),o=Math.floor(n-i.top);if(!(a<0||o<0||a>=i.w||o>=i.h)&&i.sprite.getContext(`2d`).getImageData(a,o,1,1).data[3]>0)return i.sq}return null}function io(e,t,n,r,i,a){return e===`capture`?a?[qa(t,n.x,n.y,a),Ja(t,n.x,n.y,r*.8,n.q)]:[]:e===`check`?[Ja(t,n.x,n.y,r*1.1,n.q),Ja(t+160,n.x,n.y,r*.8,n.q)]:[Ja(t,n.x,n.y,r*1.6,n.q),Ya(t,n.x,n.y,n.k),Xa(t,i.w,i.h)]}function ao(e,t,n){let r=(0,l.useRef)(n);r.current=n;let i=(0,l.useRef)(null),a=(0,l.useRef)(null),o=n=>{let r=e.current.getBoundingClientRect();return{x:(n.clientX-r.left)/r.width*t.w,y:(n.clientY-r.top)/r.height*t.h}},s=(e,t,n,i)=>({x:t+e.dx,y:n+e.dy-(i?r.current.lift(e.sq):0)}),c=e=>{if(e.button!==0||!e.isPrimary)return;let{x:t,y:n}=o(e),i=r.current.pick(t,n);if(i!==null&&r.current.canGrab(i)){let o=r.current.base(i);a.current={id:e.pointerId,sq:i,cx:e.clientX,cy:e.clientY,wasSel:r.current.sel===i,dx:o.x-t,dy:o.y-n},r.current.grab(i);try{e.currentTarget.setPointerCapture?.(e.pointerId)}catch{}}else a.current=null,r.current.press(i)},u=e=>{let t=a.current;if(!t||t.id!==e.pointerId||!i.current&&Math.hypot(e.clientX-t.cx,e.clientY-t.cy)<6)return;let{x:n,y:c}=o(e),l=e.pointerType!==`mouse`,u=s(t,n,c,l);i.current={sq:t.sq,x:n,y:c,touch:l,fx:u.x,fy:u.y,over:r.current.target(u.x,u.y)}},d=(e,t)=>{let n=a.current;if(!n||n.id!==e.pointerId)return;a.current=null;let c=i.current;if(i.current=null,!t){if(c){let{x:t,y:i}=o(e),a=s(n,t,i,c.touch);r.current.drop(r.current.target(a.x,a.y))}else n.wasSel&&r.current.press(n.sq)}};return{drag:i,handlers:{onPointerDown:c,onPointerMove:u,onPointerUp:e=>d(e,!1),onPointerCancel:e=>d(e,!0)}}}var oo=3,so=-1;function co(){so<0&&(so=ki()),so<oo&&Ai(++so)}function lo({show:e,text:t=L(`한 번 더 누르면 둬요`,`Tap again to place`)}){return so<0&&(so=ki()),e&&so<oo?(0,V.jsxDEV)(uo,{role:`note`,children:t},void 0,!1,{fileName:eo,lineNumber:266,columnNumber:38},this):null}var uo=t.p`
  position: absolute;
  left: 50%;
  bottom: 0.4em;
  z-index: 8;
  margin: 0;
  padding: 0.3em 0.8em;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: 0.85em;
  color: ${R.ink};
  background: ${R.ice};
  pointer-events: none;
`,fo=t.div`
  position: relative;
  display: flex;
  justify-content: center;
  width: min(100%, 60rem);

  canvas {
    display: block;
    image-rendering: pixelated;
    touch-action: manipulation;
    outline: none;
  }
  canvas:focus-visible {
    outline: 2px dashed ${R.accent};
    outline-offset: 4px;
  }
`,po=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/Banner.tsx`;function mo(){let[e,t]=(0,l.useState)(null),n=(0,l.useCallback)((e,n=!1)=>t({text:e,big:n,key:performance.now()}),[]);return(0,l.useEffect)(()=>{if(!e)return;let n=setTimeout(()=>t(null),e.big?2400:1100);return()=>clearTimeout(n)},[e]),[e&&(0,V.jsxDEV)(_o,{"data-big":e.big,role:`status`,children:e.text},e.key,!1,{fileName:po,lineNumber:29,columnNumber:5},this),n,(0,l.useCallback)(()=>t(null),[])]}var ho=r`
  0% { opacity: 0; transform: translate(-50%, -50%) scale(1.8); }
  12% { opacity: 1; transform: translate(-50%, -50%) scale(0.92); }
  20% { transform: translate(-50%, -50%) scale(1.04); }
  28%, 80% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -62%) scale(1); }
`,go=r`
  0%, 100% { color: #e9f7ff; }
  50% { color: #ffffff; }
`,_o=t.div`
  position: absolute;
  left: 50%;
  top: 30%;
  z-index: 9;
  pointer-events: none;
  white-space: nowrap;
  font-size: 2.2em;
  color: #e9f7ff;
  /* 짙은 테두리 (밝은 얼음판 위에서도 읽히게) + 아래로 두 겹 얼음 두께 */
  text-shadow:
    -2px 0 0 #0b2440,
    2px 0 0 #0b2440,
    0 -2px 0 #0b2440,
    0 2px 0 #0b2440,
    -2px 2px 0 #0b2440,
    2px 2px 0 #0b2440,
    -2px -2px 0 #0b2440,
    2px -2px 0 #0b2440,
    0 4px 0 #7cc4f2,
    0 6px 0 #2f6591,
    0 8px 0 #0b2440;
  animation:
    ${ho} 1.1s steps(18) forwards,
    ${go} 0.4s steps(2) infinite;
  &[data-big='true'] {
    font-size: 3em;
    animation:
      ${ho} 2.4s steps(30) forwards,
      ${go} 0.4s steps(2) infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    &,
    &[data-big='true'] {
      animation: none;
    }
    transform: translate(-50%, -50%);
  }
`,vo=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/Board.tsx`,yo=112,bo=24;function xo(e){let t=ga(!0),n=xa(t,e);if(e)return{w:t.w,h:t.h,image:n,at:e=>({..._a(t,e),k:1,q:1}),hit:(e,n)=>va(t,e,n),reflect:!1,clip:()=>{}};let{x:r,y:i,w:a,h:o}=t.top,s=La(a,o,Math.round(a*1.32),10,26),c=e=>{let n=_a(t,e);return{u:(n.x+.5-r)/a,v:(n.y+.5-i)/o}},l=za(s,n,t.top,[],G.face,[G.icicle,G.icicleDark],e=>{let t=c(0),n=c(224);for(let r=0;r<15;r++){let i=c(r*15).v,a=c(r).u,o=s.project(t.u,i),l=s.project(n.u,i);e.fillStyle=G.grooveLight,e.fillRect(Math.round(o.x),Math.round(o.y)+1,Math.round(l.x-o.x)+1,1),Ba(e,s,t.u,i,n.u,i,G.groove),Ba(e,s,a,t.v,a,n.v,G.groove)}for(let t of[3,7,11])for(let n of[3,7,11]){let r=c(t*15+n),i=s.project(r.u,r.v),a=Math.max(2,Math.round(3*s.scaleAt(r.u,r.v)));e.fillStyle=G.groove,e.fillRect(Math.round(i.x-a/2),Math.round(i.y-a/2),a,a)}});return{w:s.w,h:s.h,image:l,at(e){let{u:t,v:n}=c(e);return{...s.project(t,n),k:s.scaleAt(t,n),q:s.squashAt(t,n)}},hit(e,n){let c=s.unproject(e,n);return c?va(t,r+c.u*a-.5,i+c.v*o-.5):null},reflect:!0,clip:no(s)}}function So({game:e,playable:t,onPlace:n,flat:r=!1}){let i=(0,l.useMemo)(()=>xo(r),[r]),a=(0,l.useRef)(null),o=(0,l.useRef)(null),s=to(i.w,i.h,a),[c,u]=(0,l.useState)(null),[d,f]=(0,l.useState)(null),[p,m]=(0,l.useState)(null),h=(0,l.useRef)({game:e,ghost:null,pending:null,cursor:null,dropAt:0,won:!1,clearFx:!1}),g=t?d??p??c:null;h.current.game=e,h.current.ghost=g!==null&&!e.board[g]?g:null,h.current.pending=d,h.current.cursor=p;let _=e.moves.length,[v,y,b]=mo(),x=(0,l.useRef)(_);(0,l.useLayoutEffect)(()=>{f(null);let e=x.current;x.current=_,_===e+1?(h.current.dropAt=performance.now(),h.current.game.line&&(h.current.won=!0,y(L(`오목!`,`Five in a row!`),!0))):(h.current.won=!1,h.current.clearFx=!0,b())},[_,y,b]),(0,l.useEffect)(()=>f(null),[t]),(0,l.useEffect)(()=>{let e=o.current;if(!e)return;let t=e.getContext(`2d`);t.imageSmoothingEnabled=!1;let n=0,r=0,a=matchMedia(`(prefers-reduced-motion: reduce)`).matches,s=[],c=e=>{if(n=requestAnimationFrame(c),e-r<1e3/bo)return;r=e;let{game:o,ghost:l,pending:u,cursor:d,dropAt:f}=h.current,p=e/1e3;t.clearRect(0,0,i.w,i.h),t.drawImage(i.image,0,0);let m=o.moves.at(-1),g=new Set(o.line??[]),_=e-f,v=new Map;for(let e=0;e<15;e++)for(let n=0;n<15;n++){let r=e*15+n,s=o.board[r],c=i.at(r);if(s){let o=0;if(r===m&&_<260&&!a){let e=_/260;o=e<.7?18*c.k*(1-e/.7)**2:2*c.k*Math.sin((e-.7)/.3*Math.PI)}g.has(r)&&!a&&(o=(1.5+1.5*Math.sin(p*6+n*.9+e*.9))*c.k),t.save(),i.clip(t),Aa(t,s,c.x,c.y,c.k,c.q,o,1,`under`,i.reflect),t.restore();let l=Aa(t,s,c.x,c.y,c.k,c.q,o,1,`stone`);v.set(r,l.top)}else if(r===l){let e=r===u?.55+.25*Math.sin(p*8):.45;Aa(t,o.turn,c.x,c.y,c.k,c.q,0,e,`stone`)}}if(m!==void 0&&_<420&&_>160&&!a){let e=i.at(m),n=(_-160)/260;t.fillStyle=G.snow;for(let r of[-1,1])t.fillRect(Math.round(e.x+r*(6+n*5)*e.k),Math.round(e.y+(2-n*3)*e.k),1,1),t.fillRect(Math.round(e.x+r*(4+n*7)*e.k),Math.round(e.y+(4-n*2)*e.k),1,1)}if(m!==void 0&&!o.result){let e=i.at(m),n=a?0:Math.round(Math.sin(p*5)),r=(v.get(m)??e.y-10)-3+n;t.fillStyle=G.mark,t.fillRect(Math.round(e.x)-2,r-2,5,1),t.fillRect(Math.round(e.x)-1,r-1,3,1),t.fillRect(Math.round(e.x),r,1,1)}if(o.line&&!a)for(let e of o.line){let n=i.at(e),r=(p*3+e*.37)%2,a=v.get(e)??n.y-9;r<.5&&Sa(t,Math.round(n.x+5*n.k),a+1,r<.25),r>1&&r<1.4&&Sa(t,Math.round(n.x-6*n.k),a+Math.round(6*n.k),r<1.2)}if(h.current.won&&_>260&&(h.current.won=!1,o.line&&!a)){let t=[...o.line].sort((e,t)=>e-t).map(e=>{let t=i.at(e);return{x:t.x,y:t.y,k:t.k,q:t.q}});t.forEach((t,n)=>s.push(Ja(e+n*90,t.x,t.y,12*t.k,t.q)));let n=t[0],r=t[t.length-1];s.push(Za(e+200,{x:n.x,y:n.y-3*n.k},{x:r.x,y:r.y-3*r.k}),Xa(e,i.w,i.h))}if(h.current.clearFx&&(h.current.clearFx=!1,s=[]),s=$a(t,s,e),d!==null){let e=i.at(d);Ea(t,e.x,e.y,e.k)}};return n=requestAnimationFrame(c),()=>cancelAnimationFrame(n)},[i]);let S=e=>{let t=o.current.getBoundingClientRect();return i.hit((e.clientX-t.left)/t.width*i.w,(e.clientY-t.top)/t.height*i.h)},C=(r,i)=>{if(r!==null&&t&&!e.board[r]){if(i&&d!==r)return f(r);i&&co(),f(null),n(r)}},w=r=>{let i={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[r.key],a=p??yo;if(i){r.preventDefault();let e=Math.min(14,Math.max(0,a%15+i[0])),t=Math.min(14,Math.max(0,Math.floor(a/15)+i[1]));m(t*15+e)}else if(r.key===`Enter`||r.key===` `){if(r.preventDefault(),p===null)return m(yo);t&&!e.board[p]&&n(p)}},T=(0,l.useRef)(!1);return(0,V.jsxDEV)(fo,{ref:a,children:[(0,V.jsxDEV)(`canvas`,{ref:o,width:i.w,height:i.h,style:{width:i.w*s,height:i.h*s,cursor:t?`pointer`:`default`},tabIndex:0,role:`grid`,"aria-label":L(`오목판, ${e.result?`판이 끝남`:`${e.turn===`black`?`흑`:`백`} 차례`}. 화살표로 자리를 옮기고 Enter로 둬요`,`Gomoku board, ${e.result?`game over`:`${e.turn===`black`?`Black`:`White`} to move`}. Arrow keys to move, Enter to place`),onKeyDown:w,onFocus:e=>p===null&&e.currentTarget.matches(`:focus-visible`)&&m(yo),onBlur:()=>m(null),onPointerDown:e=>T.current=e.pointerType!==`mouse`,onPointerMove:e=>e.pointerType===`mouse`&&u(S(e)),onPointerLeave:()=>u(null),onClick:e=>C(S(e),T.current)},void 0,!1,{fileName:vo,lineNumber:372,columnNumber:7},this),(0,V.jsxDEV)(lo,{show:d!==null},void 0,!1,{fileName:vo,lineNumber:400,columnNumber:7},this),v]},void 0,!0,{fileName:vo,lineNumber:371,columnNumber:5},this)}var Co=7,wo=174;function To(){let e=document.createElement(`canvas`);e.width=wo+12,e.height=wo+30;let t=e.getContext(`2d`),n=ya(77);t.fillStyle=`#123a62`,t.fillRect(6,10,wo,wo);for(let e=0;e<wo*wo/7;e++){let e=n();t.fillStyle=e<.5?`#16446f`:e<.85?`#1c4f80`:`#2a6396`,t.fillRect(6+Math.floor(n()*wo),10+Math.floor(n()*wo),e<.3?2:1,1)}for(let e=0;e<14;e++){let e=13+Math.floor(n()*(wo-14)),r=17+Math.floor(n()*(wo-14));t.fillStyle=`#cfe6f6`,t.fillRect(e,r,2+Math.floor(n()*3),1),t.fillStyle=`#8fb8d8`,t.fillRect(e,r+1,2,1)}return t.fillStyle=`#dff1fb`,t.fillRect(6,10,wo,3),t.fillRect(6,10,3,wo),t.fillRect(6+wo-3,10,3,wo),t.fillRect(6,10+wo-3,wo,3),{canvas:e,top:{x:6,y:10,w:wo,h:wo}}}var Eo=null;function Do(){if(Eo)return Eo;let{canvas:e,top:t}=To(),n=La(t.w,t.h,Math.round(t.w*1.42),18,24),r=(e,n)=>({u:(Co+e*16)/t.w,v:(Co+n*16)/t.h}),i=za(n,e,t,[`#dff1fb`],[`#3b6f9c`,`#2f5f8a`,`#245079`,`#1b4066`,`#143352`],[G.icicle,G.icicleDark],e=>{for(let t=0;t<=10;t++){let i=r(0,t),a=r(10,t);Ba(e,n,i.u,i.v,a.u,a.v,`#2f6591`);let o=r(t,0),s=r(t,10);Ba(e,n,o.u,o.v,s.u,s.v,`#2f6591`)}});return Eo={view:n,w:n.w,h:n.h,image:i,at(e,t,i=0){let a=r(e,t);return n.project(a.u,a.v,i)},scaleAt(e,t){let i=r(e,t);return n.scaleAt(i.u,i.v)*16},hit(e,r){let i=n.unproject(e,r);if(!i)return null;let a=Math.floor((i.u*t.w-Co)/16),o=Math.floor((i.v*t.h-Co)/16);return a<0||o<0||a>=10||o>=10?null:o*10+a}},Eo}function Oo(e,t,n){let r=t.map(e=>e.y),i=Math.round(Math.min(...r)),a=Math.round(Math.max(...r));e.fillStyle=n;for(let n=i;n<=a;n++){let r=n+.5,i=1/0,a=-1/0;for(let e=0;e<t.length;e++){let n=t[e],o=t[(e+1)%t.length];if(n.y<=r&&o.y>r||o.y<=r&&n.y>r){let e=n.x+(r-n.y)/(o.y-n.y)*(o.x-n.x);i=Math.min(i,e),a=Math.max(a,e)}}a>i&&e.fillRect(Math.round(i),n,Math.max(1,Math.round(a)-Math.round(i)),1)}}function ko(e,t,n,r){let i=Math.max(1,Math.ceil(Math.max(Math.abs(n.x-t.x),Math.abs(n.y-t.y))));e.fillStyle=r;for(let r=0;r<=i;r++)e.fillRect(Math.round(t.x+(n.x-t.x)*r/i),Math.round(t.y+(n.y-t.y)*r/i),1,1)}function Ao(e,t,n,r,i,a){let o=n.map(([t,n])=>e.at(t,n,r)),s=n.map(([t,n])=>e.at(t,n,i)),c=n.map((e,t)=>{let r=(t+1)%n.length,[i,a]=n[t],[s,c]=n[r];return{i:t,j:r,nx:c-a,ny:-(s-i),depth:(o[t].y+o[r].y)/2}});c.sort((e,t)=>e.depth-t.depth);for(let e of c)e.ny<0&&Math.abs(e.ny)>=Math.abs(e.nx)||Oo(t,[o[e.i],o[e.j],s[e.j],s[e.i]],Math.abs(e.nx)>Math.abs(e.ny)?a.dark:a.side);Oo(t,s,a.top);for(let e=0;e<s.length;e++)ko(t,s[e],s[(e+1)%s.length],a.line)}var jo={top:`#e3edf4`,side:`#8fa9bf`,dark:`#647f96`,line:`#1b2b3d`},Mo={top:`#f6fbff`,side:`#b7cad9`,dark:`#8ea6ba`,line:`#1b2b3d`},No={top:`#a9bdcd`,side:`#6e879c`,dark:`#536b80`,line:`#152433`},Po={top:`#bfe6fb`,side:`#6fa6cf`,dark:`#4d84b0`,line:`#173a5c`};function Fo(e,t,n,r,i=1){let a=n.map(e=>e%10),o=n.map(e=>Math.floor(e/10)),s=new Set(o).size===1,c=n.length,l=Math.min(...s?a:o),u=s?o[0]:a[0],d=(e,t)=>s?[l+e,u+t]:[u+t,l+c-e],f=r?-.012:0,p=r?Po:jo,m=r?Po:Mo,h=r?Po:No;t.globalAlpha=i;let g=.1;Ao(e,t,[d(g,.2),d(c-.55,.2),d(c-g,.5),d(c-.55,.8),d(g,.8)],f-.004,f+.016,p);let _=(n,r,i,a,o,s,c)=>{Ao(e,t,[d(n,i),d(r,i),d(r,a),d(n,a)],o,s,c)},v=f+.016,y=Math.min(1.3,c*.32);_(.45,.45+y,.3,.7,v,v+.022,m),c>=4&&_(.45+y*.25,.45+y*.55,.38,.62,v+.022,v+.04,h),c>=3&&_(c-1.45,c-1,.36,.64,v,v+.012,h),c>=5&&_(c-2.45,c-2,.36,.64,v,v+.012,h),r||ko(t,e.at(...d(.45+y,.4),v+.016),e.at(...d(.45+y,.6),v+.016),`#24425f`),t.globalAlpha=1}function Io(e,t,n,r,i,a){let o=n%10+.5,s=Math.floor(n/10)+.5,c=e.at(o,s,r);if(a){t.fillStyle=`#ffffff`,t.fillRect(Math.round(c.x)-1,Math.round(c.y)-1,3,1),t.fillRect(Math.round(c.x),Math.round(c.y)-2,1,3);return}let l=n%10,u=Math.floor(n/10),d=.16;Oo(t,[e.at(l+d,u+d,r),e.at(l+1-d,u+d,r),e.at(l+1-d,u+1-d,r),e.at(l+d,u+1-d,r)],`#5a1a24`),ko(t,e.at(l+.25,u+.3,r),e.at(l+.75,u+.7,r),`#ff8a5c`),ko(t,e.at(l+.7,u+.25,r),e.at(l+.35,u+.72,r),`#ff8a5c`);let f=e.scaleAt(o,s),p=n*13.7;for(let e=0;e<12;e++){let n=(i*2.6+e*.29+p)%1,r=Math.sin(p+e*2.1+i*5)*.22*f,a=-n*.6*f,o=Math.max(1,Math.round((1-n)*.16*f));t.fillStyle=n<.3?`#fff3b0`:n<.6?`#ff9f43`:`#e0483e`,t.fillRect(Math.round(c.x+r-o/2),Math.round(c.y+a-o),o,o)}for(let e=0;e<4;e++){let n=(i*.8+e*.25+p)%1;t.globalAlpha=.6*(1-n),t.fillStyle=e%2?`#8a9aa8`:`#6b7a87`;let r=Math.max(2,Math.round(.14*f*(.6+n)));t.fillRect(Math.round(c.x+Math.sin(p+e+i)*.15*f+n*.25*f),Math.round(c.y-(.55+n*.7)*f),r,r)}t.globalAlpha=1}function Lo(e,t,n,r){let i=n%10+.5,a=Math.floor(n/10)+.5,o=e.at(i,a);t.fillStyle=`rgba(223, 241, 251, 0.8)`;for(let n=0;n<10;n++){let r=n/10*Math.PI*2,o=e.at(i+Math.cos(r)*.28,a+Math.sin(r)*.28);t.fillRect(Math.round(o.x),Math.round(o.y),1,1)}let s=Math.round(Math.sin(r*3+n)*.6);t.fillStyle=`#ffffff`,t.fillRect(Math.round(o.x),Math.round(o.y)-1+s,1,2)}function Ro(e,t,n,r){let i=n%10,a=Math.floor(n/10),o=[e.at(i,a),e.at(i+1,a),e.at(i+1,a+1),e.at(i,a+1)];for(let e=0;e<4;e++)ko(t,o[e],o[(e+1)%4],r)}var zo=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/BattleBoard.tsx`,Bo=e=>e===0?L(`선공`,`1st`):L(`후공`,`2nd`),Vo=[`Carrier`,`Battleship`,`Cruiser`,`Submarine`,`Destroyer`],Ho=24,Uo=()=>Math.floor(Math.random()*Pt);function Wo({state:e,label:t,onShoot:n,small:r=!1}){let i=(0,l.useMemo)(()=>Do(),[]),a=(0,l.useRef)(null),o=(0,l.useRef)(null),s=to(i.w,i.h,a),[c,u]=(0,l.useState)(null),[d,f]=(0,l.useState)(null),p=(0,l.useRef)({state:e,aim:c,cursor:d,fresh:null,clear:!1});p.current={...p.current,state:e,aim:c,cursor:d},(0,l.useEffect)(()=>{e.fresh!==null&&(p.current.fresh=e.fresh)},[e.fresh]),(0,l.useEffect)(()=>{n||u(null)},[n]),(0,l.useEffect)(()=>{let e=o.current;if(!e)return;let t=e.getContext(`2d`);t.imageSmoothingEnabled=!1;let n=matchMedia(`(prefers-reduced-motion: reduce)`).matches,r=0,a=0,s=[],c=e=>{if(r=requestAnimationFrame(c),e-a<1e3/Ho)return;a=e;let{state:o,aim:l,cursor:u}=p.current,d=n?0:e/1e3;t.clearRect(0,0,i.w,i.h),t.drawImage(i.image,0,0);for(let e of o.misses)Lo(i,t,e,d);let f=o.ships.slice().sort((e,t)=>Math.min(...e.cells)-Math.min(...t.cells));for(let e of f)Fo(i,t,e.cells,e.sunk);let m=new Map;for(let e of o.ships)for(let t of e.cells)m.set(t,e.sunk);for(let e of o.hits){let n=m.get(e);Io(i,t,e,n===void 0||n?.004:.016,d,!!n)}l!==null&&Ro(i,t,l,`#ffe27a`),u!==null&&u!==l&&Ro(i,t,u,`#bfe8ff`);let h=p.current.fresh;if(h!==null&&!n){p.current.fresh=null;let t=h%10+.5,n=Math.floor(h/10)+.5,r=i.at(t,n),a=i.scaleAt(t,n);s.push(Ja(e,r.x,r.y,a*1.2,.55)),o.hits.includes(h)&&s.push(Ja(e+120,r.x,r.y,a*.7,.55)),o.ships.some(e=>e.sunk&&e.cells.includes(h))&&s.push(Xa(e,i.w,i.h))}s=$a(t,s,e)};return r=requestAnimationFrame(c),()=>cancelAnimationFrame(r)},[i]);let m=e=>{let t=o.current.getBoundingClientRect();return i.hit((e.clientX-t.left)/t.width*i.w,(e.clientY-t.top)/t.height*i.h)},h=(0,l.useRef)(!1),g=(t,r)=>{if(t===null||!n||!e.canShoot(t))return u(null);if(r&&c!==t)return u(t);r&&co(),u(null),n(t)};return(0,V.jsxDEV)(Ko,{"data-small":r,children:[(0,V.jsxDEV)(`small`,{children:t},void 0,!1,{fileName:zo,lineNumber:186,columnNumber:7},this),(0,V.jsxDEV)(fo,{ref:a,children:[(0,V.jsxDEV)(`canvas`,{ref:o,width:i.w,height:i.h,style:{width:i.w*s,height:i.h*s,cursor:n?`crosshair`:`default`},tabIndex:n?0:-1,role:`grid`,"aria-label":`${t}. ${n?L(`화살표로 칸을 옮기고 Enter로 쏴요`,`Arrow keys to move, Enter to fire`):``}`,onKeyDown:n?e=>{let t={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];if(t){e.preventDefault();let n=d??44,r=Math.min(9,Math.max(0,Math.floor(n/10)+t[0])),i=Math.min(9,Math.max(0,n%10+t[1]));f(r*10+i)}else if(e.key===`Enter`||e.key===` `){if(e.preventDefault(),d===null)return f(44);g(d,!1)}}:void 0,onBlur:()=>f(null),onPointerDown:e=>h.current=e.pointerType!==`mouse`,onPointerMove:t=>{if(t.pointerType!==`mouse`||!n)return;let r=m(t);u(r!==null&&e.canShoot(r)?r:null)},onPointerLeave:()=>!h.current&&u(null),onClick:e=>g(m(e),h.current)},void 0,!1,{fileName:zo,lineNumber:188,columnNumber:9},this),(0,V.jsxDEV)(lo,{show:!!n&&c!==null&&h.current,text:L(`한 번 더 누르면 쏴요`,`Tap again to fire`)},void 0,!1,{fileName:zo,lineNumber:211,columnNumber:9},this)]},void 0,!0,{fileName:zo,lineNumber:187,columnNumber:7},this)]},void 0,!0,{fileName:zo,lineNumber:185,columnNumber:5},this)}function Go({game:e,playable:t,me:n,onMove:r}){let i=+(n===0),a=t&&e.turn===n&&e.result===null,[o,s]=(0,l.useState)(Uo),[c,u,d]=mo(),[f,p]=(0,l.useState)({game:e,ring:!1}),m=f.game===e?f.ring:e.moves.length===f.game.moves.length+1;f.game!==e&&p({game:e,ring:m});let h=(0,l.useRef)(e.moves.length);(0,l.useEffect)(()=>{let t=h.current;if(h.current=e.moves.length,e.moves.length!==t+1)return d();let n=e.moves.at(-1);if(n>=4096)return;let r=+(e.turn===0),i=+(r===0),a=Bt(e,i).find(t=>e.fleets[i][t].includes(n));a===void 0?zt(e,r,n)===`hit`&&u(L(`명중!`,`Hit!`)):u(L(`격침! (${Mt[a]})`,`Sunk! (${Vo[a]})`),!0)},[e,u,d]);let g=e.moves.at(-1),_=+(e.turn===0),v=(t,n)=>{let r=e.fleets[t]??[],o=new Set(Bt(e,t)),s=+(t===0),c=e.shots[s];return{ships:r.flatMap((e,t)=>n||o.has(t)?[{cells:e,sunk:o.has(t)}]:[]),hits:c.filter(t=>zt(e,s,t)===`hit`),misses:c.filter(t=>zt(e,s,t)===`miss`),fresh:m&&g!==void 0&&g<4096&&_===s?g:null,canShoot:e=>a&&t===i&&!c.includes(e)}},y=(0,l.useMemo)(()=>v(i,!1),[e,n,a,m]),b=(0,l.useMemo)(()=>v(n,!0),[e,n,m]),x=t=>jt.length-Bt(e,t).length,S=(0,l.useMemo)(()=>({ships:It(o).map(e=>({cells:e,sunk:!1})),hits:[],misses:[],fresh:null,canShoot:()=>!1}),[o]);return Rt(e)?a?(0,V.jsxDEV)(qo,{children:[(0,V.jsxDEV)(Wo,{state:S,label:L(`내 배 놓기`,`Place your ships`)},void 0,!1,{fileName:zo,lineNumber:312,columnNumber:9},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[(0,V.jsxDEV)(B,{onClick:()=>s(Uo()),children:L(`다시 섞기`,`Shuffle`)},void 0,!1,{fileName:zo,lineNumber:314,columnNumber:11},this),(0,V.jsxDEV)(B,{$tone:`ice`,onClick:()=>r(Nt+o),children:L(`이대로 확정`,`Confirm`)},void 0,!1,{fileName:zo,lineNumber:317,columnNumber:11},this)]},void 0,!0,{fileName:zo,lineNumber:313,columnNumber:9},this),(0,V.jsxDEV)(`p`,{className:`note`,children:L(`배 다섯 척 (5·4·3·3·2칸)은 서로 닿지 않게 놓여요`,`Five ships (5·4·3·3·2) are placed without touching`)},void 0,!1,{fileName:zo,lineNumber:321,columnNumber:9},this)]},void 0,!0,{fileName:zo,lineNumber:311,columnNumber:7},this):(0,V.jsxDEV)(qo,{children:(0,V.jsxDEV)(`p`,{className:`note`,children:L(`${Bo(e.turn)}이 배를 놓는 중…`,`${Bo(e.turn)} is placing ships…`)},void 0,!1,{fileName:zo,lineNumber:302,columnNumber:11},this)},void 0,!1,{fileName:zo,lineNumber:301,columnNumber:9},this):(0,V.jsxDEV)(qo,{children:[(0,V.jsxDEV)(`div`,{className:`seas`,children:[(0,V.jsxDEV)(Wo,{state:y,label:L(`상대 바다 · 남은 배 ${x(i)}척`,`Enemy sea · ${x(i)} ships left`),onShoot:a?e=>r(e):void 0},void 0,!1,{fileName:zo,lineNumber:333,columnNumber:9},this),(0,V.jsxDEV)(Wo,{state:b,label:L(`내 바다 · 남은 배 ${x(n)}척`,`My sea · ${x(n)} ships left`),small:!0},void 0,!1,{fileName:zo,lineNumber:341,columnNumber:9},this)]},void 0,!0,{fileName:zo,lineNumber:332,columnNumber:7},this),c]},void 0,!0,{fileName:zo,lineNumber:331,columnNumber:5},this)}var Ko=t.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2em;
  flex: 3 1 20rem;
  min-width: 0;
  > small {
    font-size: 0.8em;
    color: ${R.sub};
  }
  &[data-small='true'] {
    flex: 2 1 12rem;
    max-width: 22rem;
  }
`,qo=t.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.8em;
  width: min(100%, 60rem);
  padding-bottom: 0.6em;

  /* 배치 화면의 바다 하나: 세로 줄 안에서는 너비를 꽉 (휴대폰에서 잘리지 않게) */
  > ${Ko} {
    flex: none;
    width: 100%;
  }
  .seas {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-start;
    gap: 0.8em;
    width: 100%;
  }
  .row {
    display: flex;
    gap: 0.6em;
  }
  .note {
    margin: 0;
    font-size: 0.85em;
    color: ${R.sub};
  }
`,q=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/CardBoard.tsx`,Jo=e=>e===0?L(`선공`,`1st`):L(`후공`,`2nd`),Yo=e=>{let t=ut(e);return t===`흑백 조커`?L(t,`Black joker`):t===`컬러 조커`?L(t,`Color joker`):t},Xo=(e,t)=>(tt(e)?100+e:nt(e)*20+rt(e))-(tt(t)?100+t:nt(t)*20+rt(t)),Zo=new Map;function Qo(e=0){let t=Zo.get(e);if(t)return t;let n=document.createElement(`canvas`);n.width=10,n.height=14;let r=n.getContext(`2d`);r.fillStyle=e===0?`#9fd4f5`:`#f5b0b8`,r.fillRect(0,0,10,14),r.fillStyle=e===0?`#1b3a63`:`#6a1f2c`,r.fillRect(1,1,8,12),r.fillStyle=e===0?`#bfe8ff`:`#ffd6dc`;for(let[e,t]of[[4,3],[5,3],[3,6],[6,6],[4,9],[5,9],[4,6],[5,6]])r.fillRect(e,t,1,1);let i=n.toDataURL();return Zo.set(e,i),i}function $o({c:e,back:t=!1,small:n=!1}){return t||e===void 0?(0,V.jsxDEV)(is,{"data-back":!0,"data-small":n,"aria-label":L(`뒷면`,`Card back`),children:(0,V.jsxDEV)(`i`,{children:`❄`},void 0,!1,{fileName:q,lineNumber:99,columnNumber:9},this)},void 0,!1,{fileName:q,lineNumber:98,columnNumber:7},this):tt(e)?(0,V.jsxDEV)(is,{"data-joker":e===53?`color`:`black`,"data-small":n,children:[(0,V.jsxDEV)(`span`,{className:`corner`,children:`JK`},void 0,!1,{fileName:q,lineNumber:105,columnNumber:9},this),(0,V.jsxDEV)(`b`,{children:`❄`},void 0,!1,{fileName:q,lineNumber:106,columnNumber:9},this),(0,V.jsxDEV)(`span`,{className:`name`,children:e===53?`COLOR`:`JOKER`},void 0,!1,{fileName:q,lineNumber:107,columnNumber:9},this)]},void 0,!0,{fileName:q,lineNumber:104,columnNumber:7},this):(0,V.jsxDEV)(is,{"data-red":st(e),"data-small":n,children:[(0,V.jsxDEV)(`span`,{className:`corner`,children:[et[rt(e)-1],(0,V.jsxDEV)(`br`,{},void 0,!1,{fileName:q,lineNumber:114,columnNumber:9},this),$e[nt(e)]]},void 0,!0,{fileName:q,lineNumber:112,columnNumber:7},this),(0,V.jsxDEV)(`b`,{children:$e[nt(e)]},void 0,!1,{fileName:q,lineNumber:117,columnNumber:7},this),(0,V.jsxDEV)(`span`,{className:`corner end`,children:[et[rt(e)-1],(0,V.jsxDEV)(`br`,{},void 0,!1,{fileName:q,lineNumber:120,columnNumber:9},this),$e[nt(e)]]},void 0,!0,{fileName:q,lineNumber:118,columnNumber:7},this)]},void 0,!0,{fileName:q,lineNumber:111,columnNumber:5},this)}function es({game:e,playable:t,me:n,onMove:r}){let i=+(n===0),a=(0,l.useMemo)(()=>e.hands[n].slice().sort(Xo),[e,n]),o=t&&e.turn===n&&e.dealt&&e.result===null,[s,c]=(0,l.useState)(null),[u,d,f]=mo();(0,l.useEffect)(()=>{o||c(null)},[o]);let p=(0,l.useRef)(null);(0,l.useEffect)(()=>{!e.dealt&&t&&e.turn===n&&p.current!==e&&(p.current=e,r(Ze+Math.floor(Math.random()*Qe)))},[e,t,n,r]);let m=(0,l.useRef)(e.moves.length);(0,l.useEffect)(()=>{c(null);let t=m.current;if(m.current=e.moves.length,e.moves.length!==t+1)return f();let n=e.moves.at(-1);if(n===1e3||n>=2048)return;let r=it(n);ct(r)?d(L(`공격 +${e.attack}!`,`Attack +${e.attack}!`),e.attack>=5):rt(r)===7?d(L(`${$e[at(n)]}로 바꿈`,`Suit changed to ${$e[at(n)]}`)):lt(r)&&e.result===null&&d(L(`한 번 더!`,`One more!`))},[e,d,f]);let h=`${e.hands[0].length===1}${e.hands[1].length===1}`;(0,l.useEffect)(()=>{e.dealt&&e.result===null&&h.includes(`true`)&&d(L(`원카드!`,`One card!`),!0)},[h]);let g=t=>{if(o&&ht(e,t)){if(rt(t)===7)return c(t);r(t)}},_=e.dealt?mt(e):void 0,v=e.suit;return(0,V.jsxDEV)(os,{children:[(0,V.jsxDEV)(`div`,{className:`stage`,children:(0,V.jsxDEV)(`div`,{className:`felt`,children:[(0,V.jsxDEV)(`div`,{className:`opp`,"aria-label":L(`상대 패 ${e.hands[i].length}장`,`Opponent hand: ${e.hands[i].length} cards`),children:[(0,V.jsxDEV)(`div`,{className:`fan`,children:e.hands[i].slice(0,24).map((e,t)=>(0,V.jsxDEV)($o,{back:!0,small:!0},t,!1,{fileName:q,lineNumber:212,columnNumber:17},this))},void 0,!1,{fileName:q,lineNumber:210,columnNumber:13},this),(0,V.jsxDEV)(`small`,{children:[Jo(i),` ·`,` `,L(`${e.hands[i].length}장`,`${e.hands[i].length} cards`)]},void 0,!0,{fileName:q,lineNumber:215,columnNumber:13},this)]},void 0,!0,{fileName:q,lineNumber:203,columnNumber:11},this),(0,V.jsxDEV)(`div`,{className:`mid`,children:[(0,V.jsxDEV)(`div`,{className:`deck`,"aria-label":L(`더미 ${e.deck.length}장`,`Deck: ${e.deck.length} cards`),children:[e.deck.length?(0,V.jsxDEV)(`div`,{className:`stack`,style:{"--n":Math.min(8,Math.ceil(e.deck.length/6))},children:(0,V.jsxDEV)($o,{back:!0},void 0,!1,{fileName:q,lineNumber:242,columnNumber:19},this)},void 0,!1,{fileName:q,lineNumber:234,columnNumber:17},this):(0,V.jsxDEV)(`div`,{className:`empty`},void 0,!1,{fileName:q,lineNumber:245,columnNumber:17},this),(0,V.jsxDEV)(`small`,{children:L(`${e.deck.length}장`,`${e.deck.length} cards`)},void 0,!1,{fileName:q,lineNumber:247,columnNumber:15},this)]},void 0,!0,{fileName:q,lineNumber:225,columnNumber:13},this),(0,V.jsxDEV)(`div`,{className:`pile`,"aria-label":L(`바닥 카드`,`Discard pile`),children:[e.pile.slice(-3,-1).map((e,t)=>(0,V.jsxDEV)(`div`,{className:`under`,style:{transform:`rotate(${ts(e)}deg)`},children:(0,V.jsxDEV)($o,{c:e},void 0,!1,{fileName:q,lineNumber:259,columnNumber:19},this)},`${e}-${t}`,!1,{fileName:q,lineNumber:254,columnNumber:17},this)),_!==void 0&&(0,V.jsxDEV)(rs,{style:{"--r":`${ts(_)/3}deg`},children:(0,V.jsxDEV)($o,{c:_},void 0,!1,{fileName:q,lineNumber:267,columnNumber:19},this)},e.pile.length,!1,{fileName:q,lineNumber:263,columnNumber:17},this)]},void 0,!0,{fileName:q,lineNumber:251,columnNumber:13},this),(0,V.jsxDEV)(`div`,{className:`info`,children:[e.attack>0&&(0,V.jsxDEV)(as,{"data-tone":`red`,children:[L(`공격`,`Attack`),` +`,e.attack]},void 0,!0,{fileName:q,lineNumber:273,columnNumber:17},this),v!==null&&(0,V.jsxDEV)(as,{"data-red":v===1||v===2,children:L(`${$e[v]} 만`,`${$e[v]} only`)},void 0,!1,{fileName:q,lineNumber:278,columnNumber:17},this),e.free&&e.attack===0&&(0,V.jsxDEV)(as,{children:L(`아무 카드나`,`Any card`)},void 0,!1,{fileName:q,lineNumber:283,columnNumber:17},this)]},void 0,!0,{fileName:q,lineNumber:271,columnNumber:13},this)]},void 0,!0,{fileName:q,lineNumber:224,columnNumber:11},this)]},void 0,!0,{fileName:q,lineNumber:202,columnNumber:9},this)},void 0,!1,{fileName:q,lineNumber:201,columnNumber:7},this),(0,V.jsxDEV)(`div`,{className:`mine`,children:[(0,V.jsxDEV)(`div`,{className:`hand`,"aria-label":L(`내 패`,`My hand`),children:a.map((t,n)=>{let r=o&&ht(e,t),i=n-(a.length-1)/2,s=Math.min(4,40/Math.max(1,a.length));return(0,V.jsxDEV)(`button`,{className:`cardBtn`,style:{"--r":`${i*s}deg`,"--y":`${i*i*s/40}em`},"data-ok":r,disabled:!r,onClick:()=>g(t),"aria-label":Yo(t),children:(0,V.jsxDEV)($o,{c:t},void 0,!1,{fileName:q,lineNumber:312,columnNumber:17},this)},`${t}-${n}`,!1,{fileName:q,lineNumber:298,columnNumber:15},this)})},void 0,!1,{fileName:q,lineNumber:291,columnNumber:9},this),(0,V.jsxDEV)(`div`,{className:`act`,children:[(0,V.jsxDEV)(B,{$tone:e.attack>0?`red`:void 0,disabled:!o,onClick:()=>r(Xe),children:e.attack>0?L(`공격 받기 +${e.attack}`,`Take attack +${e.attack}`):L(`카드 받기`,`Draw card`)},void 0,!1,{fileName:q,lineNumber:318,columnNumber:11},this),(0,V.jsxDEV)(`small`,{children:L(`내 패 ${a.length}장`,`My hand: ${a.length} cards`)},void 0,!1,{fileName:q,lineNumber:327,columnNumber:11},this)]},void 0,!0,{fileName:q,lineNumber:317,columnNumber:9},this)]},void 0,!0,{fileName:q,lineNumber:290,columnNumber:7},this),s!==null&&(0,V.jsxDEV)(ss,{role:`dialog`,"aria-label":L(`바꿀 무늬`,`Choose suit`),children:[(0,V.jsxDEV)(`span`,{children:L(`바꿀 무늬`,`Choose suit`)},void 0,!1,{fileName:q,lineNumber:335,columnNumber:11},this),$e.map((e,t)=>(0,V.jsxDEV)(B,{"data-red":t===1||t===2,onClick:()=>{c(null),r(s|t+1<<6)},children:e},e,!1,{fileName:q,lineNumber:337,columnNumber:13},this)),(0,V.jsxDEV)(B,{onClick:()=>c(null),children:L(`취소`,`Cancel`)},void 0,!1,{fileName:q,lineNumber:348,columnNumber:11},this)]},void 0,!0,{fileName:q,lineNumber:334,columnNumber:9},this),u]},void 0,!0,{fileName:q,lineNumber:199,columnNumber:5},this)}var ts=e=>e*37%17-8,ns=r`
  0% { transform: translateY(-60%) scale(1.3) rotate(-14deg); opacity: 0.2; }
  60% { transform: translateY(4%) scale(0.96) rotate(var(--r, 0deg)); opacity: 1; }
  100% { transform: rotate(var(--r, 0deg)); }
`,rs=t.div`
  position: relative;
  animation: ${ns} 0.28s steps(6) both;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`,is=t.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3.6em;
  height: 5.1em;
  flex: none;
  color: #1b3557;
  background: linear-gradient(160deg, #ffffff 0%, #e6f4fd 55%, #c9e5f7 100%);
  /* 도트 테두리 + 아래로 카드 두께 (얼음 옆면) + 바닥 그림자 */
  box-shadow:
    0 -2px 0 0 #6f9cc0,
    -2px 0 0 0 #6f9cc0,
    2px 0 0 0 #6f9cc0,
    0 2px 0 0 #6f9cc0,
    0 4px 0 0 #a9c8e0,
    -2px 4px 0 0 #6f9cc0,
    2px 4px 0 0 #6f9cc0,
    0 6px 0 0 #0a1c33,
    4px 10px 0 0 rgba(2, 8, 20, 0.35);
  &[data-red='true'] {
    color: #cf2f45;
  }
  b {
    font-size: 1.7em;
    font-weight: normal;
  }
  .corner {
    position: absolute;
    left: 0.3em;
    top: 0.25em;
    font-size: 0.72em;
    line-height: 1.05;
    text-align: center;
  }
  .corner.end {
    left: auto;
    top: auto;
    right: 0.3em;
    bottom: 0.25em;
    transform: rotate(180deg);
  }
  .name {
    position: absolute;
    bottom: 0.35em;
    font-size: 0.55em;
    letter-spacing: 0.05em;
  }
  &[data-joker] b {
    font-size: 2em;
  }
  &[data-joker='black'] {
    color: #1b3557;
  }
  &[data-joker='color'] {
    color: #cf2f45;
    background: linear-gradient(
      160deg,
      #ffffff 0%,
      #ffe3ea 35%,
      #e2f4ff 65%,
      #d8ffe9 100%
    );
  }
  &[data-back] {
    color: #bfe8ff;
    background:
      repeating-linear-gradient(
        45deg,
        rgba(191, 232, 255, 0.14) 0 3px,
        transparent 3px 9px
      ),
      repeating-linear-gradient(
        -45deg,
        rgba(191, 232, 255, 0.14) 0 3px,
        transparent 3px 9px
      ),
      #1b3a63;
    i {
      font-style: normal;
      font-size: 1.4em;
    }
  }
  &[data-small='true'] {
    width: 2.1em;
    height: 3em;
    font-size: 0.8em;
  }
`,as=t.span`
  padding: 0.2em 0.55em;
  font-size: 0.85em;
  color: ${R.text};
  background: ${R.panel};
  ${z(R.line)}
  &[data-tone='red'] {
    color: #ffd6dc;
    background: #5a1a2a;
  }
  &[data-red='true'] {
    color: #ff8a9a;
  }
`,os=t.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.1em;
  width: min(100%, 44rem);
  padding: 0.6em 0 0.2em;

  /* 큰 글은 상대 패 쪽 (가운데 더미·바닥을 가리지 않게) */
  > [role='status'] {
    top: 6%;
  }
  small {
    font-size: 0.8em;
    color: ${R.sub};
  }
  .stage {
    width: 100%;
    perspective: 900px;
    perspective-origin: 50% 0%;
  }
  /* 얼음 탁자: 서리 무늬 + 눕힌 원근 + 앞면 두께 */
  .felt {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1em;
    padding: 1.1em 1em 1.4em;
    transform: rotateX(28deg);
    transform-origin: 50% 100%;
    background:
      radial-gradient(
          circle at 20% 30%,
          rgba(255, 255, 255, 0.5) 0 1px,
          transparent 2px
        )
        0 0 / 23px 19px,
      radial-gradient(
          circle at 70% 60%,
          rgba(120, 170, 210, 0.35) 0 1px,
          transparent 2px
        )
        0 0 / 31px 27px,
      linear-gradient(180deg, #d3ecfa 0%, #bddff3 100%);
    box-shadow:
      0 -2px 0 0 #ffffff,
      -2px 0 0 0 #ffffff,
      2px 0 0 0 #a6d0ea,
      0 8px 0 0 #82b5d8,
      0 14px 0 0 #5585b0,
      0 18px 0 0 #43709a,
      0 30px 24px rgba(2, 8, 20, 0.6);
    small {
      color: #2f5f8a;
    }
  }
  .stack {
    /* 더미 두께: 아래로 겹겹이 */
    filter: drop-shadow(0 calc(var(--n) * 1px) 0 #9cc3df)
      drop-shadow(0 calc(var(--n) * 1px) 0 #0a1c33);
  }
  .pile {
    position: relative;
    display: grid;
    > * {
      grid-area: 1 / 1;
    }
    .under {
      opacity: 0.9;
    }
  }
  .opp {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35em;
  }
  .fan {
    display: flex;
    min-height: 2.5em;
    > * + * {
      margin-left: -1.15em;
    }
  }
  .mid {
    display: flex;
    align-items: center;
    gap: 1.4em;
  }
  .deck {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.3em;
  }
  .empty {
    width: 3.6em;
    height: 5.1em;
    border: 2px dashed ${R.line};
  }
  .pile > div > div {
    font-size: 1.25em;
  }
  .info {
    display: flex;
    flex-direction: column;
    gap: 0.4em;
    min-width: 6em;
  }
  .mine {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.7em;
    width: 100%;
  }
  .hand {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.35em 0;
    padding-top: 0.6em;
    > * + * {
      margin-left: -0.9em;
    }
  }
  .cardBtn {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    cursor: default;
    transform-origin: 50% 120%;
    transform: translateY(var(--y, 0)) rotate(var(--r, 0deg));
    transition: transform 0.08s steps(2);
    &[data-ok='true'] {
      cursor: pointer;
      transform: translateY(calc(var(--y, 0em) - 0.55em)) rotate(var(--r, 0deg));
      filter: drop-shadow(0 0 3px #9fe0ff);
    }
    &[data-ok='true']:hover,
    &[data-ok='true']:focus-visible {
      transform: translateY(calc(var(--y, 0em) - 1em)) rotate(var(--r, 0deg))
        scale(1.06);
      outline: none;
      z-index: 2;
    }
    &:disabled {
      opacity: 1;
    }
    &[data-ok='false'] > div {
      filter: saturate(0.6) brightness(0.86);
    }
  }
  .act {
    display: flex;
    align-items: center;
    gap: 0.8em;
  }
`,ss=t.div`
  position: absolute;
  left: 50%;
  top: 45%;
  transform: translate(-50%, -50%);
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  background: ${R.panel};
  ${z(R.accent,`#040a16`)}
  span {
    margin-right: 4px;
    color: ${R.ice};
  }
  button {
    padding: 0 0.6em;
    font-size: 1.2em;
  }
  button[data-red='true'] {
    color: #ff8a9a;
  }
`;function cs(e){return t=>{if(t<e[0][0]||t>e[e.length-1][0])return-1;for(let n=1;n<e.length;n++){let[r,i]=e[n];if(t<=r){let[a,o]=e[n-1];return o+(i-o)*(t-a)/Math.max(1e-6,r-a)}}return-1}}function ls(e,t,n,r){let i=Math.hypot(e[0],e[2])-t(Math.min(r,Math.max(n,e[1]))),a=Math.max(n-e[1],e[1]-r);return a>0?Math.hypot(Math.max(i,0),a):i}var us=(e,t,n)=>Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2])-n;function ds(e,t,n){let r=[Math.abs(e[0]-t[0])-n[0],Math.abs(e[1]-t[1])-n[1],Math.abs(e[2]-t[2])-n[2]];return Math.hypot(Math.max(r[0],0),Math.max(r[1],0),Math.max(r[2],0))+Math.min(Math.max(r[0],r[1],r[2]),0)}function fs(e,t,n){let r=1/0,i=!1;for(let a=0,o=n.length-1;a<n.length;o=a++){let[s,c]=n[a],[l,u]=n[o],d=s-l,f=c-u,p=Math.min(1,Math.max(0,((e-l)*d+(t-u)*f)/(d*d+f*f)));r=Math.min(r,Math.hypot(e-l-d*p,t-u-f*p)),c>t!=u>t&&e<(l-s)*(t-c)/(u-c)+s&&(i=!i)}return i?-r:r}var ps=[[0,.44],[.07,.44],[.09,.39],[.12,.36],[.15,.38],[.19,.31]],ms=cs([[0,.37],[.06,.37],[.08,.32],[.11,.3],[.14,.32],[.18,.25],[.5,.12],[.53,.21],[.58,.21],[.61,.1],[.66,.1]]),hs=cs([...ps,[.24,.28],[.82,.24],[.86,.32],[1.12,.32]]),gs=cs([...ps,[.26,.28],[.3,.27]]),_s=cs([...ps,[.24,.26],[.74,.14],[.79,.23],[.83,.23],[.87,.13],[.9,.13]]),vs=cs([...ps,[.24,.27],[.9,.15],[.94,.25],[.98,.25],[1.02,.16],[1.1,.19],[1.32,.31]]),ys=cs([...ps,[.24,.27],[.92,.15],[.96,.26],[1,.26],[1.04,.17],[1.14,.21],[1.34,.28],[1.4,.27],[1.43,.17]]),bs=[[.28,.3],[.31,.55],[.31,.8],[.25,.98],[.16,1.12],[.15,1.35],[.05,1.22],[-.02,1.2],[-.14,1.14],[-.3,1],[-.42,.88],[-.47,.8],[-.45,.74],[-.36,.73],[-.41,.68],[-.32,.63],[-.16,.67],[-.06,.6],[-.12,.5],[-.25,.3]],xs={p:{h:.98,sdf:e=>Math.min(ls(e,ms,0,.66),us(e,[0,.8,0],.17))},r:{h:1.12,sdf(e){let t=ls(e,hs,0,1.12);return t=Math.max(t,-ls(e,()=>.22,1.04,1.3)),e[1]>.98&&(t=Math.max(t,-Math.min(ds(e,[0,1.15,0],[.07,.17,.5]),ds(e,[0,1.15,0],[.5,.17,.07])))),t}},n:{h:1.36,sdf(e){let t=Math.min(1,Math.max(0,(e[0]+.45)/.7)),n=.035*Math.exp(-((e[0]+.1)**2+(e[1]-.86)**2)/.012),r=.075+.07*t+n;e[1]>1.2&&(r*=.55);let i=Math.max(fs(e[0],e[1],bs),Math.abs(e[2])-r)-.03;return Math.min(ls(e,gs,0,.3),i)},mark(e){if(Math.abs(e[2])>.04&&Math.hypot(e[0]+.42,e[1]-.83)<.026)return!0;if(e[0]>.12&&e[1]>.5&&e[1]<1.1&&fs(e[0],e[1],bs)>-.06){let t=(e[1]-e[0]*.5)*8;return t-Math.floor(t)<.22}return!1}},b:{h:1.4,sdf(e){let t=ls(e,e=>.19*Math.max(0,Math.sin(Math.PI*(e-.88)/.46))**.75,.88,1.32);return Math.min(ls(e,_s,0,.9),t,us(e,[0,1.36,0],.07))},mark:e=>e[2]>.04&&e[1]>.98&&e[1]<1.22&&Math.abs(e[0]*.9+(e[1]-1.1))<.05},q:{h:1.52,sdf(e){let t=ls(e,vs,0,1.32);if(e[1]>1.18){let n=Math.atan2(e[2],e[0])+Math.PI/6;Math.abs((n/(Math.PI/3)%1+1)%1-.5)*2>1-(e[1]-1.18)/.15&&(t=Math.max(t,.02))}for(let n=0;n<6;n++){let r=n*Math.PI/3-Math.PI/6;t=Math.min(t,us(e,[Math.cos(r)*.28,1.36,Math.sin(r)*.28],.065))}return Math.min(t,us(e,[0,1.28,0],.17),us(e,[0,1.47,0],.07))}},k:{h:1.72,sdf(e){let t=Math.min(ls(e,ys,0,1.43),us(e,[0,1.42,0],.13)),n=Math.min(ds(e,[0,1.6,0],[.07,.13,.06]),ds(e,[0,1.63,0],[.16,.055,.06]));return Math.min(t,n)}}},Ss=28*Math.PI/180,Cs=Math.sin(Ss),ws=Math.cos(Ss),Ts=[0,-Cs,-ws],Es=(()=>{let e=[-.55,.75,.45],t=Math.hypot(...e);return e.map(e=>e/t)})(),Ds=(()=>{let e=[Es[0]-Ts[0],Es[1]-Ts[1],Es[2]-Ts[2]],t=Math.hypot(...e);return e.map(e=>e/t)})(),Os=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(e=>(e+.5)/16),ks={w:[`#2b4e6c`,`#4f7898`,`#7499b8`,`#9cbdd6`,`#c4dcee`,`#e6f2fb`,`#ffffff`,`#ffffff`],b:[`#02050b`,`#060e1b`,`#0c1a2f`,`#142946`,`#1d3b63`,`#2a5585`,`#3d77b3`,`#9fe6ff`]};function As(e,t,n,r){let i=[t,n*ws+2*Cs,-n*Cs+2*ws],a=0;for(let t=0;t<90;t++){let t=[i[0]+Ts[0]*a,i[1]+Ts[1]*a,i[2]+Ts[2]*a];if(t[1]<-.02||a>4+r)return null;let n=e(t);if(n<.0015)return t;a+=Math.max(n*.8,.003)}return null}function js(e,t){let n=.004,r=[e([t[0]+n,t[1],t[2]])-e([t[0]-n,t[1],t[2]]),e([t[0],t[1]+n,t[2]])-e([t[0],t[1]-n,t[2]]),e([t[0],t[1],t[2]+n])-e([t[0],t[1],t[2]-n])],i=Math.hypot(...r)||1;return[r[0]/i,r[1]/i,r[2]/i]}var Ms=new Map;function Ns(e,t,n){let r=`${e}${t}${n}`,i=Ms.get(r);if(i)return i;let a=xs[t],o=(n-2)/.92,s=Math.ceil((a.h*ws+.9*Cs)*o)+3,c=document.createElement(`canvas`);c.width=n,c.height=s;let l=c.getContext(`2d`),u=l.createImageData(n,s),d=ks[e].map(e=>[1,3,5].map(t=>parseInt(e.slice(t,t+2),16))),f=new Int8Array(n*s),p=new Float32Array(n*s).fill(1/0);for(let t=0;t<s;t++)for(let r=0;r<n;r++){let i=(r+.5-n/2)/o,c=(s-1.5-t)/o-.44*Cs,l=As(a.sdf,i,c,a.h);if(!l)continue;let u=t*n+r;if(p[u]=l[0]*Ts[0]+l[1]*Ts[1]+l[2]*Ts[2],a.mark?.(l)){f[u]=-1;continue}let d=js(a.sdf,l),m=Math.max(0,d[0]*Es[0]+d[1]*Es[1]+d[2]*Es[2]),h=Math.max(0,d[0]*Ds[0]+d[1]*Ds[1]+d[2]*Ds[2])**28,g=(1-Math.abs(d[0]*Ts[0]+d[1]*Ts[1]+d[2]*Ts[2]))**3,_=.75+.25*Math.min(1,l[1]/.18),v=(.1+.9*m)*_+(e===`b`?g*.35:g*.08),y=Math.min(5.999,Math.max(0,v*5.6)),b=1+Math.floor(y),x=y-Math.floor(y);(Math.abs(x-.5)<.22&&x>Os[t%4*4+r%4]&&b<6||x>=.72&&b<6)&&b++,h>.55&&(b=7),f[u]=b}let m=(e,t)=>e<0||t<0||e>=n||t>=s?0:f[t*n+e];for(let e=0;e<s;e++)for(let t=0;t<n;t++){let r=e*n+t,i=f[r];if(i===0)continue;let a=!m(t-1,e)||!m(t+1,e)||!m(t,e-1)||!m(t,e+1),o=!1;for(let[i,a]of[[1,0],[0,1]]){let c=(e+a)*n+t+i;t+i<n&&e+a<s&&f[c]!==0&&Math.abs(p[c]-p[r])>.09&&p[c]<p[r]&&(o=!0)}i===-1||a?i=0:o&&(i=Math.max(1,i-3));let c=r*4,l=d[i];u.data[c]=l[0],u.data[c+1]=l[1],u.data[c+2]=l[2],u.data[c+3]=255}return l.putImageData(u,0,0),Ms.set(r,c),c}var Ps=8;function Fs(e){let t=e?20:15,n=e?4:12,r={x:4,y:10,w:176,h:t*8+16};return{cw:20,ch:t,x0:r.x+Ps,y0:r.y+Ps,top:r,depth:n,w:r.w+8,h:10+r.h+n+14}}var Is=(e,t,n)=>n?(7-e)*8+(7-t):e*8+t,Ls=(e,t)=>{let n=e>>3,r=e&7;return t?{row:7-n,col:7-r}:{row:n,col:r}};function Rs(e,t,n,r){let i=Math.floor((t-e.x0)/e.cw),a=Math.floor((n-e.y0)/e.ch);return i<0||a<0||i>7||a>7?null:Is(a,i,r)}var J=(e,t,n,r,i=1,a=1)=>{e.fillStyle=r,e.fillRect(Math.round(t),Math.round(n),i,a)},zs={a:[`.#.`,`#.#`,`###`,`#.#`,`#.#`],b:[`##.`,`#.#`,`##.`,`#.#`,`##.`],c:[`.##`,`#..`,`#..`,`#..`,`.##`],d:[`##.`,`#.#`,`#.#`,`#.#`,`##.`],e:[`###`,`#..`,`##.`,`#..`,`###`],f:[`###`,`#..`,`##.`,`#..`,`#..`],g:[`.##`,`#..`,`#.#`,`#.#`,`.##`],h:[`#.#`,`#.#`,`###`,`#.#`,`#.#`],1:[`.#.`,`##.`,`.#.`,`.#.`,`###`],2:[`##.`,`..#`,`.#.`,`#..`,`###`],3:[`##.`,`..#`,`.#.`,`..#`,`##.`],4:[`#.#`,`#.#`,`###`,`..#`,`..#`],5:[`###`,`#..`,`##.`,`..#`,`##.`],6:[`.##`,`#..`,`###`,`#.#`,`###`],7:[`###`,`..#`,`.#.`,`.#.`,`.#.`],8:[`###`,`#.#`,`###`,`#.#`,`###`]};function Bs(e,t,n,r,i){zs[t]?.forEach((t,a)=>[...t].forEach((t,o)=>t===`#`&&J(e,n+o,r+a,i)))}var Vs=`#e2f3fc`,Hs=`#9ccbe7`;function Us(e,t,n=!0){let r=document.createElement(`canvas`);r.width=e.w,r.height=e.h;let i=r.getContext(`2d`),a=ya(64),{x:o,y:s,w:c,h:l}=e.top;for(let t=0;t<4;t++)i.globalAlpha=.18+t*.08,J(i,o+4+t*2,s+l+e.depth+3+t,`#020810`,c-8-t*4,4-t);i.globalAlpha=1;for(let t=0;t<e.depth;t++)J(i,o,s+l+t,G.face[Math.min(G.face.length-1,Math.floor(t/e.depth*G.face.length))],c,1);for(let t=0;t<c;t+=3+Math.floor(a()*5))J(i,o+t,s+l+1+Math.floor(a()*3),`rgba(255,255,255,0.18)`,1,2+Math.floor(a()*Math.max(1,e.depth-3)));J(i,o,s+l,`#c4e4f6`,c,1);for(let t=3;t<c-3;t+=4+Math.floor(a()*7)){let n=2+Math.floor(a()*6);for(let r=0;r<n;r++)J(i,o+t,s+l+e.depth+r,r<n-1?G.icicleDark:G.icicle,r<n-2?2:1,1)}J(i,o,s,G.ice2,c,l);for(let e=0;e<c*l/10;e++){let e=a();J(i,o+Math.floor(a()*c),s+Math.floor(a()*l),e<.5?G.ice0:G.ice3)}J(i,o,s,`#ffffff`,c,1),J(i,o,s,`#ffffff`,1,l),J(i,o+c-1,s,G.ice3,1,l);for(let t=0;t<8;t++)for(let n=0;n<8;n++){let r=(t+n)%2==0,o=e.x0+n*e.cw,s=e.y0+t*e.ch;J(i,o,s,r?Vs:Hs,e.cw,e.ch);for(let t=0;t<6;t++)J(i,o+Math.floor(a()*e.cw),s+Math.floor(a()*e.ch),r?`#f4fbff`:`#b4d9ef`);J(i,o,s+e.ch-1,r?`#cbe5f4`:`#89bcdb`,e.cw,1)}J(i,e.x0-1,e.y0-1,G.groove,e.cw*8+2,1),J(i,e.x0-1,e.y0+e.ch*8,G.grooveLight,e.cw*8+2,1),J(i,e.x0-1,e.y0-1,G.groove,1,e.ch*8+2),J(i,e.x0+e.cw*8,e.y0-1,G.grooveLight,1,e.ch*8+2);for(let r=0;r<8&&n;r++){let n=`abcdefgh`[t?7-r:r],a=String(t?r+1:8-r);Bs(i,n,e.x0+r*e.cw+e.cw/2-1,e.y0+e.ch*8+2,G.groove),Bs(i,a,o+2,e.y0+r*e.ch+Math.floor(e.ch/2)-2,G.groove)}let u=(e,t,n)=>{J(i,e,t,G.snow,n,2),J(i,e+1,t-1,G.snow,n-2,1),J(i,e,t+2,G.snowShade,n,1)};return u(o-1,s-1,9),u(o+c-8,s-1,9),r}function Ws(e,t,n,r,i,a,o=0,s=`all`,c=!0,l=.45){let u=Ns(t,n,Math.max(8,Math.round(19*a))),d=u.width,f=u.height,p=Math.round(r-d/2),m=Math.round(i),h=m-f+1-Math.round(o);if(s!==`piece`){c&&(e.save(),e.globalAlpha=.11*Math.max(.3,1-o/(14*a)),e.translate(p,m+1+Math.round(o*.6)),e.scale(1,-.45),e.drawImage(u,0,-f),e.restore());let t=Math.max(.55,1-o/(26*a)),n=d*.44*t,i=Math.max(1,n*l);Na(e,r+d*.08,m-i*.15,n,i,Math.max(.12,.32-o/(28*a)))}return s!==`under`&&e.drawImage(u,p,h),{left:p,top:h,w:d,h:f,sprite:u}}var Gs=new Map,Ks=(e,t)=>{let n=e+t,r=Gs.get(n);return r||Gs.set(n,r=Ns(e,t,18).toDataURL()),r},qs=e=>Ks(e,`k`),Js=(e,t)=>Ks(e,t),Ys=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/ChessBoard.tsx`,Xs=30,Zs=220;function Qs(e,t){let n=Fs(!0),r=Us(n,t,e),{x:i,y:a,w:o,h:s}=n.top,c=(e,t)=>({u0:(n.x0+t*n.cw-i)/o,v0:(n.y0+e*n.ch-a)/s,u1:(n.x0+(t+1)*n.cw-i)/o,v1:(n.y0+(e+1)*n.ch-a)/s});if(e)return{w:n.w,h:n.h,image:r,at:(e,t)=>({x:i+e*o,y:a+t*s,k:.9,q:.45}),box:c,square:(e,r)=>Rs(n,e,r,t),reflect:!1,clip:()=>{}};let l=La(o,s,Math.round(o*1.36),14,26),u=za(l,r,n.top,[G.groove],G.face,[G.icicle,G.icicleDark],e=>{let n=c(0,0),r=c(7,7);Ba(e,l,n.u0,n.v0,r.u1,n.v0,G.groove),Ba(e,l,n.u0,r.v1,r.u1,r.v1,G.grooveLight),Ba(e,l,n.u0,n.v0,n.u0,r.v1,G.groove),Ba(e,l,r.u1,n.v0,r.u1,r.v1,G.groove);for(let n=0;n<8;n++){let r=c(7,n),i=l.project((r.u0+r.u1)/2,r.v1+3/s);Bs(e,`abcdefgh`[t?7-n:n],Math.round(i.x)-1,Math.round(i.y),G.groove);let a=c(n,0),u=l.project(a.u0-4.5/o,(a.v0+a.v1)/2);Bs(e,String(t?n+1:8-n),Math.round(u.x)-2,Math.round(u.y)-2,G.groove)}});return{w:l.w,h:l.h,image:u,at:(e,t)=>({...l.project(e,t),k:l.scaleAt(e,t)*.9,q:l.squashAt(e,t)}),box:c,square(e,r){let c=l.unproject(e,r);return c?Rs(n,i+c.u*o,a+c.v*s,t):null},reflect:!0,clip:no(l)}}function $s(e,t,n,r){let i=t.at(n.u0,n.v0),a=t.at(n.u1,n.v0),o=t.at(n.u0,n.v1),s=t.at(n.u1,n.v1),c=Math.round(i.y),l=Math.round(o.y);e.fillStyle=r;for(let t=c;t<l;t++){let n=(t+.5-i.y)/Math.max(1,o.y-i.y),r=Math.round(i.x+(o.x-i.x)*n),c=Math.round(a.x+(s.x-a.x)*n);e.fillRect(r,t,c-r,1)}}function ec({game:e,playable:t,me:n,onMove:r,flat:i=!1,flip:a=!1}){let o=(0,l.useMemo)(()=>Qs(i,a),[i,a]),s=(0,l.useRef)([]),c=(0,l.useRef)(null),u=(0,l.useRef)(null),p=to(o.w,o.h,c),[_,v]=(0,l.useState)(null),[b,x]=(0,l.useState)(null),[S,C]=(0,l.useState)(null),[w,T]=(0,l.useState)(null),E=(0,l.useMemo)(()=>e.result?[]:P(e),[e]),D=(0,l.useMemo)(()=>_===null?[]:E.filter(e=>m(e)===_),[E,_]),O=(0,l.useRef)({game:e,sel:_,targets:D,cursor:b,hover:S,flip:a,slideAt:0,clearFx:!1,events:[]});O.current={...O.current,game:e,sel:_,targets:D,cursor:b,hover:S,flip:a};let[k,ee,j]=mo(),M=(0,l.useRef)({b:e.b,n:e.moves.length}),te=(0,l.useRef)(!1);(0,l.useLayoutEffect)(()=>{v(null),T(null);let t=M.current;if(M.current={b:e.b,n:e.moves.length},e.moves.length!==t.n+1){te.current=!1,O.current.events=[],O.current.clearFx=!0,j();return}O.current.slideAt=te.current?0:performance.now(),te.current=!1;let n=e.turn===`w`?`b`:`w`;for(let r=0;r<64;r++){let i=t.b[r];i&&d(i)!==n&&e.b[r]!==i&&O.current.events.push({t:`capture`,sq:r,piece:i})}let r=e.b.indexOf(e.turn===`w`?`K`:`k`);e.reason===`체크메이트`?(O.current.events.push({t:`mate`,sq:r}),ee(L(`체크메이트!`,`Checkmate!`),!0)):!e.result&&A(e)&&(O.current.events.push({t:`check`,sq:r}),ee(L(`체크!`,`Check!`)))},[e,ee,j]),(0,l.useEffect)(()=>{t||(v(null),T(null))},[t]),(0,l.useEffect)(()=>{let e=u.current;if(!e)return;let t=e.getContext(`2d`);t.imageSmoothingEnabled=!1;let n=matchMedia(`(prefers-reduced-motion: reduce)`).matches,r=0,i=0,a=e=>{let{row:t,col:n}=Ls(e,O.current.flip);return o.box(t,n)},c=e=>{let t=a(e);return{u:(t.u0+t.u1)/2,v:t.v0+(t.v1-t.v0)*.62}},l=(e,n)=>$s(t,o,a(e),n),p=[],g=e=>{if(r=requestAnimationFrame(g),e-i<1e3/Xs)return;i=e;let{game:u,sel:_,targets:v,cursor:y,hover:b,slideAt:x}=O.current,S=e/1e3;t.clearRect(0,0,o.w,o.h),t.drawImage(o.image,0,0);let C=u.moves.at(-1);if(C!==void 0&&(l(m(C),`rgba(255, 226, 122, 0.28)`),l(h(C),`rgba(255, 226, 122, 0.4)`)),_!==null&&l(_,`rgba(110, 210, 255, 0.45)`),!u.result&&A(u)){let e=u.b.indexOf(u.turn===`w`?`K`:`k`);e>=0&&l(e,`rgba(255, 90, 110, ${.35+.15*Math.sin(S*6)})`)}let w=ae.current;b!==null&&b!==_&&!w&&l(b,`rgba(255, 255, 255, 0.18)`),w?.over!=null&&v.some(e=>h(e)===w.over)&&l(w.over,`rgba(255, 226, 122, 0.6)`);let T=new Set;for(let e of v){let n=h(e);if(T.has(n))continue;T.add(n);let r=a(n),i=!!u.b[n]||f(u.b[m(e)])===`p`&&(n&7)!=(m(e)&7),s=`rgba(20, 70, 120, 0.6)`;if(i){let e=(r.u1-r.u0)*.2,n=(r.v1-r.v0)*.2;for(let[i,a]of[[r.u0,r.v0],[r.u1-e,r.v0],[r.u0,r.v1-n],[r.u1-e,r.v1-n]])$s(t,o,{u0:i,v0:a,u1:i+e,v1:a+n},s)}else{let e=(r.u0+r.u1)/2,n=(r.v0+r.v1)/2,i=(r.u1-r.u0)*.12,a=(r.v1-r.v0)*.12;$s(t,o,{u0:e-i,v0:n-a,u1:e+i,v1:n+a},s)}}if(y!==null){let e=a(y),n=[o.at(e.u0,e.v0),o.at(e.u1,e.v0),o.at(e.u1,e.v1),o.at(e.u0,e.v1)];t.fillStyle=`#ffe27a`;for(let e=0;e<4;e++){let r=n[e],i=n[(e+1)%4],a=Math.ceil(Math.max(Math.abs(i.x-r.x),Math.abs(i.y-r.y)));for(let e=0;e<=a;e++)t.fillRect(Math.round(r.x+(i.x-r.x)*e/a),Math.round(r.y+(i.y-r.y)*e/a),1,1)}}let E=e-x,D=C!==void 0&&E<Zs&&!n?C:null,k=[];for(let e=0;e<8;e++)for(let t=0;t<8;t++){let n=Is(e,t,O.current.flip),r=u.b[n];if(!r||w?.sq===n)continue;let{u:i,v:a}=c(n),s=0;if(D!==null&&n===h(D)){let e=E/Zs,t=c(m(D));i=t.u+(i-t.u)*e,a=t.v+(a-t.v)*e,s=Math.sin(e*Math.PI)*6}else n===_&&(s=2.5+Math.sin(S*7));let l=o.at(i,a);k.push({sq:n,x:l.x,y:l.y,k:l.k,q:l.q,lift:s*l.k,piece:r})}k.sort((e,t)=>e.y-t.y),t.save(),o.clip(t);for(let e of k)Ws(t,d(e.piece),f(e.piece),e.x,e.y,e.k,e.lift,`under`,o.reflect,e.q);t.restore();let ee=[];for(let e of k){let n=Ws(t,d(e.piece),f(e.piece),e.x,e.y,e.k,e.lift,`piece`);ee.push({sq:e.sq,left:n.left,top:n.top,w:n.w,h:n.h,sprite:n.sprite})}s.current=ee;let j=w&&u.b[w.sq];w&&j&&Ws(t,d(j),f(j),w.fx,w.fy,ie(w.sq),0,`piece`);for(let r of O.current.events.splice(0)){if(n)continue;let i=c(r.sq),s=o.at(i.u,i.v),l=a(r.sq),u=Math.abs(o.at(l.u1,i.v).x-o.at(l.u0,i.v).x),m=r.piece?Ws(t,d(r.piece),f(r.piece),-999,-999,s.k,0,`piece`).sprite:void 0;p.push(...io(r.t,e,s,u,o,m))}if(u.reason===`체크메이트`){let e=u.b.indexOf(u.turn===`w`?`K`:`k`),n=ee.find(t=>t.sq===e);n&&t.drawImage(Ka(n.sprite),n.left,n.top)}O.current.clearFx&&(O.current.clearFx=!1,p=[]),p=$a(t,p,e)};return r=requestAnimationFrame(g),()=>cancelAnimationFrame(r)},[o]);let N=i=>{if(i===null||!t)return v(null);let a=e.b[i];if(_!==null){let e=D.filter(e=>h(e)===i);if(e.length>1||e.length===1&&g(e[0]))return T({from:_,to:i});if(e.length===1)return v(null),r(e[0])}a&&d(a)===n&&e.turn===n&&E.some(e=>m(e)===i)?v(i===_?null:i):v(null)},ne=(e,t)=>se(ro(s.current,e,t),o.square(e,t)),re=e=>{let t=u.current.getBoundingClientRect();return ne((e.clientX-t.left)/t.width*o.w,(e.clientY-t.top)/t.height*o.h)},ie=e=>{let{row:t,col:n}=Ls(e,a),r=o.box(t,n);return o.at((r.u0+r.u1)/2,r.v0+(r.v1-r.v0)*.62).k*1.15},{drag:ae,handlers:oe}=ao(u,o,{base:e=>{let{row:t,col:n}=Ls(e,a),r=o.box(t,n);return o.at((r.u0+r.u1)/2,r.v0+(r.v1-r.v0)*.62)},lift:e=>10*ie(e),target:(e,t)=>o.square(e,t),pick:ne,sel:_,canGrab:r=>{let i=e.b[r];return t&&!!i&&d(i)===n&&e.turn===n&&E.some(e=>m(e)===r)},grab:e=>{T(null),v(e)},press:N,drop:e=>{let t=e===null?[]:D.filter(t=>h(t)===e);return t.length?(te.current=t.length===1&&!g(t[0]),N(e),!0):!1}}),se=(e,t)=>{if(_!==null){let n=e=>e!==null&&D.some(t=>h(t)===e);if(n(e))return e;if(n(t))return t}return e??t},ce=e=>{let t={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key],n=a?4:60;if(t){e.preventDefault();let r=Ls(b??n,a),i=Math.min(7,Math.max(0,r.row+t[0])),o=Math.min(7,Math.max(0,r.col+t[1]));x(a?(7-i)*8+(7-o):i*8+o)}else if(e.key===`Enter`||e.key===` `){if(e.preventDefault(),b===null)return x(a?12:52);N(b)}else e.key===`Escape`&&(v(null),T(null))},le=e=>{if(!w)return;let t=D.find(t=>h(t)===w.to&&g(t)===y[e]);T(null),v(null),t!==void 0&&r(t)},ue=e.turn===`w`?L(`백`,`White`):L(`흑`,`Black`);return(0,V.jsxDEV)(fo,{ref:c,children:[(0,V.jsxDEV)(`canvas`,{ref:u,width:o.w,height:o.h,style:{width:o.w*p,height:o.h*p,cursor:t?`pointer`:`default`,touchAction:t?`none`:void 0},tabIndex:0,role:`grid`,"aria-label":L(`체스판, ${e.result?`판이 끝남`:`${ue} 차례`}. 화살표로 칸을 옮기고 Enter로 고르고 둬요`,`Chess board, ${e.result?`game over`:`${ue} to move`}. Arrow keys to move, Enter to select and place`),onKeyDown:ce,onFocus:e=>b===null&&e.currentTarget.matches(`:focus-visible`)&&x(a?12:52),onBlur:()=>x(null),...oe,onPointerMove:e=>{oe.onPointerMove(e),e.pointerType===`mouse`&&C(re(e))},onPointerLeave:()=>C(null)},void 0,!1,{fileName:Ys,lineNumber:637,columnNumber:7},this),k,w&&(0,V.jsxDEV)(tc,{role:`dialog`,"aria-label":L(`승진할 기물`,`Promote to`),children:[(0,V.jsxDEV)(`span`,{children:L(`승진`,`Promote`)},void 0,!1,{fileName:Ys,lineNumber:672,columnNumber:11},this),[`q`,`r`,`b`,`n`].map(e=>(0,V.jsxDEV)(B,{onClick:()=>le(e),"aria-label":L({q:`퀸`,r:`룩`,b:`비숍`,n:`나이트`}[e],{q:`Queen`,r:`Rook`,b:`Bishop`,n:`Knight`}[e]),children:(0,V.jsxDEV)(`img`,{src:Js(n,e),alt:``},void 0,!1,{fileName:Ys,lineNumber:682,columnNumber:15},this)},e,!1,{fileName:Ys,lineNumber:674,columnNumber:13},this)),(0,V.jsxDEV)(B,{onClick:()=>T(null),children:L(`취소`,`Cancel`)},void 0,!1,{fileName:Ys,lineNumber:685,columnNumber:11},this)]},void 0,!0,{fileName:Ys,lineNumber:671,columnNumber:9},this)]},void 0,!0,{fileName:Ys,lineNumber:636,columnNumber:5},this)}var tc=t.div`
  position: absolute;
  left: 50%;
  top: 40%;
  transform: translate(-50%, -50%);
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  background: ${R.panel};
  ${z(R.accent,`#040a16`)}

  span {
    margin-right: 4px;
    color: ${R.ice};
  }
  img {
    width: auto;
    height: 36px;
    image-rendering: pixelated;
  }
  button {
    padding: 0 0.5em;
  }
`;function nc(){let e={x:6,y:12,w:232,h:248};return{cw:25,ch:24,x0:e.x+16,y0:e.y+16,top:e,depth:4,w:244,h:278}}var rc=(e,t,n)=>({x:e.x0+n*e.cw,y:e.y0+t*e.ch});function ic(e,t,n){let r=(e,t)=>rc(n,e,t);for(let t=0;t<10;t++){let n=r(t,0),i=r(t,8);e(n.x,n.y,i.x,i.y)}for(let t=0;t<9;t++){let n=r(0,t),i=r(9,t);e(n.x,n.y,i.x,i.y)}for(let[t,n]of[[0,2],[7,9]]){let i=r(t,3),a=r(n,5);e(i.x,i.y,a.x,a.y);let o=r(t,5),s=r(n,3);e(o.x,o.y,s.x,s.y)}let i=[[2,1],[2,7],[7,1],[7,7]];for(let e of[0,2,4,6,8])i.push([3,e],[6,e]);for(let[e,n]of i)for(let i of[-1,1])for(let a of[-1,1]){if(n===0&&i<0||n===8&&i>0)continue;let o=r(e,n);t(o.x,o.y,i,a)}}function ac(e,t){let n=xa(e,!1);if(!t)return n;let r=n.getContext(`2d`),i=(e,t,n,i=1,a=1)=>{r.fillStyle=n,r.fillRect(Math.round(e),Math.round(t),i,a)};return ic((e,t,n,r)=>{let a=Math.max(Math.abs(n-e),Math.abs(r-t));for(let o=0;o<=a;o++){let s=e+(n-e)*o/a,c=t+(r-t)*o/a;t===r&&i(s,c+1,G.grooveLight),i(s,c,G.groove)}},(e,t,n,r)=>{i(e+n*3,t+r*3,G.groove,1,1),i(e+n*3,t+r*4,G.groove,1,1),i(e+n*4,t+r*3,G.groove,1,1)},e),n}var oc={k:25,r:22,c:22,h:22,e:22,a:19,p:19},sc={k:21,r:19,c:19,h:19,e:19,a:17,p:17},cc={c:{k:`楚`,a:`士`,e:`象`,h:`馬`,r:`車`,c:`包`,p:`卒`},h:{k:`漢`,a:`士`,e:`象`,h:`馬`,r:`車`,c:`包`,p:`兵`}},lc=[`#22446a`,`#36608a`,`#5582ad`,`#79a6cb`,`#9fc6e2`,`#c4def0`,`#e2f0fa`,`#f7fcff`],uc=`#142b45`,dc={c:{text:`#1452a6`,band:`#4f8fd6`,bandDark:`#2d64a8`},h:{text:`#c0202f`,band:`#e0606e`,bandDark:`#a83442`}},fc=(()=>{let e=[-.5,.72,.3],t=Math.hypot(e[0],e[1],e[2]);return e.map(e=>e/t)})(),pc=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],mc=!1,hc=()=>mc;function gc(e){mc||typeof document>`u`||document.fonts?.load(`12px Galmuri11`,`楚漢車包馬象士卒兵`).then(()=>{mc=!0,bc.clear(),e()}).catch(()=>{})}var _c=new Map;function vc(e,t){let n=`${e}${t}${mc}`,r=_c.get(n);if(r)return r;let i=document.createElement(`canvas`);i.width=16,i.height=16;let a=i.getContext(`2d`);a.font=`12px Galmuri11`,a.textBaseline=`top`,a.fillStyle=t,a.fillText(e,2,2);let o=a.getImageData(0,0,16,16),s=16,c=-1,l=16,u=-1;for(let e=0;e<16;e++)for(let t=0;t<16;t++){let n=(e*16+t)*4+3;o.data[n]=o.data[n]>=110?255:0,o.data[n]&&(s=Math.min(s,t),c=Math.max(c,t),l=Math.min(l,e),u=Math.max(u,e))}a.putImageData(o,0,0);let d=document.createElement(`canvas`);return c<0?d.width=d.height=1:(d.width=c-s+1,d.height=u-l+1,d.getContext(`2d`).drawImage(i,-s,-l)),_c.set(n,d),d}function yc(e,t){let n=document.createElement(`canvas`);n.width=e.width,n.height=e.height;let r=n.getContext(`2d`);return r.drawImage(e,0,0),r.globalCompositeOperation=`source-in`,r.fillStyle=t,r.fillRect(0,0,n.width,n.height),n}var bc=new Map,xc=(e,t)=>Math.max(sc[e],Math.round(oc[e]*t))|1;function Sc(e,t){let n=Math.abs(e),r=Math.abs(t),i=(n+r)/1.58;return i>=n&&i>=r?{r:i,n:[Math.sign(e)*Math.SQRT1_2,Math.sign(t)*Math.SQRT1_2]}:n>=r?{r:n,n:[Math.sign(e),0]}:{r,n:[0,Math.sign(t)]}}function Cc(e,t,n){let r=Math.max(.76,Math.round(n*20)/20),i=`${e}${t}x${r}${mc}`,a=bc.get(i);if(a)return a;let o=me(e),s=he(e),c=dc[o],l=Math.round(t*r),u=Math.sqrt(1-r*r),d=Math.max(3,Math.round(t*.42*u)),f=l+d,p=document.createElement(`canvas`);p.width=t,p.height=f;let m=p.getContext(`2d`),h=m.createImageData(t,f),g=(e,n,r)=>{let i=(n*t+e)*4;h.data[i]=parseInt(r.slice(1,3),16),h.data[i+1]=parseInt(r.slice(3,5),16),h.data[i+2]=parseInt(r.slice(5,7),16),h.data[i+3]=255},_=(e,t,n)=>{let r=Math.max(0,Math.min(.999,n))*(lc.length-1),i=Math.floor(r),a=pc[(t&3)*4+(e&3)]/16;return lc[Math.min(lc.length-1,i+ +(r-i>a))]},v=e=>.28+.72*Math.max(0,e[0]*fc[0]+e[1]*fc[1]+e[2]*fc[2]),y=(e,n)=>Sc((e+.5-t/2)/(t/2),(n+.5-l/2)/(l/2)),b=[];for(let e=0;e<t;e++){b[e]=-1;for(let t=l-1;t>=0;t--)if(y(e,t).r<=1){b[e]=t;break}}let x=(e,n)=>e>=0&&e<t&&n>=0&&n<l&&y(e,n).r<=1,S=(e,n)=>e>=0&&e<t&&b[e]>=0&&n>b[e]&&n<=b[e]+d&&n<f,C=(e,t)=>x(e,t)||S(e,t),w=2/(t/2),T=Math.round(d*.42);for(let e=0;e<f;e++)for(let n=0;n<t;n++){if(!C(n,e))continue;if(!C(n-1,e)||!C(n+1,e)||!C(n,e-1)||!C(n,e+1)){g(n,e,uc);continue}if(x(n,e)){let r=y(n,e);if(r.r>1-w){let t=[r.n[0]*.75,.66,r.n[1]*.75];g(n,e,_(n,e,v(t)+.05))}else{let r=(n+.5-t/2)/(t/2),i=(e+.5-l/2)/(l/2);g(n,e,_(n,e,v([0,1,0])-.03-.06*(r+i)))}continue}let r=(n+.5-t/2)/(t/2),i=Math.abs(r)<=.5800000000000001?[0,0,1]:[Math.sign(r)*Math.SQRT1_2,0,Math.SQRT1_2],a=(e-b[n])/d;if(e-b[n]===T){g(n,e,v(i)>.5?c.band:c.bandDark);continue}let o=e-b[n]===1?.16:0;g(n,e,_(n,e,v(i)*(1-.38*a)+o))}m.putImageData(h,0,0),m.fillStyle=`#ffffff`;let E=Math.round(t*.26),D=Math.round(l*.16);x(E,D)&&m.fillRect(E,D,Math.max(2,Math.round(t*.12)),1);let O=vc(cc[o][s],c.text),k=Math.round((t-O.width)/2),A=Math.round((l-O.height)/2);return m.drawImage(yc(O,lc[7]),k+1,A+1),m.drawImage(O,k,A),bc.set(i,p),p}function wc(e,t,n,r,i,a,o=0,s=`all`,c=!0,l=1){let u=xc(he(t),i),d=Cc(t,u,a),f=Math.round(n-u/2),p=Math.round(r+u*Math.max(.76,a)/2+1),m=p-d.height-Math.round(o);if(s!==`piece`&&l===1){c&&(e.save(),e.globalAlpha=.11*Math.max(.3,1-o/(12*i)),e.translate(f,p+Math.round(o*.6)),e.scale(1,-.5),e.drawImage(d,0,-d.height),e.restore());let t=Math.max(.55,1-o/(24*i)),r=u/2*.98*t;Na(e,n+u*.08,p-u*a/2,r,Math.max(1,r*a),Math.max(.12,.32-o/(25*i)))}return s!==`under`&&(e.globalAlpha=l,e.drawImage(d,f,m),e.globalAlpha=1),{left:f,top:m,w:u,h:d.height,sprite:d}}var Tc=new Map;function Ec(e){let t=e+mc,n=Tc.get(t);return n||(n=Cc(e,xc(he(e),.85),.9).toDataURL(),mc&&Tc.set(t,n)),n}var Dc=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/JanggiBoard.tsx`,Oc=30,kc=240;function Ac(e){let t=nc(),n=ac(t,e),{x:r,y:i,w:a,h:o}=t.top,s=(e,n)=>{let r=Math.round((e-t.x0)/t.cw),i=Math.round((n-t.y0)/t.ch);return r<0||i<0||r>=9||i>=10?null:{row:i,col:r}};if(e)return{w:t.w,h:t.h,image:n,at:(e,n)=>({...rc(t,e,n),k:1,q:.92}),hit:s,reflect:!1,clip:()=>{}};let c=(e,t)=>({u:(e+.5-r)/a,v:(t+.5-i)/o}),l=La(a,o,Math.round(a*1.34),16,26),u=za(l,n,t.top,[],G.face,[G.icicle,G.icicleDark],e=>ic((t,n,r,i)=>{let a=c(t,n),o=c(r,i);if(n===i){let t=l.project(a.u,a.v),n=l.project(o.u,o.v);e.fillStyle=G.grooveLight,e.fillRect(Math.round(t.x),Math.round(t.y)+1,Math.round(n.x-t.x)+1,1)}Ba(e,l,a.u,a.v,o.u,o.v,G.groove)},(t,n,r,i)=>{for(let[a,o]of[[3,3],[3,4],[4,3]]){let s=c(t+r*a,n+i*o),u=l.project(s.u,s.v);e.fillStyle=G.groove,e.fillRect(Math.round(u.x),Math.round(u.y),1,1)}},t));return{w:l.w,h:l.h,image:u,at(e,n){let r=rc(t,e,n),{u:i,v:a}=c(r.x,r.y);return{...l.project(i,a),k:l.scaleAt(i,a),q:l.squashAt(i,a)}},hit(e,t){let n=l.unproject(e,t);return n?s(r+n.u*a-.5,i+n.v*o-.5):null},reflect:!0,clip:no(l)}}function jc(e,t,n,r,i,a){e.fillStyle=a;for(let a=Math.floor(-i);a<=Math.ceil(i);a++){let o=(a+.5)/i;if(Math.abs(o)>1)continue;let s=Math.round(r*Math.sqrt(1-o*o));s>0&&e.fillRect(Math.round(t)-s,Math.round(n)+a,s*2,1)}}function Mc(e,t){let n=e.b.slice();return ke(n,e.turn,t),n}function Nc({game:e,playable:t,me:n,onMove:r,flat:i=!1,flip:a=!1}){let o=(0,l.useMemo)(()=>Ac(i),[i]),s=e=>a?{row:9-Se(e),col:8-Ce(e)}:{row:Se(e),col:Ce(e)},c=(e,t)=>a?(9-e)*9+(8-t):e*9+t,u=(0,l.useRef)([]),d=(0,l.useRef)(null),f=(0,l.useRef)(null),p=to(o.w,o.h,d),[m,h]=(0,l.useState)(null),[g,_]=(0,l.useState)(null),[v,y]=(0,l.useState)(null),[b,x]=(0,l.useState)(null),[,S]=(0,l.useState)(0);(0,l.useEffect)(()=>gc(()=>S(e=>e+1)),[]);let C=je(e),w=(0,l.useMemo)(()=>e.result||je(e)?[]:Be(e),[e]),T=(0,l.useMemo)(()=>m===null?[]:w.filter(e=>ve(e)===m),[w,m]),E=(0,l.useRef)({game:e,sel:m,targets:T,cursor:g,hover:v,flip:a,board:e.b,ghost:!1,slideAt:0,clearFx:!1,events:[]}),D=C&&b!==null&&t?Mc(e,b):e.b;E.current={...E.current,game:e,sel:m,targets:T,cursor:g,hover:v,flip:a,board:D,ghost:D!==e.b};let[O,k,A]=mo(),ee=(0,l.useRef)({b:e.b,n:e.moves.length}),j=(0,l.useRef)(!1);(0,l.useLayoutEffect)(()=>{h(null),x(null);let t=ee.current;ee.current={b:e.b,n:e.moves.length};let n=e.moves.at(-1);if(e.moves.length!==t.n+1){j.current=!1,E.current.events=[],E.current.clearFx=!0,A();return}if(n===void 0||n>=16384)return;E.current.slideAt=j.current?0:performance.now(),j.current=!1;let r=t.b[ye(n)];r&&E.current.events.push({t:`capture`,sq:ye(n),piece:r});let i=Fe(e,e.turn);e.reason===`외통`?(E.current.events.push({t:`mate`,sq:i}),k(L(`외통!`,`Checkmate!`),!0)):e.reason===`빅장`?k(L(`빅장!`,`Facing generals!`),!0):!e.result&&Le(e)&&(E.current.events.push({t:`check`,sq:i}),k(L(`장군!`,`Check!`)))},[e,k,A]),(0,l.useEffect)(()=>{t||h(null)},[t]),(0,l.useEffect)(()=>{let e=f.current;if(!e)return;let t=e.getContext(`2d`);t.imageSmoothingEnabled=!1;let n=matchMedia(`(prefers-reduced-motion: reduce)`).matches,r=0,i=0,a=[],s=e=>{let t=E.current.flip,n=t?9-Se(e):Se(e),r=t?8-Ce(e):Ce(e);return o.at(n,r)},c=e=>{if(r=requestAnimationFrame(c),e-i<1e3/Oc)return;i=e;let{game:l,sel:d,targets:f,cursor:p,hover:m,slideAt:h,board:g,ghost:_}=E.current,v=e/1e3;t.clearRect(0,0,o.w,o.h),t.drawImage(o.image,0,0);let y=l.moves.at(-1),b=y!==void 0&&y<16384?y:null,x=(e,n,r=.42)=>{let i=s(e),a=25*i.k*r;jc(t,i.x,i.y,a,a*i.q,n)};if(b!==null&&(x(ve(b),`rgba(255, 226, 122, 0.45)`,.3),x(ye(b),`rgba(255, 226, 122, 0.55)`)),d!==null&&x(d,`rgba(110, 210, 255, 0.6)`,.5),!l.result&&!je(l)&&Le(l)){let e=Fe(l,l.turn);e>=0&&x(e,`rgba(255, 90, 110, ${.45+.2*Math.sin(v*6)})`,.55)}let S=P.current;m!==null&&m!==d&&!S&&x(m,`rgba(255, 255, 255, 0.25)`,.38),S?.over!=null&&f.some(e=>ye(e)===S.over)&&x(S.over,`rgba(255, 226, 122, 0.7)`,.55);for(let e of f){let n=ye(e),r=s(n);if(t.fillStyle=`rgba(20, 70, 120, 0.75)`,l.b[n]){let e=Math.round(11*r.k),n=Math.round(e*r.q);for(let i of[-1,1])for(let a of[-1,1]){let o=Math.round(r.x+i*e),s=Math.round(r.y+a*n);t.fillRect(i<0?o:o-2,s,3,1),t.fillRect(o,a<0?s:s-1,1,2)}}else jc(t,r.x,r.y,2.5*r.k,2.5*r.k*r.q,`rgba(20, 70, 120, 0.7)`)}if(p!==null){let e=s(p);Ea(t,e.x,e.y,e.k*1.5)}let C=e-h,w=b!==null&&C<kc&&!n?b:null,T=[];for(let e=0;e<g.length;e++){let t=g[e];if(!t||S?.sq===e)continue;let n=s(e),r=0;if(w!==null&&e===ye(w)){let e=C/kc,t=s(ve(w));n={x:t.x+(n.x-t.x)*e,y:t.y+(n.y-t.y)*e,k:t.k+(n.k-t.k)*e,q:t.q+(n.q-t.q)*e},r=Math.sin(e*Math.PI)*7}else e===d&&(r=2.5+Math.sin(v*7));T.push({sq:e,...n,lift:r*n.k,piece:t})}T.sort((e,t)=>e.y-t.y),t.save(),o.clip(t);for(let e of T)_&&l.b[e.sq]!==e.piece||wc(t,e.piece,e.x,e.y,e.k,e.q,e.lift,`under`,o.reflect);t.restore();let D=[];for(let e of T){let n=_&&l.b[e.sq]!==e.piece,r=wc(t,e.piece,e.x,e.y,e.k,e.q,e.lift,`piece`,!1,n?.55+.15*Math.sin(v*5):1);n||D.push({sq:e.sq,...r})}u.current=D;let O=S&&l.b[S.sq];if(S&&O){let e=s(S.sq),n=e.k*1.15;wc(t,O,S.fx,S.fy,n,e.q,0,`piece`,!1)}for(let r of E.current.events.splice(0)){if(n||r.sq<0)continue;let i=s(r.sq),c=25*i.k,l=r.piece?wc(t,r.piece,-999,-999,i.k,i.q,0,`piece`).sprite:void 0;a.push(...io(r.t,e,i,c,o,l))}if(l.reason===`외통`){let e=Fe(l,l.turn),n=D.find(t=>t.sq===e);n&&t.drawImage(Ka(n.sprite),n.left,n.top)}E.current.clearFx&&(E.current.clearFx=!1,a=[]),a=$a(t,a,e)};return r=requestAnimationFrame(c),()=>cancelAnimationFrame(r)},[o]);let M=i=>{if(i===null||!t||C)return h(null);if(m!==null){let e=T.find(e=>ye(e)===i);if(e!==void 0)return h(null),r(e)}let a=e.b[i];a&&me(a)===n&&e.turn===n&&w.some(e=>ve(e)===i)?h(i===m?null:i):h(null)},te=(e,t)=>{let n=o.hit(e,t);return re(ro(u.current,e,t),n?c(n.row,n.col):null)},N=e=>{let t=f.current.getBoundingClientRect();return te((e.clientX-t.left)/t.width*o.w,(e.clientY-t.top)/t.height*o.h)},{drag:P,handlers:ne}=ao(f,o,{base:e=>{let t=s(e);return o.at(t.row,t.col)},lift:e=>{let t=s(e);return 22*o.at(t.row,t.col).k*1.15},target:(e,t)=>{let n=o.hit(e,t);return n?c(n.row,n.col):null},pick:te,sel:m,canGrab:r=>{let i=e.b[r];return t&&!C&&!!i&&me(i)===n&&e.turn===n&&w.some(e=>ve(e)===r)},grab:h,press:M,drop:e=>e===null||!T.some(t=>ye(t)===e)?!1:(j.current=!0,M(e),!0)}),re=(e,t)=>{if(m!==null){let n=e=>e!==null&&T.some(t=>ye(t)===e);if(n(e))return e;if(n(t))return t}return e??t},ie=e=>{let t={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];if(t){e.preventDefault();let n=s(g??c(8,4)),r=Math.min(9,Math.max(0,n.row+t[0])),i=Math.min(8,Math.max(0,n.col+t[1]));_(c(r,i))}else if(e.key===`Enter`||e.key===` `){if(e.preventDefault(),g===null)return _(c(8,4));M(g)}else e.key===`Escape`&&h(null)},ae=e.turn===`c`?L(`초`,`Cho`):L(`한`,`Han`),oe=t&&e.turn===n;return(0,V.jsxDEV)(fo,{ref:d,children:[(0,V.jsxDEV)(`canvas`,{ref:f,width:o.w,height:o.h,style:{width:o.w*p,height:o.h*p,cursor:t?`pointer`:`default`,touchAction:t?`none`:void 0},tabIndex:0,role:`grid`,"aria-label":L(`장기판, ${e.result?`판이 끝남`:`${ae} 차례`}. 화살표로 자리를 옮기고 Enter로 고르고 둬요`,`Janggi board, ${e.result?`game over`:`${ae} to move`}. Arrow keys to move, Enter to select and place`),onKeyDown:ie,onFocus:e=>g===null&&e.currentTarget.matches(`:focus-visible`)&&_(c(8,4)),onBlur:()=>_(null),...ne,onPointerMove:e=>{ne.onPointerMove(e),e.pointerType===`mouse`&&y(N(e))},onPointerLeave:()=>y(null)},void 0,!1,{fileName:Dc,lineNumber:594,columnNumber:7},this),O,C&&!e.result&&(0,V.jsxDEV)(Fc,{role:`dialog`,"aria-label":L(`상차림`,`Setup`),children:oe?(0,V.jsxDEV)(V.Fragment,{children:[(0,V.jsxDEV)(`h3`,{children:[L(`상차림`,`Setup`),` (`,ae,`)`]},void 0,!0,{fileName:Dc,lineNumber:631,columnNumber:15},this),(0,V.jsxDEV)(`div`,{className:`list`,children:de.map((t,n)=>(0,V.jsxDEV)(B,{onMouseEnter:()=>x(n),onMouseLeave:()=>x(null),onFocus:()=>x(n),onBlur:()=>x(null),onClick:()=>r(16384+n),"aria-label":L(t,Pc[n]),children:[(0,V.jsxDEV)(`span`,{className:`pieces`,"aria-hidden":`true`,children:fe[n].map((t,n)=>(0,V.jsxDEV)(`img`,{"data-gap":n===2,src:Ec(e.turn===`c`?t.toUpperCase():t),alt:``},n,!1,{fileName:Dc,lineNumber:648,columnNumber:25},this))},void 0,!1,{fileName:Dc,lineNumber:646,columnNumber:21},this),(0,V.jsxDEV)(`small`,{children:L(t,Pc[n])},void 0,!1,{fileName:Dc,lineNumber:660,columnNumber:21},this)]},t,!0,{fileName:Dc,lineNumber:636,columnNumber:19},this))},void 0,!1,{fileName:Dc,lineNumber:634,columnNumber:15},this),(0,V.jsxDEV)(`p`,{children:L(`내 쪽에서 보아 왼쪽부터`,`Left to right from your side`)},void 0,!1,{fileName:Dc,lineNumber:664,columnNumber:15},this)]},void 0,!0,{fileName:Dc,lineNumber:630,columnNumber:13},this):(0,V.jsxDEV)(`h3`,{children:L(`${ae}이 상차림을 고르는 중…`,`${ae} is choosing a setup…`)},void 0,!1,{fileName:Dc,lineNumber:669,columnNumber:13},this)},void 0,!1,{fileName:Dc,lineNumber:628,columnNumber:9},this)]},void 0,!0,{fileName:Dc,lineNumber:593,columnNumber:5},this)}var Pc=[`Ma-Sang-Ma-Sang`,`Sang-Ma-Sang-Ma`,`Ma-Sang-Sang-Ma`,`Sang-Ma-Ma-Sang`],Fc=t.div`
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6em;
  padding: 0.9em 1em;
  background: ${R.panel};
  ${z(R.accent,`#040a16`)}

  h3 {
    margin: 0;
    font-size: 1em;
    color: ${R.ice};
  }
  .list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4em;
    > button {
      flex-direction: column;
      gap: 0.25em;
      min-height: auto;
      padding: 0.45em 0.6em;
    }
    small {
      font-size: 0.75em;
      color: ${R.sub};
    }
  }
  .pieces {
    display: flex;
    gap: 2px;
    img {
      width: 24px;
      height: auto;
      image-rendering: pixelated;
    }
    img[data-gap='true'] {
      margin-left: 8px;
    }
  }
  p {
    margin: 0;
    font-size: 0.75em;
    color: ${R.faint};
  }
`,Ic=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/OthelloBoard.tsx`,Lc=30,Rc=260,zc=300,Bc=70;function Vc(){let e={x:6,y:10,w:192,h:192};return{cw:22,ch:22,x0:e.x+8+11,y0:e.y+8+11,top:e,depth:4,w:204,h:220}}function Hc(e){let t=Vc(),n=xa(t,!1),{x:r,y:i,w:a,h:o}=t.top,s=r+8,c=i+8,l=e=>{for(let n=0;n<=8;n++)e(s,c+n*t.cw,s+8*t.cw,c+n*t.cw),e(s+n*t.cw,c,s+n*t.cw,c+8*t.cw)},u=(e,n)=>{let r=Math.floor((e-s)/t.cw),i=Math.floor((n-c)/t.cw);return r<0||i<0||r>=8||i>=8?null:i*8+r},d=e=>({x:t.x0+e%8*t.cw,y:t.y0+Math.floor(e/8)*t.cw});if(e){let e=n.getContext(`2d`);l((t,n,r,i)=>{e.fillStyle=G.groove,e.fillRect(Math.round(t),Math.round(n),Math.round(r-t)+1,Math.round(i-n)+1),e.fillStyle=G.grooveLight,n===i&&e.fillRect(Math.round(t),Math.round(n)+1,Math.round(r-t)+1,1)});for(let[n,r]of[[2,2],[2,6],[6,2],[6,6]])e.fillStyle=G.groove,e.fillRect(s+r*t.cw-1,c+n*t.cw-1,3,3);return{w:t.w,h:t.h,image:n,at:e=>({...d(e),k:1.35,q:.92}),hit:u,reflect:!1,clip:()=>{}}}let f=(e,t)=>({u:(e-r)/a,v:(t-i)/o}),p=La(a,o,Math.round(a*1.36),12,26),m=za(p,n,t.top,[],G.face,[G.icicle,G.icicleDark],e=>{l((t,n,r,i)=>{let a=f(t,n),o=f(r,i);if(n===i){let t=p.project(a.u,a.v),n=p.project(o.u,o.v);e.fillStyle=G.grooveLight,e.fillRect(Math.round(t.x),Math.round(t.y)+1,Math.round(n.x-t.x)+1,1)}Ba(e,p,a.u,a.v,o.u,o.v,G.groove)});for(let[n,r]of[[2,2],[2,6],[6,2],[6,6]]){let i=f(s+r*t.cw,c+n*t.cw),a=p.project(i.u,i.v);e.fillStyle=G.groove,e.fillRect(Math.round(a.x)-1,Math.round(a.y)-1,3,2)}});return{w:p.w,h:p.h,image:m,at(e){let t=d(e),{u:n,v:r}=f(t.x,t.y);return{...p.project(n,r),k:p.scaleAt(n,r)*1.35,q:p.squashAt(n,r)}},hit(e,t){let n=p.unproject(e,t);return n?u(r+n.u*a,i+n.v*o):null},reflect:!0,clip:no(p)}}function Uc({game:e,playable:t,onMove:n,flat:r=!1}){let i=(0,l.useMemo)(()=>Hc(r),[r]),a=(0,l.useRef)(null),o=(0,l.useRef)(null),s=to(i.w,i.h,a),[c,u]=(0,l.useState)(null),[d,f]=(0,l.useState)(null),[p,m]=(0,l.useState)(null),h=(0,l.useMemo)(()=>Dt(e).filter(e=>e!==64),[e]),[g,_,v]=mo(),y=(0,l.useRef)({game:e,hints:h,ghost:null,cursor:p,placedAt:0,clearFx:!1,fresh:!1}),b=t?d??c??p:null;y.current={...y.current,game:e,hints:t?h:[],ghost:b!==null&&h.includes(b)?b:null,cursor:p};let x=(0,l.useRef)(e.moves.length);(0,l.useLayoutEffect)(()=>{f(null);let t=x.current;if(x.current=e.moves.length,e.moves.length!==t+1)y.current.clearFx=!0,v();else{if(e.moves.at(-1)===64)return _(L(`둘 곳이 없어 넘겼어요`,`No moves — passed`));y.current.placedAt=performance.now(),y.current.fresh=!0,e.flipped.length>=5&&_(L(`${e.flipped.length}개 뒤집기!`,`${e.flipped.length} flipped!`),e.flipped.length>=8)}},[e,_,v]),(0,l.useEffect)(()=>f(null),[t]),(0,l.useEffect)(()=>{let e=o.current;if(!e)return;let t=e.getContext(`2d`);t.imageSmoothingEnabled=!1;let n=matchMedia(`(prefers-reduced-motion: reduce)`).matches,r=0,a=0,s=[],c=e=>{if(r=requestAnimationFrame(c),e-a<1e3/Lc)return;a=e;let{game:o,hints:l,ghost:u,cursor:d,placedAt:f}=y.current,p=e/1e3;t.clearRect(0,0,i.w,i.h),t.drawImage(i.image,0,0);let m=o.moves.at(-1),h=m!==void 0&&m!==64?m:null,g=n?1e9:e-f;for(let e of l){let n=i.at(e),r=Math.round(n.x)-2,a=Math.round(n.y)-2;t.fillStyle=`rgba(20, 70, 120, 0.6)`,t.fillRect(r+1,a,2,4),t.fillRect(r,a+1,4,2),t.fillStyle=`rgba(160, 220, 255, 0.55)`,t.fillRect(r+1,a+1,1,1)}let _=new Map;if(h!==null){let e=Math.floor(h/8),t=h%8;for(let n of o.flipped)_.set(n,Math.max(Math.abs(Math.floor(n/8)-e),Math.abs(n%8-t)))}for(let e=0;e<64;e++){let n=o.board[e],r=i.at(e);if(!n){e===u&&Aa(t,o.turn,r.x,r.y,r.k,r.q,0,.45+.1*Math.sin(p*8),`stone`);continue}let a=n,s=0;if(e===h&&g<Rc){let e=g/Rc;s=16*r.k*(1-e)**2}let c=_.get(e);if(c!==void 0){let e=(g-Rc*.6-(c-1)*Bc)/zc;e<0?a=Ct(n):e<1&&(s=Math.sin(e*Math.PI)*7*r.k,e<.5&&(a=Ct(n)))}t.save(),i.clip(t),Aa(t,a,r.x,r.y,r.k,r.q,s,1,`under`,i.reflect),t.restore(),Aa(t,a,r.x,r.y,r.k,r.q,s,1,`stone`)}if(h!==null&&g>Rc){let e=i.at(h);t.fillStyle=G.mark,t.fillRect(Math.round(e.x)-1,Math.round(e.y-4*e.q*e.k),2,2)}if(d!==null){let e=i.at(d);Ea(t,e.x,e.y,e.k*1.1)}if(y.current.fresh&&h!==null&&!n){y.current.fresh=!1;let t=i.at(h);s.push(Ja(e,t.x,t.y,16*t.k,t.q)),o.flipped.length>=6&&s.push(Xa(e,i.w,i.h))}y.current.clearFx&&(y.current.clearFx=!1,s=[]),s=$a(t,s,e)};return r=requestAnimationFrame(c),()=>cancelAnimationFrame(r)},[i]);let S=e=>{let t=o.current.getBoundingClientRect();return i.hit((e.clientX-t.left)/t.width*i.w,(e.clientY-t.top)/t.height*i.h)},C=(e,r)=>{if(e===null||!t||!h.includes(e))return f(null);if(r&&d!==e)return f(e);r&&co(),f(null),n(e)},w=(0,l.useRef)(!1);return(0,V.jsxDEV)(fo,{ref:a,children:[(0,V.jsxDEV)(`canvas`,{ref:o,width:i.w,height:i.h,style:{width:i.w*s,height:i.h*s,cursor:t?`pointer`:`default`},tabIndex:0,role:`grid`,"aria-label":L(`오셀로판, ${e.result?`판이 끝남`:`${e.turn===`black`?`흑`:`백`} 차례`}. 화살표로 칸을 옮기고 Enter로 둬요`,`Othello board, ${e.result?`game over`:`${e.turn===`black`?`Black`:`White`} to move`}. Arrow keys to move, Enter to place`),onKeyDown:e=>{let r={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];if(r){e.preventDefault();let t=p??27,n=Math.min(7,Math.max(0,Math.floor(t/8)+r[0])),i=Math.min(7,Math.max(0,t%8+r[1]));m(n*8+i)}else if(e.key===`Enter`||e.key===` `){if(e.preventDefault(),p===null)return m(27);t&&h.includes(p)&&n(p)}},onFocus:e=>p===null&&e.currentTarget.matches(`:focus-visible`)&&m(27),onBlur:()=>m(null),onPointerDown:e=>w.current=e.pointerType!==`mouse`,onPointerMove:e=>e.pointerType===`mouse`&&u(S(e)),onPointerLeave:()=>u(null),onClick:e=>C(S(e),w.current)},void 0,!1,{fileName:Ic,lineNumber:403,columnNumber:7},this),(0,V.jsxDEV)(lo,{show:d!==null},void 0,!1,{fileName:Ic,lineNumber:430,columnNumber:7},this),g]},void 0,!0,{fileName:Ic,lineNumber:402,columnNumber:5},this)}var Y=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/BaseballBoard.tsx`,Wc=200,Gc=150,Kc=60,qc=100,Jc=110,Yc=15,Xc=19,Zc={x:101,y:63},Qc=[470,690,590],$c=950;function el(e){if(e<9){let t=Math.floor(e/3);return{x:85+(e%3+.5)*2*Yc/3,y:91+(t+.5)*2*Xc/3}}return e===9?{x:qc,y:83}:e===10?{x:qc,y:136}:e===11?{x:76,y:Jc}:{x:124,y:Jc}}function tl(e,t){let n=tn(e),r=el(nn(e)),i=t*t*.55+t*.45,a=Zc.x+(r.x-Zc.x)*i,o=Zc.y+(r.y-Zc.y)*i,s=t*(1-t);return n===0&&(o-=5*s),n===1&&(o-=44*s),n===2&&(a-=34*s*(.4+t)),{x:a,y:o,r:.7+3.6*t*t}}var nl=e=>{switch(e){case`ball`:return[L(`볼`,`Ball`),!1];case`strike`:return[L(`스트라이크!`,`Strike!`),!1];case`whiff`:return[L(`헛스윙!`,`Swing and miss!`),!1];case`foul`:return[L(`파울`,`Foul`),!1];case`out`:return[L(`아웃`,`Out`),!1];case`single`:return[L(`안타!`,`Single!`),!1];case`double`:return[L(`2루타!`,`Double!`),!0];case`triple`:return[L(`3루타!`,`Triple!`),!0];case`homer`:return[L(`홈런!!`,`Home run!!`),!0];case`walk`:return[L(`볼넷`,`Walk`),!1];case`strikeout`:return[L(`삼진!`,`Strikeout!`),!0]}};function rl(e){switch(e){case`homer`:return{dx:-30,dy:-110,fade:1100};case`triple`:return{dx:55,dy:-70,fade:900};case`double`:return{dx:-50,dy:-60,fade:850};case`single`:return{dx:25,dy:-38,fade:700};case`foul`:return{dx:-95,dy:-25,fade:600};case`out`:return{dx:8,dy:-75,fade:900};default:return null}}function il(e,t){let n=(t,n,r,i,a)=>{e.fillStyle=a,e.fillRect(Zc.x-4+t,Zc.y-4+n,r,i)},r=`#e8f4ff`;n(3,-1,4,2,`#2a4f86`),n(3,1,3,3,`#ffd9bf`),n(2,4,5,6,r),n(5,5,2,5,`#a9c3d8`),n(2,10,2,5,`#4a6a90`),n(5,10,2,5,`#4a6a90`),n(1,15,3,1,`#1a2a52`),n(5,15,3,1,`#1a2a52`),t===0&&n(7,5,1,4,r),t===1&&(n(7,0,1,5,r),n(7,-1,2,2,`#ffffff`)),t===2&&n(-1,6,3,1,r),n(0,6,2,3,`#b07a4a`)}function al({game:e,playable:t,me:n,onMove:r}){let i=(0,l.useRef)(null),a=(0,l.useRef)(null),o=to(Wc,Gc,i),[s,c,u]=mo(),d=t&&e.result===null&&hn(e)===n,f=d&&e.pending===null,p=d&&e.pending!==null,[m,h]=(0,l.useState)(0),[g,_]=(0,l.useState)(4),v=(0,l.useRef)(null),y=(0,l.useRef)({game:e,pickZone:f?g:-1});y.current={game:e,pickZone:f?g:-1};let b=(0,l.useRef)(r);b.current=r;let x=e.moves.length;(0,l.useEffect)(()=>{if(!p||e.pending===null)return;let t=performance.now(),n={pitch:e.pending,release:t+$c,n:x,live:!0};v.current=n;let r=Qc[tn(n.pitch)],i=setTimeout(()=>{v.current===n&&!n.swing&&b.current(0)},$c+r+180+60);return()=>clearTimeout(i)},[p,e.pending,x]);let S=e.last,C=(0,l.useRef)(e.moves.length);(0,l.useEffect)(()=>{if(!S||C.current===e.moves.length)return;let t=e.moves.length===C.current+1;if(C.current=e.moves.length,!t){v.current=null,u();return}let n=v.current,r=performance.now(),i;i=n&&n.live&&n.pitch===S.pitch&&n.n===e.moves.length-1?n.release:r+650;let a=Qc[tn(S.pitch)],o={pitch:S.pitch,release:i,n:e.moves.length-1,live:!1,outcome:S.outcome,swing:S.swing===0?void 0:{at:i+a+ln(sn(S.swing)),aim:on(S.swing)}};v.current=o;let[s,l]=nl(S.outcome),d=Math.max(0,i+a+120-r),f=setTimeout(()=>{c(S.scored>0?`${s} ${L(`+${S.scored}점`,`+${S.scored}`)}`:s,l||S.scored>0)},d);return()=>clearTimeout(f)},[S,e.moves.length,c,u]);let w=(0,l.useMemo)(()=>cl(),[]);(0,l.useEffect)(()=>{let e=a.current;if(!e)return;let t=e.getContext(`2d`);t.imageSmoothingEnabled=!1;let n=0,r=0,i=e=>{if(n=requestAnimationFrame(i),e-r<1e3/Kc)return;r=e,t.drawImage(w,0,0);let a=v.current,{pickZone:o}=y.current,s=0;if(a){let t=a.release-e;t>0&&t<$c*.75?s=1:t<=0&&t>-250&&(s=2)}il(t,s),t.fillStyle=`rgba(200, 240, 255, 0.10)`,t.fillRect(85,91,30,38),t.fillStyle=`rgba(220, 245, 255, 0.55)`;for(let[e,n,r,i]of[[85,91,30,1],[85,128,30,1],[85,91,1,38],[114,91,1,38]])t.fillRect(e,n,r,i);t.fillStyle=`rgba(220, 245, 255, 0.2)`;for(let e=1;e<3;e++)t.fillRect(85+Math.round(e*2*Yc/3),91,1,38),t.fillRect(85,91+Math.round(e*2*Xc/3),30,1);if(o>=0){let e=el(o);t.fillStyle=`rgba(255, 226, 122, 0.85)`,t.fillRect(Math.round(e.x)-3,Math.round(e.y)-3,6,6),t.fillStyle=`#0b2440`,t.fillRect(Math.round(e.x)-1,Math.round(e.y)-1,2,2)}a&&ol(t,a,e)};return n=requestAnimationFrame(i),()=>cancelAnimationFrame(n)},[w]);let T=e=>{let t=v.current;if(!p||!t||!t.live||t.swing)return;let n=performance.now();if(n<t.release)return;t.swing={at:n,aim:e};let i=n-(t.release+Qc[tn(t.pitch)]);r(an(e,Math.max(0,Math.min(18,Math.round(i/20)+9))))},E=e=>{let t=a.current.getBoundingClientRect(),n=((e.clientY-t.top)/t.height*Gc-91)/(38/3);return Math.max(0,Math.min(2,Math.floor(n)))};(0,l.useEffect)(()=>{if(!p)return;let e=e=>{let t=e.key===`ArrowUp`?0:e.key===`ArrowDown`?2:e.key===` `||e.key===`ArrowRight`||e.key===`Enter`?1:-1;t<0||(e.preventDefault(),T(t))};return addEventListener(`keydown`,e),()=>removeEventListener(`keydown`,e)});let D=e=>e===1?L(`원정`,`Away`):L(`홈`,`Home`),O=e.result===null?pn(e)===n?L(`내가 공격 (타자)`,`You're batting`):L(`내가 수비 (투수)`,`You're pitching`):``;return(0,V.jsxDEV)(dl,{children:[(0,V.jsxDEV)(fl,{"aria-label":L(`점수판`,`Scoreboard`),children:[(0,V.jsxDEV)(`div`,{className:`inn`,children:L(`${e.inning+1}회 ${e.half===0?`초`:`말`}`,`${e.half===0?`Top`:`Bottom`} ${e.inning+1}`)},void 0,!1,{fileName:Y,lineNumber:376,columnNumber:9},this),(0,V.jsxDEV)(`div`,{className:`score`,children:[(0,V.jsxDEV)(`span`,{"data-me":n===1,children:[D(1),` `,(0,V.jsxDEV)(`b`,{children:e.runs[1]},void 0,!1,{fileName:Y,lineNumber:384,columnNumber:23},this)]},void 0,!0,{fileName:Y,lineNumber:383,columnNumber:11},this),(0,V.jsxDEV)(`span`,{"data-me":n===0,children:[D(0),` `,(0,V.jsxDEV)(`b`,{children:e.runs[0]},void 0,!1,{fileName:Y,lineNumber:387,columnNumber:23},this)]},void 0,!0,{fileName:Y,lineNumber:386,columnNumber:11},this)]},void 0,!0,{fileName:Y,lineNumber:382,columnNumber:9},this),(0,V.jsxDEV)(`div`,{className:`count`,children:[(0,V.jsxDEV)(ll,{label:`B`,n:e.balls,of:3,tone:`ball`},void 0,!1,{fileName:Y,lineNumber:391,columnNumber:11},this),(0,V.jsxDEV)(ll,{label:`S`,n:e.strikes,of:2,tone:`strike`},void 0,!1,{fileName:Y,lineNumber:392,columnNumber:11},this),(0,V.jsxDEV)(ll,{label:`O`,n:e.outs,of:2,tone:`out`},void 0,!1,{fileName:Y,lineNumber:393,columnNumber:11},this)]},void 0,!0,{fileName:Y,lineNumber:390,columnNumber:9},this),(0,V.jsxDEV)(`div`,{className:`bases`,"aria-label":L(`주자`,`Runners`),children:[(0,V.jsxDEV)(`i`,{"data-on":e.bases[1],className:`b2`},void 0,!1,{fileName:Y,lineNumber:396,columnNumber:11},this),(0,V.jsxDEV)(`i`,{"data-on":e.bases[2],className:`b3`},void 0,!1,{fileName:Y,lineNumber:397,columnNumber:11},this),(0,V.jsxDEV)(`i`,{"data-on":e.bases[0],className:`b1`},void 0,!1,{fileName:Y,lineNumber:398,columnNumber:11},this)]},void 0,!0,{fileName:Y,lineNumber:395,columnNumber:9},this)]},void 0,!0,{fileName:Y,lineNumber:375,columnNumber:7},this),(0,V.jsxDEV)(fo,{ref:i,children:[(0,V.jsxDEV)(`canvas`,{ref:a,width:Wc,height:Gc,style:{width:Wc*o,height:Gc*o,cursor:p?`crosshair`:`default`,touchAction:`none`},role:`img`,"aria-label":L(`야구장 (포수 뒤에서 본 모습)`,`Ballpark (catcher view)`),onPointerDown:e=>p&&T(E(e))},void 0,!1,{fileName:Y,lineNumber:402,columnNumber:9},this),s,O&&(0,V.jsxDEV)(`span`,{className:`role`,children:O},void 0,!1,{fileName:Y,lineNumber:420,columnNumber:18},this)]},void 0,!0,{fileName:Y,lineNumber:401,columnNumber:7},this),f&&(0,V.jsxDEV)(pl,{"aria-label":L(`투구 고르기`,`Choose your pitch`),children:[(0,V.jsxDEV)(`div`,{className:`types`,role:`radiogroup`,"aria-label":L(`구종`,`Pitch`),children:$t.map((e,t)=>(0,V.jsxDEV)(`button`,{role:`radio`,"aria-checked":m===t,onClick:()=>h(t),children:L(e,[`Fastball`,`Curve`,`Slider`][t])},e,!1,{fileName:Y,lineNumber:430,columnNumber:15},this))},void 0,!1,{fileName:Y,lineNumber:424,columnNumber:11},this),(0,V.jsxDEV)(`div`,{className:`pick`,children:[(0,V.jsxDEV)(ul,{zone:g,onZone:_},void 0,!1,{fileName:Y,lineNumber:441,columnNumber:13},this),(0,V.jsxDEV)(B,{$tone:`ice`,onClick:()=>r(en(m,g)),children:L(`던지기`,`Pitch`)},void 0,!1,{fileName:Y,lineNumber:442,columnNumber:13},this)]},void 0,!0,{fileName:Y,lineNumber:440,columnNumber:11},this)]},void 0,!0,{fileName:Y,lineNumber:423,columnNumber:9},this),p&&(0,V.jsxDEV)(pl,{"aria-label":L(`치기`,`Swing`),children:[(0,V.jsxDEV)(`p`,{className:`hint`,children:L(`공이 존에 닿을 때 높이에 맞춰 누르세요 (안 누르면 지켜봄)`,`Tap the height as the ball reaches the zone (or let it go)`)},void 0,!1,{fileName:Y,lineNumber:450,columnNumber:11},this),(0,V.jsxDEV)(`div`,{className:`swings`,children:[L(`위로 치기 ↑`,`High ↑`),L(`가운데 치기`,`Middle`),L(`아래로 치기 ↓`,`Low ↓`)].map((e,t)=>(0,V.jsxDEV)(`button`,{onPointerDown:()=>T(t),children:e},t,!1,{fileName:Y,lineNumber:462,columnNumber:15},this))},void 0,!1,{fileName:Y,lineNumber:456,columnNumber:11},this)]},void 0,!0,{fileName:Y,lineNumber:449,columnNumber:9},this),!d&&e.result===null&&(0,V.jsxDEV)(`p`,{className:`wait`,children:e.pending===null?L(`투수가 공을 고르는 중…`,`Pitcher is choosing…`):L(`타자가 치는 중…`,`Batter is up…`)},void 0,!1,{fileName:Y,lineNumber:470,columnNumber:9},this)]},void 0,!0,{fileName:Y,lineNumber:374,columnNumber:5},this)}function ol(e,t,n){let r=Qc[tn(t.pitch)],i=(n-t.release)/r,a=t.release+r,o=t.outcome?rl(t.outcome):null;if(i>=0){if(i<=1||!t.outcome){let n=tl(t.pitch,Math.min(1,i));i<=1.4&&sl(e,n.x,n.y,n.r)}else if(o){let r=Math.min(1,(n-a)/o.fade);if(r<1){let n=el(nn(t.pitch));sl(e,n.x+o.dx*r,n.y+o.dy*r+40*r*r*(o.dy<-80?.2:.6),4*(1-r)+.8)}}else if(n-a<600){let r=el(nn(t.pitch));sl(e,r.x,r.y,4.3),e.fillStyle=`rgba(255,255,255,0.6)`;let i=6+(n-a)/60;e.fillRect(Math.round(r.x-i),Math.round(r.y),Math.round(i*2),1)}}if(t.swing){let r=(n-t.swing.at+90)/200;if(r>=0&&r<=1){let n=91+(t.swing.aim+.5)*2*Xc/3,i=Math.PI*(.95-.9*r),a=n+14;for(let t=10;t<46;t++){let n=63+Math.cos(i)*t,r=a-Math.sin(i)*t*.5;e.fillStyle=t>30?`#c48e5c`:`#9a6a40`,e.fillRect(Math.round(n),Math.round(r),2,2)}}}}function sl(e,t,n,r){let i=Math.max(.6,r);e.fillStyle=`#0b2440`,e.beginPath(),e.arc(t,n,i+.8,0,Math.PI*2),e.fill(),e.fillStyle=`#ffffff`,e.beginPath(),e.arc(t,n,i,0,Math.PI*2),e.fill(),i>2.2&&(e.fillStyle=`#e04050`,e.fillRect(Math.round(t-i*.5),Math.round(n-i*.3),1,1),e.fillRect(Math.round(t+i*.3),Math.round(n+i*.2),1,1))}function cl(){let e=document.createElement(`canvas`);e.width=Wc,e.height=Gc;let t=e.getContext(`2d`),n=3,r=()=>(n=n*16807%0x7fffffff)/0x7fffffff;[`#050b1e`,`#081530`,`#0c1d3e`,`#11284e`].forEach((e,n)=>{t.fillStyle=e,t.fillRect(0,n*6,Wc,6)}),t.fillStyle=`#cfe9ff`;for(let e=0;e<20;e++)t.fillRect(Math.floor(r()*Wc),Math.floor(r()*20),1,1);for(let e of[18,182])t.fillStyle=`#2a3f66`,t.fillRect(e,4,1,22),t.fillStyle=`#fff6d0`,t.fillRect(e-4,3,9,3),t.fillStyle=`rgba(255, 246, 208, 0.12)`,t.fillRect(e-10,6,21,18);t.fillStyle=`#16294a`,t.fillRect(0,24,Wc,16);let i=[`#e8f4ff`,`#ff8a9a`,`#ffd36b`,`#8fd0ff`,`#b4a8ff`,`#2c4274`];for(let e=25;e<39;e+=2)for(let n=e%4/2;n<Wc;n+=2)r()<.55&&(t.fillStyle=i[Math.floor(r()*i.length)],t.fillRect(n,e,1,1));t.fillStyle=`#1e4a7a`,t.fillRect(0,40,Wc,5),t.fillStyle=`#9fd4f2`,t.fillRect(0,40,Wc,1);for(let e=45;e<Gc;e++)t.fillStyle=Math.floor((e-45)/6)%2?`#bfe4f8`:`#cdeefe`,t.fillRect(0,e,Wc,1);for(let e=58;e<Gc;e++){let n=20+(e-58)*1.35;t.fillStyle=`#a8c8e6`,t.fillRect(Math.round(Wc/2-n),e,Math.round(n*2),1)}t.fillStyle=`#ffffff`;for(let e=60;e<Gc;e++){let n=2+(e-60)*1.9;t.fillRect(Math.round(Wc/2-n),e,1,1),t.fillRect(Math.round(Wc/2+n),e,1,1)}return t.fillStyle=`#93b6d8`,t.fillRect(Zc.x-8,Zc.y+10,17,3),t.fillStyle=`#ffffff`,t.fillRect(Zc.x-2,Zc.y+10,5,1),t.fillStyle=`#ffffff`,t.fillRect(91,140,19,3),t.fillRect(94,143,13,2),t.fillRect(98,145,5,1),t.fillStyle=`rgba(255,255,255,0.7)`,t.fillRect(70,132,1,16),t.fillRect(130,132,1,16),e}function ll({label:e,n:t,of:n,tone:r}){return(0,V.jsxDEV)(`span`,{className:`dots`,"data-tone":r,"aria-label":`${e} ${t}`,children:[(0,V.jsxDEV)(`small`,{children:e},void 0,!1,{fileName:Y,lineNumber:638,columnNumber:7},this),Array.from({length:n+1},(e,n)=>(0,V.jsxDEV)(`i`,{"data-on":n<t},n,!1,{fileName:Y,lineNumber:640,columnNumber:9},this))]},void 0,!0,{fileName:Y,lineNumber:637,columnNumber:5},this)}function ul({zone:e,onZone:t}){let n=(n,r)=>(0,V.jsxDEV)(`button`,{"data-ball":n>=9,"aria-pressed":e===n,"aria-label":r,onClick:()=>t(n)},n,!1,{fileName:Y,lineNumber:655,columnNumber:5},this),r=[L(`높은 몸쪽`,`High inside`),L(`높은 가운데`,`High middle`),L(`높은 바깥쪽`,`High outside`),L(`가운데 몸쪽`,`Middle inside`),L(`한가운데`,`Down the middle`),L(`가운데 바깥쪽`,`Middle outside`),L(`낮은 몸쪽`,`Low inside`),L(`낮은 가운데`,`Low middle`),L(`낮은 바깥쪽`,`Low outside`)];return(0,V.jsxDEV)(ml,{role:`group`,"aria-label":L(`코스`,`Location`),children:[(0,V.jsxDEV)(`span`,{},void 0,!1,{fileName:Y,lineNumber:676,columnNumber:7},this),n(9,L(`높은 볼`,`High ball`)),(0,V.jsxDEV)(`span`,{},void 0,!1,{fileName:Y,lineNumber:678,columnNumber:7},this),n(11,L(`몸쪽 볼`,`Inside ball`)),(0,V.jsxDEV)(`div`,{className:`zone`,children:r.map((e,t)=>n(t,e))},void 0,!1,{fileName:Y,lineNumber:680,columnNumber:7},this),n(12,L(`바깥쪽 볼`,`Outside ball`)),(0,V.jsxDEV)(`span`,{},void 0,!1,{fileName:Y,lineNumber:682,columnNumber:7},this),n(10,L(`낮은 볼`,`Low ball`)),(0,V.jsxDEV)(`span`,{},void 0,!1,{fileName:Y,lineNumber:684,columnNumber:7},this)]},void 0,!0,{fileName:Y,lineNumber:675,columnNumber:5},this)}var dl=t.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
  width: min(100%, 40rem);
  .role {
    position: absolute;
    left: 50%;
    bottom: 0.4em;
    transform: translateX(-50%);
    padding: 0.1em 0.6em;
    font-size: 0.75em;
    white-space: nowrap;
    color: ${R.text};
    background: rgba(8, 19, 41, 0.7);
  }
  .wait {
    margin: 0;
    font-size: 0.85em;
    color: ${R.sub};
  }
`,fl=t.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6em;
  width: 100%;
  padding: 0.4em 0.7em;
  font-size: 0.85em;
  background: ${R.panel};
  ${z(R.line)}
  .inn {
    color: ${R.ice};
  }
  .score {
    display: flex;
    gap: 0.8em;
    span[data-me='true'] {
      color: ${R.ice};
    }
    b {
      font-size: 1.25em;
    }
  }
  .count {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .dots {
    display: flex;
    align-items: center;
    gap: 3px;
    small {
      width: 1em;
      font-size: 0.75em;
      color: ${R.sub};
    }
    i {
      width: 7px;
      height: 7px;
      background: ${R.panelDeep};
      ${z(R.line)}
    }
  }
  .dots[data-tone='ball'] i[data-on='true'] {
    background: #5fd39a;
  }
  .dots[data-tone='strike'] i[data-on='true'] {
    background: #ffd36b;
  }
  .dots[data-tone='out'] i[data-on='true'] {
    background: #ff6b7a;
  }
  /* 주자: 다이아몬드 (2루 위, 3루 왼쪽, 1루 오른쪽) */
  .bases {
    position: relative;
    width: 34px;
    height: 26px;
    i {
      position: absolute;
      width: 9px;
      height: 9px;
      transform: rotate(45deg);
      background: ${R.panelDeep};
      ${z(R.line)}
    }
    i[data-on='true'] {
      background: #ffd36b;
    }
    .b2 {
      left: 12px;
      top: 1px;
    }
    .b3 {
      left: 2px;
      top: 12px;
    }
    .b1 {
      left: 22px;
      top: 12px;
    }
  }
`,pl=t.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
  width: 100%;
  .types {
    display: flex;
    gap: 6px;
    button {
      min-height: 38px;
      padding: 0 0.9em;
      border: 0;
      font: inherit;
      cursor: pointer;
      color: ${R.sub};
      background: ${R.panelDeep};
      ${z(R.line)}
    }
    button[aria-checked='true'] {
      color: ${R.ice};
      ${z(R.accent)}
    }
  }
  .pick {
    display: flex;
    align-items: center;
    gap: 1em;
  }
  .hint {
    margin: 0;
    font-size: 0.8em;
    color: ${R.sub};
    text-align: center;
  }
  .swings {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    width: 100%;
    button {
      min-height: 52px;
      border: 0;
      font: inherit;
      cursor: pointer;
      touch-action: manipulation;
      color: ${R.text};
      background: #15305a;
      ${z(R.accent)}
      &:active {
        background: ${R.ice};
        color: ${R.ink};
      }
    }
  }
  ${Br} {
    .types button {
      padding: 0 0.6em;
    }
  }
`,ml=t.div`
  display: grid;
  grid-template-columns: 18px auto 18px;
  grid-template-rows: 18px auto 18px;
  gap: 3px;
  align-items: stretch;
  justify-items: stretch;
  .zone {
    display: grid;
    grid-template-columns: repeat(3, 26px);
    grid-template-rows: repeat(3, 26px);
    gap: 2px;
  }
  button {
    min-width: 18px;
    min-height: 18px;
    border: 0;
    cursor: pointer;
    background: ${R.panelDeep};
    ${z(R.line)}
  }
  button[data-ball='true'] {
    background: #0d1a33;
  }
  button[aria-pressed='true'] {
    background: #ffd36b;
    ${z(`#ffffff`)}
  }
`,hl=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/games.tsx`,gl={omok:`Gomoku`,othello:`Othello`,chess:`Chess`,janggi:`Janggi`,onecard:`One Card`,battle:`Battleship`,baseball:`Baseball`},_l=e=>L(Tn[e].name,gl[e]),vl={흑:`Black`,백:`White`,초:`Cho`,한:`Han`,선공:`1st`,후공:`2nd`,홈:`Home`,원정:`Away`},yl=(e,t)=>{let n=Tn[e].sides[t];return L(n,vl[n]??n)},bl=[`omok`,`othello`,`chess`,`janggi`,`onecard`,`battle`,`baseball`],xl={easy:`쉬움`,normal:`보통`,hard:`어려움`},Sl={easy:`Easy`,normal:`Normal`,hard:`Hard`},Cl=e=>L(xl[e],Sl[e]),wl=(e,t)=>e>t?e-t:void 0,Tl={p:1,n:3,b:3,r:5,q:9,k:0},El=e=>wa(e===0?`black`:`white`),Dl=e=>{let t=Ot(e,`black`),n=Ot(e,`white`);return L(`흑 ${t} : 백 ${n}`,`Black ${t} : White ${n}`)},Ol={omok:{icon:El,Board:({game:e,playable:t,flat:n,onMove:r})=>(0,V.jsxDEV)(So,{game:e,playable:t,onPlace:r,flat:n},void 0,!1,{fileName:hl,lineNumber:143,columnNumber:7},void 0),views3d:!0,hotSeat:!0,note:()=>``,reason:e=>e.result===`draw`?L(`판이 가득 찼어요`,`Board is full`):L(`다섯 줄 완성`,`Five in a row`),cpuDelay:()=>380+Math.random()*320},othello:{icon:El,Board:({game:e,playable:t,flat:n,onMove:r})=>(0,V.jsxDEV)(Uc,{game:e,playable:t,onMove:r,flat:n},void 0,!1,{fileName:hl,lineNumber:162,columnNumber:7},void 0),views3d:!0,hotSeat:!0,note:e=>` · ${Dl(e)}`,reason:e=>Dl(e),cpuDelay:()=>300},chess:{icon:e=>qs(e===0?`w`:`b`),Board:({game:e,playable:t,me:n,hotSeat:r,flat:i,onMove:a})=>(0,V.jsxDEV)(ec,{game:e,playable:t,me:r?e.turn:n===0?`w`:`b`,onMove:a,flat:i,flip:!r&&n===1},void 0,!1,{fileName:hl,lineNumber:178,columnNumber:7},void 0),views3d:!0,hotSeat:!0,note:e=>!e.result&&A(e)?L(` · 체크!`,` · Check!`):``,reason:e=>Un(e.reason??``),took:(e,t)=>{let n=se(e),r=t===0?n.b:n.w,i=t===0?n.w:n.b,a=e=>e.reduce((e,t)=>e+Tl[t],0);return{took:r.map(e=>Js(t===0?`b`:`w`,e)),lead:wl(a(r),a(i))}},cpuDelay:()=>300},janggi:{icon:e=>Ec(e===0?`K`:`k`),Board:({game:e,playable:t,me:n,hotSeat:r,flat:i,onMove:a})=>(0,V.jsxDEV)(Nc,{game:e,playable:t,me:r?e.turn:n===0?`c`:`h`,onMove:a,flat:i,flip:!r&&n===1},void 0,!1,{fileName:hl,lineNumber:209,columnNumber:7},void 0),views3d:!0,hotSeat:!0,note:e=>{let t=e;return je(t)?L(` · 상차림`,` · Setup`):!t.result&&Le(t)?L(` · 장군!`,` · Check!`):``},reason:e=>{let t=e,n=Un(t.reason??``);return t.score?L(`${n} · 초 ${t.score[0]} : 한 ${t.score[1]}`,`${n} · Cho ${t.score[0]} : Han ${t.score[1]}`):n},took:(e,t)=>{let n=Ue(e),r=t===0?n.h:n.c,i=t===0?n.c:n.h,a=e=>e.reduce((e,t)=>e+pe[t],0);return{took:r.map(e=>Ec(t===0?e:e.toUpperCase())),lead:wl(a(r),a(i))}},cpuDelay:()=>300,extra:{label:`한수쉼`,move:le}},onecard:{icon:Qo,Board:({game:e,playable:t,me:n,onMove:r})=>(0,V.jsxDEV)(es,{game:e,playable:t,me:n,onMove:r},void 0,!1,{fileName:hl,lineNumber:253,columnNumber:7},void 0),views3d:!1,hotSeat:!1,note:()=>``,reason:e=>Un(e.reason??``),cpuDelay:()=>450},battle:{icon:Qo,Board:({game:e,playable:t,me:n,onMove:r})=>(0,V.jsxDEV)(Go,{game:e,playable:t,me:n,onMove:r},void 0,!1,{fileName:hl,lineNumber:270,columnNumber:7},void 0),views3d:!1,hotSeat:!1,note:e=>Rt(e)?L(` · 배 놓기`,` · Placing ships`):``,reason:()=>L(`배를 모두 가라앉혔어요`,`All ships sunk`),cpuDelay:()=>420},baseball:{icon:Qo,Board:({game:e,playable:t,me:n,onMove:r})=>(0,V.jsxDEV)(al,{game:e,playable:t,me:n,onMove:r},void 0,!1,{fileName:hl,lineNumber:287,columnNumber:7},void 0),views3d:!1,hotSeat:!1,note:e=>{let t=e;return t.result===null?L(` · ${t.inning+1}회 ${t.half===0?`초`:`말`} · ${t.outs}아웃`,` · ${t.half===0?`Top`:`Bot`} ${t.inning+1} · ${t.outs} out`):``},reason:e=>{let t=e;return L(`${Un(t.reason??``)} · 원정 ${t.runs[1]} : 홈 ${t.runs[0]}`,`${Un(t.reason??``)} · Away ${t.runs[1]} : Home ${t.runs[0]}`)},cpuDelay:()=>550}},kl=40,Al=30,jl=new Map;function Ml(){let e=document.createElement(`canvas`);e.width=kl,e.height=Al;let t=e.getContext(`2d`);return t.imageSmoothingEnabled=!1,[e,t]}function Nl(e,t,n,r){if(e.fillStyle=`#0a1c33`,e.fillRect(t-1,n-1,15,21),e.fillStyle=r?`#eaf6fd`:`#1b3a63`,e.fillRect(t,n,13,19),e.fillStyle=r?`#c9e5f7`:`#2c5486`,e.fillRect(t,n+16,13,3),r){e.fillStyle=`#cf2f45`;for(let[r,i,a]of[[3,6,3],[7,6,3],[3,7,7],[4,8,5],[5,9,3],[6,10,1]])e.fillRect(t+r,n+i,a,1);e.fillRect(t+2,n+2,1,2)}else{e.fillStyle=`#bfe8ff`;for(let[r,i]of[[6,5],[4,8],[8,8],[6,8],[6,11]])e.fillRect(t+r,n+i,1,1)}}function Pl(e,t){let n=`${e}${e===`janggi`?t:``}`,r=jl.get(n);if(r)return r;let[i,a]=Ml();if(e===`omok`)a.drawImage(ka(`black`,17,.62),3,9),a.drawImage(ka(`white`,17,.62),19,5);else if(e===`othello`){let e=ka(`black`,13,.7),t=ka(`white`,13,.7);a.drawImage(t,7,4),a.drawImage(e,20,4),a.drawImage(e,7,15),a.drawImage(t,20,15)}else if(e===`baseball`){for(let e=0;e<22;e++)a.fillStyle=e>14?`#c48e5c`:`#9a6a40`,a.fillRect(6+e,25-e,3,3);a.fillStyle=`#0b2440`,a.beginPath(),a.arc(28,19,7.5,0,Math.PI*2),a.fill(),a.fillStyle=`#f4fbff`,a.beginPath(),a.arc(28,19,6.5,0,Math.PI*2),a.fill(),a.fillStyle=`#e04050`;for(let[e,t]of[[24,15],[23,18],[24,21],[32,15],[33,18],[32,21]])a.fillRect(e,t,1,1)}else if(e===`battle`){for(let e=0;e<4;e++)for(let t=0;t<6;t++)a.fillStyle=`#18406b`,a.fillRect(3+t*6,4+e*6,5,5);for(let e=1;e<5;e++)a.fillStyle=`#e8f4fc`,a.fillRect(3+e*6,10,5,5),a.fillStyle=`#9cc3df`,a.fillRect(3+e*6,14,5,1);a.fillStyle=`#c8323c`,a.fillRect(21,10,5,5),a.fillStyle=`#ffe0e4`,a.fillRect(23,12,1,1),a.fillStyle=`#ffffff`,a.fillRect(29,24,1,1)}else if(e===`chess`){let e=Ns(`b`,`q`,16),t=Ns(`w`,`k`,18);a.drawImage(e,22,Al-e.height-1),a.drawImage(t,4,Al-t.height)}else if(e===`janggi`){let e=Cc(`k`,17,.8),t=Cc(`K`,19,.8);a.drawImage(e,21,2),a.drawImage(t,2,Al-t.height)}else Nl(a,6,5,!1),Nl(a,20,8,!0);let o=i.toDataURL();return(e!==`janggi`||t)&&jl.set(n,o),o}var Fl=[],Il=!1;function Ll(e){e.key===`Escape`&&Fl.length&&(e.preventDefault(),Fl[Fl.length-1].current())}function Rl(e,t=!0){let n=(0,l.useRef)(e);n.current=e,(0,l.useEffect)(()=>{if(t)return Il||=(addEventListener(`keydown`,Ll),!0),Fl.push(n),()=>{let e=Fl.lastIndexOf(n);e>=0&&Fl.splice(e,1)}},[t])}var zl=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/icons.tsx`,Bl={close:[`#.......#`,`##.....##`,`.##...##.`,`..##.##..`,`...###...`,`..##.##..`,`.##...##.`,`##.....##`,`#.......#`],cube:[`...###...`,`.##...##.`,`#.......#`,`###...###`,`#..###..#`,`#...#...#`,`#...#...#`,`.##.#.##.`,`...###...`],flat:[`#########`,`#...#...#`,`#...#...#`,`#...#...#`,`#########`,`#...#...#`,`#...#...#`,`#...#...#`,`#########`],chat:[`.#######.`,`#.......#`,`#.#.#.#.#`,`#.......#`,`.######.#`,`......#.#`,`.......##`,`........#`,`.........`],send:[`#........`,`###......`,`#.###....`,`#...###..`,`#.....###`,`#...###..`,`#.###....`,`###......`,`#........`]};function Vl({name:e,size:t=`1.1em`}){let n=Bl[e];return(0,V.jsxDEV)(`svg`,{viewBox:`0 0 9 9`,width:t,height:t,shapeRendering:`crispEdges`,"aria-hidden":`true`,fill:`currentColor`,children:n.flatMap((e,t)=>[...e].map((e,n)=>e===`#`?(0,V.jsxDEV)(`rect`,{x:n,y:t,width:1,height:1},`${n}-${t}`,!1,{fileName:zl,lineNumber:91,columnNumber:13},this):null))},void 0,!1,{fileName:zl,lineNumber:80,columnNumber:5},this)}function Hl({icon:e,label:t,onClick:n,className:r,children:i,ref:a}){return(0,V.jsxDEV)(Ul,{ref:a,className:r,onClick:n,"aria-label":t,title:t,children:[(0,V.jsxDEV)(Vl,{name:e},void 0,!1,{fileName:zl,lineNumber:124,columnNumber:7},this),i]},void 0,!0,{fileName:zl,lineNumber:117,columnNumber:5},this)}var Ul=t(B)`
  min-width: 2.6em;
  padding: 0 0.6em;
`,Wl=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/Rules.tsx`,Gl=new Map,Kl=(e,t)=>{let n=Gl.get(e+t);return n||Gl.set(e+t,n=Ns(e,t,28).toDataURL()),n},ql=(e,t)=>({icons:()=>[Kl(`w`,e),Kl(`b`,e)],text:t}),Jl=(e,t)=>({icons:()=>[Ec(e.toUpperCase()),Ec(e)],text:t}),Yl=e=>{let t=_l(e);switch(e){case`omok`:return{title:t,items:[L(`흑이 먼저, 번갈아 한 수씩 교차점에 돌을 둬요.`,`Black goes first; players take turns placing a stone on an intersection.`),L(`가로·세로·대각선으로 내 돌 다섯 개를 잇달아 놓으면 이겨요.`,`Get five of your stones in a row — horizontally, vertically or diagonally — to win.`),L(`여섯 개 이상 이어져도 이겨요 (금수 없는 자유 규칙).`,`Six or more in a row also wins (free-style, no forbidden moves).`),L(`판이 다 차도 다섯이 없으면 비겨요.`,`If the board fills up with no five in a row, it is a draw.`)]};case`chess`:return{title:t,items:[L(`백이 먼저, 번갈아 기물 하나씩 움직여요.`,`White goes first; players take turns moving one piece.`),ql(`k`,L(`킹: 모든 방향으로 한 칸.`,`King: one square in any direction.`)),ql(`q`,L(`퀸: 가로·세로·대각선으로 막힘 없이 몇 칸이든.`,`Queen: any number of squares straight or diagonally, if unblocked.`)),ql(`r`,L(`룩: 가로·세로로 몇 칸이든.`,`Rook: any number of squares horizontally or vertically.`)),ql(`b`,L(`비숍: 대각선으로 몇 칸이든.`,`Bishop: any number of squares diagonally.`)),ql(`n`,L(`나이트: L자 (두 칸 + 옆 한 칸), 다른 말을 넘어가요.`,`Knight: an L-shape (two squares + one sideways); jumps over pieces.`)),ql(`p`,L(`폰: 앞으로 한 칸 (처음엔 두 칸까지), 잡을 때는 대각선 앞으로. 끝 줄에 닿으면 승진.`,`Pawn: one square forward (two on its first move), captures diagonally forward. Promotes on reaching the last rank.`)),L(`캐슬링·앙파상도 돼요.`,`Castling and en passant are allowed.`),L(`킹이 잡힐 상황 (체크)에서 피할 수 없으면 체크메이트로 져요.`,`If your king is in check and cannot escape, it is checkmate and you lose.`),L(`스테일메이트 · 50수 · 같은 판 세 번 · 기물 부족이면 비겨요.`,`Stalemate, the 50-move rule, threefold repetition or insufficient material is a draw.`)]};case`othello`:return{title:t,items:[L(`흑이 먼저, 번갈아 한 칸씩 돌을 둬요. 가운데 네 돌에서 시작해요.`,`Black goes first; players take turns placing one disc. The game starts with four discs in the center.`),L(`상대 돌을 내 돌 사이에 (가로·세로·대각선) 끼우게 두면, 끼인 돌이 모두 내 돌로 뒤집혀요.`,`Trap opponent discs between yours (in any line) and all trapped discs flip to your color.`),L(`뒤집을 수 있는 칸에만 둘 수 있어요 (판에 작은 점으로 보여요).`,`You may only play where you flip something (shown as small dots on the board).`),L(`둘 곳이 없으면 저절로 차례가 넘어가요.`,`If you have no legal move, your turn passes automatically.`),L(`둘 다 둘 곳이 없으면 끝, 돌이 많은 쪽이 이겨요. 귀퉁이를 잡으면 절대 뒤집히지 않아요.`,`When neither side can move, the game ends and the one with more discs wins. Corner discs can never be flipped.`)]};case`baseball`:return{title:t,items:[L(`투수와 타자의 승부만 하는 1회 야구예요 (수비·주루 없음). 홈이 먼저 던지고, 원정이 먼저 쳐요.`,`Pitcher vs batter only, one inning (no fielding or running). Home pitches first, Away bats first.`),L(`투수: 구종 (직구 · 커브 · 슬라이더)과 코스 (존 9칸 또는 바깥 볼 4곳)를 골라 던져요.`,`Pitcher: pick a pitch (Fastball · Curve · Slider) and a location (9 zone cells or 4 balls outside).`),L(`직구는 빠르고 곧게, 커브는 느리게 떠올랐다 떨어지고, 슬라이더는 늦게 옆으로 휘어요.`,`Fastballs are quick and straight, curves float then drop, sliders break sideways late.`),L(`타자: 공이 존에 닿는 순간 위·가운데·아래 중 노릴 높이를 눌러 쳐요. 안 누르면 지켜봐요.`,`Batter: tap high, middle or low as the ball reaches the zone. Do nothing to take the pitch.`),L(`타이밍과 높이가 잘 맞을수록 장타·홈런, 빗나가면 파울·아웃·헛스윙. 볼을 치면 잘 맞기 어려워요.`,`Better timing and height means extra bases and homers; off means fouls, outs or whiffs. Swinging at balls is weaker.`),L(`안 친 공: 존 안은 스트라이크, 밖은 볼. 4볼 볼넷, 3스트라이크 삼진, 2스트라이크 뒤 파울은 그대로.`,`Taken pitches: in the zone is a strike, outside a ball. 4 balls walk, 3 strikes out, fouls with 2 strikes do nothing.`),L(`안타 종류만큼 주자가 진루해요. 3아웃이면 공수 교대, 한 공격 10점이면 그 공격은 끝 (콜드).`,`Runners advance by the hit. 3 outs switch sides; 10 runs in a half ends it (mercy rule).`),L(`1회 말에 홈이 앞서면 바로 끝 (끝내기). 같으면 3회까지 연장, 그래도 같으면 무승부.`,`Home wins as soon as it leads in the bottom (walk-off). Ties go to extras up to 3 innings, then a draw.`)]};case`battle`:return{title:t,items:[L(`10×10 바다에 배 다섯 척 (5·4·3·3·2칸)을 놓아요. [다시 섞기]로 마음에 드는 배치를 고른 뒤 확정해요.`,`Place five ships (5, 4, 3, 3, 2 cells) on a 10×10 sea. Use [Shuffle] until you like the layout, then confirm.`),L(`번갈아 상대 바다의 한 칸을 쏴요. 맞으면 붉은 얼음, 빗나가면 눈송이가 남아요.`,`Take turns firing at one cell of the enemy sea. A hit leaves red ice; a miss leaves a snowflake.`),L(`배의 모든 칸이 맞으면 가라앉아요 (격침). 배끼리는 서로 닿지 않게 놓여요.`,`A ship sinks when every cell is hit. Ships never touch each other.`),L(`상대 배를 먼저 모두 가라앉히면 이겨요.`,`Sink all enemy ships first to win.`),L(`온라인에서는 배치를 두 쪽이 같이 알아야 해서, 마음먹으면 상대 배치를 볼 수 있어요 (친구끼리 즐기는 용).`,`Online, both sides must share the layouts, so a determined player could peek at yours (meant for playing with friends).`)]};case`onecard`:return{title:t,items:[L(`카드 54장 (조커 2장 포함), 7장씩 나누고 한 장을 뒤집어 시작해요.`,`54 cards (2 jokers). Each player gets 7, and one card is turned up to start.`),L(`바닥 카드와 무늬나 숫자가 같은 카드를 내요. 조커는 언제나 낼 수 있어요.`,`Play a card matching the top card in suit or rank. Jokers can be played anytime.`),L(`낼 카드가 없거나 내기 싫으면 [카드 받기]로 한 장 받고 차례가 넘어가요.`,`If you can't or don't want to play, [Draw card] and your turn ends.`),L(`공격: 2 = +2, A = +3 (♠A = +5), 흑백 조커 = +5, 컬러 조커 = +7. 공격을 받으면 공격 카드로 맞받거나 쌓인 만큼 받아요.`,`Attacks: 2 = +2, A = +3 (♠A = +5), black joker = +5, color joker = +7. When attacked, counter with an attack card or draw the stacked total.`),L(`7: 무늬 바꾸기 · J·Q·K: 한 번 더 내기 · 조커 다음에는 아무 카드나.`,`7: change suit · J/Q/K: play again · after a joker, any card.`),L(`먼저 다 내면 이겨요. 20장을 넘게 들면 파산으로 져요.`,`Empty your hand first to win. Holding more than 20 cards means bust and you lose.`),L(`온라인에서는 섞은 순서를 두 쪽이 같이 알아야 해서, 마음먹으면 상대 패를 볼 수 있어요 (친구끼리 즐기는 용).`,`Online, both sides must share the shuffle order, so a determined player could peek at your hand (meant for playing with friends).`)]};case`janggi`:return{title:t,items:[L(`처음에 초 → 한 순서로 상차림 (마·상 자리)을 골라요. 그다음 초가 먼저 둬요.`,`First Cho, then Han picks a setup (Horse/Elephant positions). Then Cho moves first.`),Jl(`k`,L(`궁 (楚·漢): 궁성 안에서 줄을 따라 한 칸 (궁성 대각선 포함).`,`General (楚·漢): one step along the lines inside the palace (palace diagonals included).`)),Jl(`a`,L(`사 (士): 궁과 같이 궁성 안에서 한 칸.`,`Guard (士): one step inside the palace, like the General.`)),Jl(`r`,L(`차 (車): 가로·세로로 막힘 없이 몇 칸이든, 궁성 안에서는 대각선 줄로도.`,`Chariot (車): any distance straight if unblocked; also along diagonals in the palace.`)),Jl(`c`,L(`포 (包): 꼭 하나를 넘어서 움직여요. 포는 넘지도 잡지도 못해요.`,`Cannon (包): must jump exactly one piece to move. It cannot jump over or capture a Cannon.`)),Jl(`h`,L(`마 (馬): 한 칸 곧게 + 한 칸 대각선. 가는 길 (멱)이 막히면 못 가요.`,`Horse (馬): one step straight + one diagonal. Blocked if the path is occupied.`)),Jl(`e`,L(`상 (象): 한 칸 곧게 + 두 칸 대각선. 멱 두 곳 중 하나라도 막히면 못 가요.`,`Elephant (象): one step straight + two diagonal. Blocked if either point on the path is occupied.`)),Jl(`p`,L(`졸·병 (卒·兵): 앞이나 옆으로 한 칸 (뒤로는 못 감), 상대 궁성 안에서는 대각선 앞으로도.`,`Soldier (卒·兵): one step forward or sideways (never back); also diagonally forward inside the enemy palace.`)),L(`장군을 피할 수 없으면 외통으로 져요. 장군이 아닐 때는 한수쉼을 할 수 있어요.`,`If you can't escape check, it's checkmate and you lose. When not in check, you may pass.`),L(`두 궁이 사이에 아무것도 없이 마주 보면 (빅장) 비겨요.`,`If the two Generals face each other with nothing between (bikjang), it is a draw.`),L(`같은 판 세 번 · 200수 · 둘 다 잇달아 쉼이면 남은 기물 점수로 가려요 (차 13 · 포 7 · 마 5 · 상 3 · 사 3 · 졸 2, 한은 덤 1.5).`,`Threefold repetition, 200 moves or both passing in a row is decided by remaining material (Chariot 13 · Cannon 7 · Horse 5 · Elephant 3 · Guard 3 · Soldier 2; Han gets +1.5).`)]}}};function Xl({kind:e,onClose:t}){let n=(0,l.useRef)(null),r=(0,l.useRef)(t);r.current=t,(0,l.useEffect)(()=>n.current?.focus(),[]),Rl(()=>r.current());let[,i]=(0,l.useState)(0);(0,l.useEffect)(()=>gc(()=>i(e=>e+1)),[]);let a=Yl(e);return(0,V.jsxDEV)(Zl,{onClick:t,children:(0,V.jsxDEV)(`div`,{className:`card`,role:`dialog`,"aria-modal":`true`,"aria-label":L(`${a.title} 규칙`,`${a.title} rules`),onClick:e=>e.stopPropagation(),children:[(0,V.jsxDEV)(`header`,{children:[(0,V.jsxDEV)(`h2`,{children:L(`${a.title} 규칙`,`${a.title} rules`)},void 0,!1,{fileName:Wl,lineNumber:345,columnNumber:11},this),(0,V.jsxDEV)(Hl,{ref:n,icon:`close`,label:L(`닫기`,`Close`),onClick:t},void 0,!1,{fileName:Wl,lineNumber:346,columnNumber:11},this)]},void 0,!0,{fileName:Wl,lineNumber:344,columnNumber:9},this),(0,V.jsxDEV)(`ul`,{children:a.items.map(e=>typeof e==`string`?(0,V.jsxDEV)(`li`,{children:e},e,!1,{fileName:Wl,lineNumber:356,columnNumber:15},this):(0,V.jsxDEV)(`li`,{className:`piece`,children:[(0,V.jsxDEV)(`span`,{className:`icons`,children:e.icons().map((e,t)=>(0,V.jsxDEV)(`img`,{src:e,alt:``},t,!1,{fileName:Wl,lineNumber:361,columnNumber:21},this))},void 0,!1,{fileName:Wl,lineNumber:359,columnNumber:17},this),(0,V.jsxDEV)(`span`,{children:e.text},void 0,!1,{fileName:Wl,lineNumber:364,columnNumber:17},this)]},e.text,!0,{fileName:Wl,lineNumber:358,columnNumber:15},this))},void 0,!1,{fileName:Wl,lineNumber:353,columnNumber:9},this)]},void 0,!0,{fileName:Wl,lineNumber:337,columnNumber:7},this)},void 0,!1,{fileName:Wl,lineNumber:336,columnNumber:5},this)}var Zl=t.div`
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1em;
  background: rgba(4, 8, 18, 0.6);

  .card {
    display: flex;
    flex-direction: column;
    gap: 0.8em;
    width: min(30rem, 100%);
    max-height: 85vh;
    overflow-y: auto;
    padding: 1.1em 1.2em 1em;
    background: ${R.panel};
    ${z(R.lineStrong,`#040a16`)}
  }
  h2 {
    margin: 0;
    font-size: 1.1em;
    color: ${R.ice};
  }
  li.piece {
    display: flex;
    align-items: center;
    gap: 0.6em;
    list-style: none;
    margin-left: -1.1em;
  }
  .icons {
    display: flex;
    flex: none;
    gap: 2px;
    min-width: 4.4em;
    img {
      height: 1.9em;
      width: auto;
      image-rendering: pixelated;
    }
  }
  ul {
    margin: 0;
    padding-left: 1.1em;
    display: flex;
    flex-direction: column;
    gap: 0.45em;
    font-size: 0.88em;
    line-height: 1.55;
    color: ${R.text};
    @media (min-width: 700px) {
      font-size: 0.95em;
    }
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6em;
    > button {
      margin: 0;
    }
  }
`,Ql=`ice-board/music`,$l=`ice-board/musicVol`,eu=e=>{try{return localStorage.getItem(e)}catch{return null}},tu=(e,t)=>{try{localStorage.setItem(e,t)}catch{}},nu=()=>eu(Ql)===`1`,ru=()=>{let e=Number(eu($l));return Number.isFinite(e)&&e>0&&e<=1?e:.5},iu=1,au=[[38,[62,66,69,73]],[35,[62,66,69,73]],[31,[59,62,66,69]],[33,[61,64,69,71]],[30,[61,64,66,69]],[35,[62,66,69,71]],[28,[62,66,67,71]],[33,[62,64,67,69]]],ou=[69,71,73,74,76,78,79,81,83,85,86],su=e=>440*2**((e-69)/12),cu=new class{ctx=null;master=null;wet=null;dry=null;timer;next=0;beat=0;melody=76;seed=1;volume=ru();on=!1;rnd(){return this.seed=this.seed*16807%0x7fffffff,this.seed/0x7fffffff}setup(e){if(this.ctx&&!e)return this.ctx;let t=window.AudioContext??window.webkitAudioContext,n=e??new t,r=n.createGain();r.gain.value=0;let i=n.createBiquadFilter();i.type=`lowpass`,i.frequency.value=5200;let a=n.createConvolver(),o=Math.floor(n.sampleRate*2.8),s=n.createBuffer(2,o,n.sampleRate);for(let e=0;e<2;e++){let t=s.getChannelData(e);for(let e=0;e<o;e++)t[e]=(Math.random()*2-1)*(1-e/o)**3}a.buffer=s;let c=n.createGain();return c.gain.value=.42,a.connect(c).connect(i),i.connect(r).connect(n.destination),this.ctx=n,this.master=r,this.wet=a,this.dry=i,e||document.addEventListener(`visibilitychange`,this.onVisible),n}render(e,t=7){let n=new OfflineAudioContext(2,Math.floor(44100*e),44100);for(this.setup(n),this.master.gain.value=this.volume*.55,this.seed=t,this.beat=0,this.next=.1;this.next<e-1;this.next+=iu)this.playBeat(this.next);return n.startRendering()}onVisible=()=>{if(!this.ctx||!this.on)return;let e=this.ctx;document.visibilityState===`hidden`?e.suspend():e.resume()};note(e,t,n,r){let i=this.ctx,a=i.createGain();a.gain.setValueAtTime(1e-4,t),a.gain.exponentialRampToValueAtTime(r,t+.008),a.gain.exponentialRampToValueAtTime(r*.35,t+.25),a.gain.exponentialRampToValueAtTime(1e-4,t+n),a.connect(this.dry),a.connect(this.wet);let o=[[1,1,`sine`,n],[2,.28,`sine`,n*.7],[3,.08,`triangle`,n*.45],[6.02,.035,`sine`,.35]];for(let[n,r,s,c]of o){let o=i.createOscillator(),l=i.createGain();o.type=s,o.frequency.value=su(e)*n,l.gain.setValueAtTime(r,t),l.gain.exponentialRampToValueAtTime(1e-4,t+c),o.connect(l).connect(a),o.start(t),o.stop(t+c+.05)}}playBeat(e){let t=Math.floor(this.beat/3)%au.length,n=this.beat%3,[r,i]=au[t];if(n===0)this.note(r,e,3.2,.32),this.note(r+12,e,2.6,.12);else{let[t,r]=n===1?[i[0],i[1]]:[i[2],i[3]];this.note(t,e,1.8,.1),this.note(r,e+.015,1.8,.09)}if(n===0?this.rnd()<.85:this.rnd()<.35){let t=i.map(e=>e+12).filter(e=>e>=69&&e<=86),r;if(this.rnd()<.7&&t.length)t.sort((e,t)=>Math.abs(e-this.melody)-Math.abs(t-this.melody)),r=t[Math.floor(this.rnd()*Math.min(2,t.length))];else{let e=ou.indexOf(ou.reduce((e,t)=>Math.abs(t-this.melody)<Math.abs(e-this.melody)?t:e)),t=this.rnd()<.5?-1:1;r=ou[Math.min(ou.length-1,Math.max(0,e+t))]}this.melody=r,this.note(r,e+.02,n===0?3:2,.2),this.rnd()<.12&&this.note(r+12,e+iu*.5,1.6,.06)}this.beat++}tick=()=>{let e=this.ctx;if(e)for(;this.next<e.currentTime+.6;)this.playBeat(this.next),this.next+=iu};start(){this.on=!0;let e=this.setup();e.resume(),this.seed=1+Math.floor(Math.random()*1e5),this.next=e.currentTime+.15,this.beat=0,clearInterval(this.timer),this.timer=setInterval(this.tick,120),this.tick();let t=this.master.gain;t.cancelScheduledValues(e.currentTime),t.setValueAtTime(t.value,e.currentTime),t.linearRampToValueAtTime(this.volume*.55,e.currentTime+1.5)}stop(){this.on=!1;let e=this.ctx;if(!e)return;let t=this.master.gain;t.cancelScheduledValues(e.currentTime),t.setValueAtTime(t.value,e.currentTime),t.linearRampToValueAtTime(0,e.currentTime+.6),clearInterval(this.timer),setTimeout(()=>!this.on&&void e.suspend(),700)}setVolume(e){this.volume=e;let t=this.ctx;t&&this.on&&this.master.gain.linearRampToValueAtTime(e*.55,t.currentTime+.2)}};function lu(e){tu(Ql,e?`1`:`0`),e?cu.start():cu.stop()}function uu(e){tu($l,String(e)),cu.setVolume(e)}function du(){if(!nu()||typeof window>`u`)return;let e=()=>{removeEventListener(`pointerdown`,e),removeEventListener(`keydown`,e),nu()&&!cu.on&&cu.start()};addEventListener(`pointerdown`,e),addEventListener(`keydown`,e)}var X=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/Settings.tsx`;function fu({name:e,onName:t,onClose:n}){let[r,i]=(0,l.useState)(Fi),[a,o]=(0,l.useState)(nu),[s,c]=(0,l.useState)(ru),u=typeof navigator<`u`&&`vibrate`in navigator,d=(0,l.useRef)(null),f=Vn(),p=(0,l.useRef)(n);return p.current=n,(0,l.useEffect)(()=>d.current?.focus(),[]),Rl(()=>p.current()),(0,V.jsxDEV)(pu,{onClick:n,children:(0,V.jsxDEV)(`div`,{className:`card`,role:`dialog`,"aria-modal":`true`,"aria-label":L(`설정`,`Settings`),onClick:e=>e.stopPropagation(),children:[(0,V.jsxDEV)(`header`,{children:[(0,V.jsxDEV)(`h2`,{children:L(`설정`,`Settings`)},void 0,!1,{fileName:X,lineNumber:45,columnNumber:11},this),(0,V.jsxDEV)(Hl,{icon:`close`,label:L(`닫기`,`Close`),onClick:n,ref:d},void 0,!1,{fileName:X,lineNumber:46,columnNumber:11},this)]},void 0,!0,{fileName:X,lineNumber:44,columnNumber:9},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[(0,V.jsxDEV)(`span`,{children:L(`언어`,`Language`)},void 0,!1,{fileName:X,lineNumber:54,columnNumber:11},this),(0,V.jsxDEV)(`div`,{className:`seg`,role:`radiogroup`,"aria-label":`Language`,children:[[`ko`,`한국어`],[`en`,`English`]].map(([e,t])=>(0,V.jsxDEV)(`button`,{role:`radio`,"aria-checked":f===e,onClick:()=>Bn(e),children:t},e,!1,{fileName:X,lineNumber:62,columnNumber:15},this))},void 0,!1,{fileName:X,lineNumber:55,columnNumber:11},this)]},void 0,!0,{fileName:X,lineNumber:53,columnNumber:9},this),t&&(0,V.jsxDEV)(`label`,{className:`row`,children:[(0,V.jsxDEV)(`span`,{children:L(`온라인 이름`,`Online name`)},void 0,!1,{fileName:X,lineNumber:75,columnNumber:13},this),(0,V.jsxDEV)(`input`,{value:e??``,maxLength:16,placeholder:L(`이름`,`Name`),onChange:e=>t(e.target.value)},void 0,!1,{fileName:X,lineNumber:76,columnNumber:13},this)]},void 0,!0,{fileName:X,lineNumber:74,columnNumber:11},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[(0,V.jsxDEV)(`span`,{children:L(`배경 음악`,`Music`)},void 0,!1,{fileName:X,lineNumber:85,columnNumber:11},this),(0,V.jsxDEV)(`button`,{className:`switch`,role:`switch`,"aria-checked":a,onClick:()=>{lu(!a),o(!a)},children:[(0,V.jsxDEV)(`i`,{className:`track`,"aria-hidden":`true`,children:(0,V.jsxDEV)(`i`,{className:`knob`},void 0,!1,{fileName:X,lineNumber:96,columnNumber:15},this)},void 0,!1,{fileName:X,lineNumber:95,columnNumber:13},this),a?L(`켜짐`,`On`):L(`꺼짐`,`Off`)]},void 0,!0,{fileName:X,lineNumber:86,columnNumber:11},this),a&&(0,V.jsxDEV)(`input`,{className:`vol`,type:`range`,min:.05,max:1,step:.05,value:s,"aria-label":L(`음악 크기`,`Music volume`),onChange:e=>{let t=Number(e.target.value);c(t),uu(t)}},void 0,!1,{fileName:X,lineNumber:101,columnNumber:13},this)]},void 0,!0,{fileName:X,lineNumber:84,columnNumber:9},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[(0,V.jsxDEV)(`span`,{children:L(`진동`,`Vibration`)},void 0,!1,{fileName:X,lineNumber:118,columnNumber:11},this),u?(0,V.jsxDEV)(`button`,{className:`switch`,role:`switch`,"aria-checked":r,onClick:()=>{Ii(!r),i(!r)},children:[(0,V.jsxDEV)(`i`,{className:`track`,"aria-hidden":`true`,children:(0,V.jsxDEV)(`i`,{className:`knob`},void 0,!1,{fileName:X,lineNumber:130,columnNumber:17},this)},void 0,!1,{fileName:X,lineNumber:129,columnNumber:15},this),r?L(`켜짐`,`On`):L(`꺼짐`,`Off`)]},void 0,!0,{fileName:X,lineNumber:120,columnNumber:13},this):(0,V.jsxDEV)(`small`,{children:L(`이 기기는 진동을 지원하지 않아요`,`This device doesn't support vibration`)},void 0,!1,{fileName:X,lineNumber:135,columnNumber:13},this)]},void 0,!0,{fileName:X,lineNumber:117,columnNumber:9},this)]},void 0,!0,{fileName:X,lineNumber:37,columnNumber:7},this)},void 0,!1,{fileName:X,lineNumber:36,columnNumber:5},this)}var pu=t.div`
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1em;
  background: rgba(4, 8, 18, 0.6);

  .card {
    display: flex;
    flex-direction: column;
    gap: 1em;
    width: min(22rem, 100%);
    padding: 1.1em 1.2em 1em;
    background: ${R.panel};
    ${z(R.lineStrong,`#040a16`)}
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  /* 언어: 둘 중 하나 */
  .seg {
    display: flex;
    gap: 4px;
    button {
      min-height: 36px;
      padding: 0 0.8em;
      border: 0;
      font: inherit;
      cursor: pointer;
      color: ${R.sub};
      background: ${R.panelDeep};
      ${z(R.line)}
    }
    button[aria-checked='true'] {
      color: ${R.ice};
      ${z(R.accent)}
    }
  }
  h2 {
    margin: 0;
    font-size: 1.1em;
    color: ${R.ice};
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.8em;
    font-size: 0.9em;
    color: ${R.sub};
    > span {
      min-width: 5.5em;
    }
  }
  input {
    flex: 1;
    min-width: 0;
    padding: 0.5em 0.7em;
    border: 0;
    font: inherit;
    color: ${R.text};
    background: ${R.panelDeep};
    ${z(R.line)}
  }
  /* 켜고 끄는 단추: 칸 안 네모가 오른쪽 (켜짐)·왼쪽 (꺼짐) */
  /* 음악 크기: 도트 막대 */
  .vol {
    flex: 1;
    min-width: 0;
    accent-color: ${R.accent};
  }
  .switch {
    display: inline-flex;
    align-items: center;
    gap: 0.6em;
    min-height: 44px;
    padding: 0 0.2em;
    border: 0;
    font: inherit;
    cursor: pointer;
    color: ${R.sub};
    background: none;
  }
  .track {
    position: relative;
    width: 2.8em;
    height: 1.4em;
    background: ${R.panelDeep};
    ${z(R.line)}
  }
  .knob {
    position: absolute;
    top: 0.2em;
    left: 0.2em;
    width: 1em;
    height: 1em;
    background: ${R.faint};
    transition: left 0.12s steps(3);
  }
  .switch[aria-checked='true'] {
    color: ${R.ice};
    .track {
      background: #15305a;
      ${z(R.accent)}
    }
    .knob {
      left: 1.6em;
      background: ${R.ice};
    }
  }
  small {
    color: ${R.faint};
  }
`,Z=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/Home.tsx`;function mu({name:e,onName:t,level:n,onLevel:r,side:i,onSide:a,kind:o,onKind:s,onPick:c,onResume:u}){let[d,f]=(0,l.useState)(!1),[p,m]=(0,l.useState)(!1),[h,g]=(0,l.useState)(hc);(0,l.useEffect)(()=>gc(()=>g(!0)),[]);let _=(0,l.useMemo)(()=>{let e=zi();return e&&Tn[e.kind].winner(e.game)===null&&e.game.moves.length>0?e:null},[]),v=(0,l.useMemo)(()=>{let e=Vi();return e&&!ti(e)?e:null},[]);return(0,V.jsxDEV)(vu,{children:[(0,V.jsxDEV)(`header`,{children:[(0,V.jsxDEV)(`h1`,{children:`ICE BOARD`},void 0,!1,{fileName:Z,lineNumber:70,columnNumber:9},this),(0,V.jsxDEV)(`div`,{className:`tools`,children:[(0,V.jsxDEV)(B,{onClick:()=>f(!0),children:L(`규칙`,`Rules`)},void 0,!1,{fileName:Z,lineNumber:72,columnNumber:11},this),(0,V.jsxDEV)(B,{onClick:()=>m(!0),children:L(`설정`,`Settings`)},void 0,!1,{fileName:Z,lineNumber:73,columnNumber:11},this)]},void 0,!0,{fileName:Z,lineNumber:71,columnNumber:9},this)]},void 0,!0,{fileName:Z,lineNumber:69,columnNumber:7},this),(_||v)&&(0,V.jsxDEV)(`section`,{className:`resume`,"aria-label":L(`이어하기`,`Continue`),children:[_&&(0,V.jsxDEV)(B,{$tone:`ice`,onClick:()=>u({t:`ai`,save:_}),children:[L(`이어하기`,`Continue`),` · `,_l(_.kind),` (`,L(`컴퓨터`,`CPU`),` `,gu(_.level),`)`]},void 0,!0,{fileName:Z,lineNumber:82,columnNumber:13},this),v&&v.kind&&(0,V.jsxDEV)(B,{onClick:()=>u({t:`online`,session:v}),children:[L(`다시 연결`,`Reconnect`),` · `,_l(v.kind),` `,L(`온라인`,`online`),v.peerName?` (${v.peerName})`:``]},void 0,!0,{fileName:Z,lineNumber:91,columnNumber:13},this)]},void 0,!0,{fileName:Z,lineNumber:80,columnNumber:9},this),(0,V.jsxDEV)(`h2`,{className:`label`,children:L(`게임`,`Game`)},void 0,!1,{fileName:Z,lineNumber:102,columnNumber:7},this),(0,V.jsxDEV)(`section`,{className:`games`,role:`radiogroup`,"aria-label":L(`게임`,`Game`),children:bl.map(e=>(0,V.jsxDEV)(`button`,{className:`game`,role:`radio`,"aria-checked":e===o,"data-on":e===o,onClick:()=>s(e),children:[(0,V.jsxDEV)(`img`,{src:Pl(e,h),alt:``},void 0,!1,{fileName:Z,lineNumber:117,columnNumber:13},this),(0,V.jsxDEV)(`b`,{children:_l(e)},void 0,!1,{fileName:Z,lineNumber:118,columnNumber:13},this)]},e,!0,{fileName:Z,lineNumber:109,columnNumber:11},this))},void 0,!1,{fileName:Z,lineNumber:103,columnNumber:7},this),(0,V.jsxDEV)(`h2`,{className:`label`,children:L(`누구와 둘까요`,`Who to play with`)},void 0,!1,{fileName:Z,lineNumber:123,columnNumber:7},this),(0,V.jsxDEV)(`section`,{className:`modes`,"aria-label":L(`${_l(o)} 시작`,`Start ${_l(o)}`),children:[(0,V.jsxDEV)(`div`,{className:`cpu`,children:[(0,V.jsxDEV)(B,{$tone:`ice`,onClick:()=>c(`ai`),children:L(`컴퓨터와 하기`,`Play vs computer`)},void 0,!1,{fileName:Z,lineNumber:129,columnNumber:11},this),(0,V.jsxDEV)(_u,{label:L(`난이도`,`Level`),value:n,options:Object.keys(xl).map(e=>[e,gu(e)]),onPick:r},void 0,!1,{fileName:Z,lineNumber:132,columnNumber:11},this),(0,V.jsxDEV)(_u,{label:L(`내 쪽`,`My side`),value:i,options:[[0,o===`baseball`?L(`홈 (먼저 던짐)`,`Home (pitch first)`):Tn[o].sides[0]===`선공`?yl(o,0):L(`${yl(o,0)} (선공)`,`${yl(o,0)} (1st)`)],[1,o===`baseball`?L(`원정 (먼저 침)`,`Away (bat first)`):yl(o,1)],[`random`,L(`무작위`,`Random`)]],onPick:a},void 0,!1,{fileName:Z,lineNumber:141,columnNumber:11},this)]},void 0,!0,{fileName:Z,lineNumber:128,columnNumber:9},this),(0,V.jsxDEV)(B,{disabled:!Ol[o].hotSeat,onClick:()=>c(`local`),children:[L(`한 화면에서 둘이`,`2 players, one screen`),!Ol[o].hotSeat&&(0,V.jsxDEV)(`small`,{children:L(`(온라인에서만)`,`(online only)`)},void 0,!1,{fileName:Z,lineNumber:172,columnNumber:13},this)]},void 0,!0,{fileName:Z,lineNumber:169,columnNumber:9},this),(0,V.jsxDEV)(`div`,{className:`online`,children:[(0,V.jsxDEV)(B,{onClick:()=>c(`host`),children:L(`온라인 방 만들기`,`Create online room`)},void 0,!1,{fileName:Z,lineNumber:176,columnNumber:11},this),(0,V.jsxDEV)(B,{onClick:()=>c(`guest`),children:L(`방 들어가기`,`Join room`)},void 0,!1,{fileName:Z,lineNumber:179,columnNumber:11},this)]},void 0,!0,{fileName:Z,lineNumber:175,columnNumber:9},this)]},void 0,!0,{fileName:Z,lineNumber:124,columnNumber:7},this),(0,V.jsxDEV)(`footer`,{children:[`v`,`0.6.0`]},void 0,!0,{fileName:Z,lineNumber:185,columnNumber:7},this),d&&(0,V.jsxDEV)(Xl,{kind:o,onClose:()=>f(!1)},void 0,!1,{fileName:Z,lineNumber:186,columnNumber:17},this),p&&(0,V.jsxDEV)(fu,{name:e,onName:t,onClose:()=>m(!1)},void 0,!1,{fileName:Z,lineNumber:188,columnNumber:9},this)]},void 0,!0,{fileName:Z,lineNumber:68,columnNumber:5},this)}var hu={easy:`Easy`,normal:`Normal`,hard:`Hard`},gu=e=>L(xl[e],hu[e]);function _u({label:e,value:t,options:n,onPick:r}){return(0,V.jsxDEV)(`div`,{className:`chips`,role:`radiogroup`,"aria-label":e,children:[(0,V.jsxDEV)(`span`,{children:e},void 0,!1,{fileName:Z,lineNumber:220,columnNumber:7},this),n.map(([e,n])=>(0,V.jsxDEV)(`button`,{role:`radio`,"aria-checked":t===e,"data-on":t===e,onClick:()=>r(e),children:n},String(e),!1,{fileName:Z,lineNumber:222,columnNumber:9},this))]},void 0,!0,{fileName:Z,lineNumber:219,columnNumber:5},this)}var vu=t.main`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.9em;
  width: min(34rem, 100%);
  min-height: 100dvh;
  margin: 0 auto;
  padding: max(1.4em, env(safe-area-inset-top)) 1.2em 1.4em;

  header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 0.6em;
    margin-bottom: 0.4em;
    h1 {
      margin: 0;
      font-size: 3.2em;
      font-weight: 400;
      line-height: 1;
      color: ${R.ice};
      /* 도트 글자 그림자: 아래로 두 칸 짙은 얼음색 (얼음 덩어리처럼) */
      text-shadow:
        0 3px 0 ${R.iceDeep},
        0 6px 0 #2f6591;
    }
    .tools {
      display: flex;
      gap: 0.3em;
      font-size: 0.85em;
    }
  }
  .label {
    margin: 0.4em 0 -0.3em;
    font-size: 0.8em;
    font-weight: normal;
    color: ${R.sub};
  }

  .resume {
    display: flex;
    flex-direction: column;
    gap: 0.4em;
    > button {
      min-height: 2.8em;
    }
  }
  .games {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5em;
  }
  .game {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4em;
    padding: 0.7em 0.2em 0.6em;
    border: 0;
    font: inherit;
    cursor: pointer;
    color: ${R.sub};
    ${Hr}
    img {
      width: 80px;
      height: 60px;
      image-rendering: pixelated;
      opacity: 0.75;
    }
    b {
      font-size: 0.95em;
      font-weight: normal;
    }
  }
  .game[data-on='true'] {
    color: ${R.text};
    ${z(R.accent)}
    img {
      opacity: 1;
    }
  }

  .modes {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    > button {
      min-height: 3em;
    }
    small {
      font-size: 0.8em;
    }
  }
  /* 컴퓨터와: 시작 단추 + 난이도·내 쪽을 한 상자에 */
  .cpu {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    padding: 0.6em 0.6em 0.4em;
    ${Hr}
    > button {
      min-height: 3em;
    }
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    > span {
      min-width: 3.4em;
      font-size: 0.8em;
      color: ${R.sub};
    }
    button {
      min-height: 44px;
      padding: 0 0.9em;
      border: 0;
      font: inherit;
      font-size: 0.9em;
      cursor: pointer;
      color: ${R.sub};
      background: ${R.panelDeep};
      ${z(R.line)}
    }
    /* 고른 것: 테두리·글자만 밝게 (시작 단추처럼 칠하지 않음) */
    button[data-on='true'] {
      color: ${R.ice};
      ${z(R.accent)}
    }
  }
  .online {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5em;
    > button {
      min-height: 3em;
    }
  }

  footer {
    margin-top: 0.6em;
    text-align: right;
    font-size: 0.75em;
    color: ${R.faint};
  }

  ${Br} {
    justify-content: flex-start;
    header h1 {
      font-size: 2.4em;
    }
    .game img {
      width: 60px;
      height: 45px;
    }
  }
`,yu={p:100,n:320,b:330,r:500,q:900,k:0},bu={p:[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],n:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],b:[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],r:[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],q:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],k:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]};function xu(e){let t=0;for(let n=0;n<64;n++){let r=e.b[n];if(!r)continue;let i=f(r),a=d(r)===`w`,o=yu[i]+bu[i][a?n:(7-(n>>3))*8+(n&7)];t+=a?o:-o}return e.turn===`w`?t:-t}function Su(e,t){let n=t=>{let n=e.b[h(t)],r=g(t)*1e3;return n&&(r+=yu[f(n)]*10-yu[f(e.b[m(t)])]),r};return t.map(e=>[e,n(e)]).sort((e,t)=>t[1]-e[1]).map(([e])=>e)}function Cu(e,t,n,r,i){r.nodes++;let a=xu(e);if(a>=n||i===0)return a;a>t&&(t=a);for(let a of Su(e,P(e,!0))){let o=te(e,a),s=-Cu(e,-n,-t,r,i-1);if(N(e,a,o),s>=n)return s;s>t&&(t=s)}return t}function wu(e,t,n,r,i,a){if(!(++i.nodes&1023)&&performance.now()>i.deadline&&(i.stop=!0),i.stop)return 0;let o=P(e);if(!o.length)return A(e)?-1e5+a:0;if(e.half>=100)return 0;if(t===0)return Cu(e,n,r,i,4);let s=-1/0;for(let c of Su(e,o)){let o=te(e,c),l=-wu(e,t-1,-r,-n,i,a+1);if(N(e,c,o),i.stop)return s===-1/0?0:s;if(l>s&&(s=l),l>n&&(n=l),n>=r)break}return s}var Tu={easy:{depth:1,ms:300},normal:{depth:2,ms:600},hard:{depth:4,ms:1400}};function Eu(e,t,n=Math.random){let r={b:e.b.slice(),turn:e.turn,castle:e.castle,ep:e.ep,half:e.half},i=P(r);if(t!==`hard`)for(let e=i.length-1;e>0;e--){let t=Math.floor(n()*(e+1));[i[e],i[t]]=[i[t],i[e]]}let a=Su(r,i);if(!a.length)return-1;if(t===`easy`&&n()<.3)return a[Math.floor(n()*a.length)];let{depth:o,ms:s}=Tu[t],c={nodes:0,deadline:performance.now()+s,stop:!1},l=a[0];for(let e=1;e<=o;e++){let t=a[0],n=-1/0,i=-1/0,o=[l,...a.filter(e=>e!==l)];for(let a of o){let o=te(r,a),s=-wu(r,e-1,-1/0,-i,c,1);if(N(r,a,o),c.stop)break;s>n&&(n=s,t=a),s>i&&(i=s)}if(c.stop)break;l=t}return l}function Du(e,t,n,r){let i=9-t,a=4-Math.abs(n-4);switch(e){case`p`:return(i>=4?15+(i-4)*8:0)+(i>=7&&n>=3&&n<=5?20:0);case`h`:return a*6-(n===0||n===8?15:0)+(i>=2?10:0);case`e`:return a*4+(i>=2?6:0);case`r`:return(i>=5?15:0)+(n===4?5:0);case`c`:return(r-20)*3+(i>=1?8:0);default:return 0}}function Ou(e){let t=0;for(let n of e.b)n&&t++;let n=0;for(let r=0;r<e.b.length;r++){let i=e.b[r];if(!i)continue;let a=he(i),o=me(i)===`c`,s=o?Se(r):9-Se(r),c=pe[a]*100+Du(a,s,Ce(r),t);n+=o?c:-c}return n-=150,e.turn===`c`?n:-n}function ku(e,t){let n=t=>{let n=e.b[ye(t)];return n?pe[he(n)]*100-pe[he(e.b[ve(t)])]:0};return t.map(e=>[e,n(e)]).sort((e,t)=>t[1]-e[1]).map(([e])=>e)}function Au(e,t,n,r,i){r.nodes++;let a=Ou(e);if(a>=n||i===0)return a;a>t&&(t=a);for(let a of ku(e,Be(e,!0))){let o=Re(e,a),s=Ve(e)?0:-Au(e,-n,-t,r,i-1);if(ze(e,a,o),s>=n)return s;s>t&&(t=s)}return t}function ju(e,t,n,r,i,a){if(!(++i.nodes&1023)&&performance.now()>i.deadline&&(i.stop=!0),i.stop)return 0;let o=Be(e);if(!o.length)return Le(e)?-1e5+a:Ou(e);if(t===0)return Au(e,n,r,i,4);let s=-1/0;for(let c of ku(e,o)){let o=Re(e,c),l=Ve(e)?0:-ju(e,t-1,-r,-n,i,a+1);if(ze(e,c,o),i.stop)return s===-1/0?0:s;if(l>s&&(s=l),l>n&&(n=l),n>=r)break}return s}var Mu={easy:{depth:1,ms:300},normal:{depth:2,ms:700},hard:{depth:4,ms:1600}};function Nu(e,t,n=Math.random){if(je(e))return ce+Math.floor(n()*4);let r={b:e.b.slice(),turn:e.turn},i=Be(r);if(!i.length)return le;if(t!==`hard`)for(let e=i.length-1;e>0;e--){let t=Math.floor(n()*(e+1));[i[e],i[t]]=[i[t],i[e]]}let a=ku(r,i);if(t===`easy`&&n()<.3)return a[Math.floor(n()*a.length)];let{depth:o,ms:s}=Mu[t],c={nodes:0,deadline:performance.now()+s,stop:!1},l=a[0];for(let e=1;e<=o;e++){let t=a[0],n=-1/0,i=-1/0,o=[l,...a.filter(e=>e!==l)];for(let a of o){let o=Re(r,a),s=Ve(r)?0:-ju(r,e-1,-1/0,-i,c,1);if(ze(r,a,o),c.stop)break;s>n&&(n=s,t=a),s>i&&(i=s)}if(c.stop)break;l=t}return l}var Pu=[120,-20,20,5,5,20,-20,120,-20,-40,-5,-5,-5,-5,-40,-20,20,-5,15,3,3,15,-5,20,5,-5,3,3,3,3,-5,5,5,-5,3,3,3,3,-5,5,20,-5,15,3,3,15,-5,20,-20,-40,-5,-5,-5,-5,-40,-20,120,-20,20,5,5,20,-20,120];function Fu(e,t){let n=0,r=0,i=0,a=0;for(let o=0;o<64;o++){let s=e[o];s?s===t?(r++,a+=Pu[o]):(i++,a-=Pu[o]):n++}if(n<=12)return(r-i)*10+a/4;let o=Et(e,t).length-Et(e,Ct(t)).length;return a+o*8}var Iu=1e5;function Lu(e,t,n,r,i,a,o){if(!(++a.nodes&255)&&performance.now()>a.deadline&&(a.stop=!0),a.stop)return 0;let s=Et(e,t);if(!s.length){if(o){let n=e.filter(e=>e===t).length-e.filter(e=>e===Ct(t)).length;return n>0?Iu+n:n<0?-1e5+n:0}return-Lu(e,Ct(t),n,-i,-r,a,!0)}if(n===0)return Fu(e,t);s.sort((e,t)=>Pu[t]-Pu[e]);let c=-1/0;for(let o of s){let s=Tt(e,t,o);e[o]=t;for(let n of s)e[n]=t;let l=-Lu(e,Ct(t),n-1,-i,-r,a,!1);e[o]=null;for(let n of s)e[n]=Ct(t);if(a.stop)return c===-1/0?0:c;if(l>c&&(c=l),l>r&&(r=l),r>=i)break}return c}var Ru={easy:{depth:1,ms:200},normal:{depth:3,ms:500},hard:{depth:6,ms:900}};function zu(e,t,n=Math.random){let r=Et(e.board,e.turn);if(!r.length)return 64;if(t===`easy`&&n()<.35)return r[Math.floor(n()*r.length)];let{depth:i,ms:a}=Ru[t],o={nodes:0,deadline:performance.now()+a,stop:!1},s=e.board.slice(),c=r.slice().sort(()=>n()-.5),l=c[0];for(let t=1;t<=i;t++){let n=c[0],r=-1/0,i=-1/0;for(let a of[l,...c.filter(e=>e!==l)]){let c=Tt(s,e.turn,a);s[a]=e.turn;for(let t of c)s[t]=e.turn;let l=-Lu(s,Ct(e.turn),t-1,-1/0,-i,o,!1);s[a]=null;for(let t of c)s[t]=Ct(e.turn);if(o.stop)break;l>r&&(r=l,n=a),l>i&&(i=l)}if(o.stop)break;l=n}return l}var Bu=[0,1,12,160,3e3,1e6],Vu=Bu[5],Hu=[[1,0],[0,1],[1,1],[1,-1]];function Uu(e,t,n){let r=t%15,i=Math.floor(t/15),a=0;for(let[t,o]of Hu)for(let s=-4;s<=0;s++){let c=0,l=!1;for(let a=0;a<5;a++){let u=r+(s+a)*t,d=i+(s+a)*o;if(!qt(u,d)){l=!0;break}let f=u===r&&d===i?n:e[d*15+u];if(f===n)c++;else if(f){l=!0;break}}l||(a+=Bu[c])}return a}function Wu(e){let t=[],n=!1;for(let r=0;r<e.length;r++){if(e[r]){n=!0;continue}let i=r%15,a=Math.floor(r/15),o=!1;for(let t=-2;t<=2&&!o;t++)for(let n=-2;n<=2&&!o;n++){let r=i+n,s=a+t;qt(r,s)&&e[s*15+r]&&(o=!0)}o&&t.push(r)}return n?t:[112]}function Gu(e,t,n=.92){let r=Gt(t);return Wu(e).map(i=>{let a=Uu(e,i,t),o=Uu(e,i,r);return{i,v:a>=Vu?Vu*2:a+o*n}}).sort((e,t)=>t.v-e.v)}function Ku(e,t,n=2){let r=0;for(let i of Wu(e))if(Uu(e,i,t)>=Vu&&++r>=n)break;return r}function qu(e,t,n){let r=Gt(t);e[n]=t;let i=0,a=Ku(e,t);if(a>=2)i=Vu;else{let n=a===1?Wu(e).find(n=>Uu(e,n,t)>=Vu):Gu(e,r)[0]?.i;if(n!==void 0){if(e[n]=r,Ku(e,r)>=2)i-=Vu/2;else if(Ku(e,r,1)===1)i-=Bu[4];else for(let n of Gu(e,t).slice(0,5)){e[n.i]=t;let r=Ku(e,t)>=2;if(e[n.i]=null,r){i+=Vu/4;break}}e[n]=null}}return e[n]=null,i}function Ju(e,t,n=Math.random){let r=e.turn,i=e.board.slice(),a=Gu(i,r).filter(t=>Jt(e,t.i));if(!a.length)return-1;if(a[0].v>=Vu*2)return a[0].i;let o=a.find(e=>Uu(i,e.i,Gt(r))>=Vu);if(o&&!(t===`easy`&&n()<.35))return o.i;if(t===`easy`){let e=a.slice(0,6);return e[Math.floor(n()*e.length)].i}if(t===`normal`)return a[0].i;let s=a[0],c=-1/0;for(let e of a.slice(0,10)){let t=e.v+qu(i,r,e.i);t>c&&(c=t,s=e)}return s.i}function Yu(e,t,n=Math.random){if(!e.dealt)return Ze+Math.floor(n()*Qe);let r=gt(e).filter(e=>e!==Xe);if(!r.length)return Xe;if(t===`easy`&&n()<.35)return r[Math.floor(n()*r.length)];let i=e.hands[e.turn],a=e.hands[+(e.turn===0)].length,o=[0,0,0,0];for(let e of i)tt(e)||o[nt(e)]++;let s=r=>{let s=it(r),c=i.filter((e,t)=>t!==i.indexOf(s)),l=0;if(e.attack>0)return 100-ct(s);if(lt(s)&&(l+=c.some(e=>!tt(e))?6:-2),rt(s)===7?l+=o[at(r)]*2-3:tt(s)||(l+=o[nt(s)]-1),ct(s)){let e=a<=2?8:a<=4?3:-2;l+=t===`hard`?e:e/2,tt(s)&&t===`hard`&&a>3&&(l-=6)}return i.length===1&&(l+=100),l+n()*.5};return r.map(e=>[e,s(e)]).sort((e,t)=>t[1]-e[1])[0][0]}var Xu=e=>[Math.floor(e/10),e%10],Zu=(e,t)=>e>=0&&e<10&&t>=0&&t<10?e*10+t:-1;function Qu(e,t,n=Math.random){if(Rt(e))return Nt+Math.floor(n()*Pt);let r=e.turn,i=+(r===0),a=t=>zt(e,r,t),o=Array.from({length:100},(e,t)=>t).filter(e=>a(e)===null),s=e=>e[Math.floor(n()*e.length)],c=Bt(e,i).flatMap(t=>e.fleets[i][t]),l=new Set(c),u=new Set;for(let e of c){let[t,n]=Xu(e);for(let e=-1;e<=1;e++)for(let r=-1;r<=1;r++)u.add(Zu(t+e,n+r))}let d=o.filter(e=>!u.has(e)),f=d.length?d:o,p=e.shots[r].filter(e=>a(e)===`hit`&&!l.has(e));if(p.length&&!(t===`easy`&&n()<.5)){let e=new Set;if(p.length>=2){let t=new Set(p.map(e=>Xu(e)[0])),n=new Set(p.map(e=>Xu(e)[1]));if(t.size===1||n.size===1){let n=p.slice().sort((e,t)=>e-t),r=t.size===1?1:10,i=n[0]-r,a=n[n.length-1]+r;for(let t of[i,a])t>=0&&t<100&&(r===10||Xu(t)[0]===Xu(n[0])[0])&&e.add(t)}}if(![...e].some(e=>f.includes(e)))for(let t of p){let[n,r]=Xu(t);for(let[t,i]of[[-1,0],[1,0],[0,-1],[0,1]])e.add(Zu(n+t,r+i))}let t=[...e].filter(e=>f.includes(e));if(t.length)return s(t)}if(t===`easy`)return s(f);if(t===`normal`){let e=f.filter(e=>(Xu(e)[0]+Xu(e)[1])%2==0);return s(e.length?e:f)}let m=jt.filter((t,n)=>!Bt(e,i).includes(n)),h=new Set(o.filter(e=>u.has(e)));for(let t of e.shots[r])(a(t)===`miss`||l.has(t))&&h.add(t);let g=Array(100).fill(0);for(let e of m)for(let t=0;t<10;t++)for(let n=0;n<10;n++)for(let r of[!0,!1]){let i=[];for(let a=0;a<e;a++){let e=r?Zu(t,n+a):Zu(t+a,n);if(e<0||h.has(e))break;i.push(e)}if(i.length===e)for(let e of i)a(e)===null&&g[e]++}let _=-1,v=[];for(let e of f)g[e]>_?(_=g[e],v=[e]):g[e]===_&&v.push(e);return s(v.length?v:f)}var $u=e=>e[Math.floor(Math.random()*e.length)],ed=e=>((Math.random()+Math.random()+Math.random())/3-.5)*e*3.4,td=[0,2,6,8],nd=[1,3,5,7];function rd(e,t){let n=e.last?tn(e.last.pitch):-1,r=$u([0,1,2].filter(e=>e!==n||Math.random()<.3)),i=e.strikes>e.balls,a=e.balls>=3||e.balls>e.strikes+1,o;return o=$u(t===`easy`?Math.random()<.75?[4,...nd]:[9,10,11,12]:a?t===`hard`?[...nd,...td]:[4,...nd]:i?Math.random()<(t===`hard`?.55:.4)?[9,10,11,12]:td:Math.random()<.2?[9,10,11,12]:[...td,...nd,...t===`hard`?[]:[4]]),r===1&&o===9&&(o=10),en(r,o)}var id={easy:{judge:.62,aim:.5,sd:75,chase:.5},normal:{judge:.78,aim:.7,sd:45,chase:.35},hard:{judge:.9,aim:.85,sd:28,chase:.2}};function ad(e,t){let n=nn(e.pending),r=id[t];if(!((Math.random()<r.judge?un(n):!un(n))||e.strikes===2&&Math.random()<r.chase)||e.balls===3&&e.strikes<2&&Math.random()<.35)return 0;let i=Math.max(0,Math.min(2,dn(n))),a=Math.random()<r.aim?i:Math.max(0,Math.min(2,i+(Math.random()<.5?-1:1))),o=Math.round(9+ed(r.sd)/20);return an(a,Math.max(0,Math.min(18,o)))}function od(e,t){return e.pending===null?rd(e,t):ad(e,t)}var sd=null,cd=!1,ld=new Map,ud=(e,t,n)=>e===`janggi`?Nu(t,n):e===`othello`?zu(t,n):Eu(t,n),dd=0,fd=new Map;function pd(){if(sd||cd||typeof Worker>`u`)return sd;try{sd=new Worker(new URL(new URL(`chessWorker-BPbjtjk8.js`,import.meta.url).href,``+import.meta.url),{type:`module`}),sd.onmessage=e=>{fd.get(e.data.id)?.(e.data.move),fd.delete(e.data.id)},sd.onerror=()=>{sd?.terminate(),sd=null,cd=!0;for(let[e,t]of fd){let n=ld.get(e);n&&t(ud(n.kind,n.game,n.level))}fd.clear(),ld.clear()}}catch{sd=null}return sd}function md(){sd&&fd.size&&(sd.terminate(),sd=null,fd.clear(),ld.clear())}function hd(e,t,n){if(e===`omok`)return Promise.resolve(Ju(t,n));if(e===`onecard`)return Promise.resolve(Yu(t,n));if(e===`battle`)return Promise.resolve(Qu(t,n));if(e===`baseball`)return Promise.resolve(od(t,n));let r=pd();if(!r)return Promise.resolve(ud(e,t,n));let i=++dd;return new Promise(a=>{fd.set(i,e=>{ld.delete(i),a(e)}),ld.set(i,{kind:e,game:t,level:n}),r.postMessage({id:i,kind:e,game:t,level:n})})}var Q=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/Chat.tsx`,gd=32,_d=()=>[L(`좋은 수!`,`Nice move!`),L(`흠…`,`Hmm…`),L(`잘 부탁해요`,`Good luck!`),L(`잠깐만요`,`One sec`),L(`한 판 더?`,`Rematch?`),`GG`];function vd(e){let[t,n]=(0,l.useState)(0);return(0,l.useEffect)(()=>{let t=typeof visualViewport<`u`?visualViewport:null;if(!e||!t)return;let r=()=>n(Math.max(0,innerHeight-t.height-t.offsetTop));return r(),t.addEventListener(`resize`,r),t.addEventListener(`scroll`,r),()=>{t.removeEventListener(`resize`,r),t.removeEventListener(`scroll`,r),n(0)}},[e]),t}function yd({log:e,peer:t,onSend:n,disabled:r=!1}){let[i,a]=(0,l.useState)(!1),[o,s]=(0,l.useState)(``),c=(0,l.useRef)(null),u=(0,l.useRef)(null),d=vd(i),f=e.at(-1),[p,m]=(0,l.useState)(f);(0,l.useEffect)(()=>{i&&m(f)},[i,f]);let h=i?0:e.slice(p?e.lastIndexOf(p)+1:0).filter(e=>e.by===`peer`).length;Rl(()=>a(!1),i),(0,l.useEffect)(()=>{i&&u.current?.focus()},[i]),(0,l.useEffect)(()=>{c.current?.scrollTo({top:c.current.scrollHeight})},[f,i,d]);let g=()=>{let e=o.trim();e&&!r&&(n(e),s(``),u.current?.focus())};return(0,V.jsxDEV)(V.Fragment,{children:[(0,V.jsxDEV)(bd,{onClick:()=>a(e=>!e),"aria-haspopup":`dialog`,"aria-expanded":i,"aria-label":h>0?L(`채팅, 새 글 ${h}개`,`Chat, ${h} new`):L(`채팅`,`Chat`),children:[(0,V.jsxDEV)(Vl,{name:`chat`},void 0,!1,{fileName:Q,lineNumber:105,columnNumber:9},this),L(`채팅`,`Chat`),h>0&&(0,V.jsxDEV)(`b`,{className:`badge`,children:h},void 0,!1,{fileName:Q,lineNumber:107,columnNumber:24},this)]},void 0,!0,{fileName:Q,lineNumber:95,columnNumber:7},this),i&&(0,V.jsxDEV)(Sd,{onClick:()=>a(!1),style:{paddingBottom:d||void 0},children:(0,V.jsxDEV)(Cd,{role:`dialog`,"aria-label":L(`채팅`,`Chat`),onClick:e=>e.stopPropagation(),children:[(0,V.jsxDEV)(`header`,{children:[(0,V.jsxDEV)(`h3`,{children:[L(`채팅`,`Chat`),` `,(0,V.jsxDEV)(`small`,{children:[`· `,t]},void 0,!0,{fileName:Q,lineNumber:121,columnNumber:35},this)]},void 0,!0,{fileName:Q,lineNumber:120,columnNumber:15},this),(0,V.jsxDEV)(xd,{className:`x`,onClick:()=>a(!1),"aria-label":L(`닫기`,`Close`),title:L(`닫기`,`Close`),children:(0,V.jsxDEV)(Vl,{name:`close`,size:`0.9em`},void 0,!1,{fileName:Q,lineNumber:129,columnNumber:17},this)},void 0,!1,{fileName:Q,lineNumber:123,columnNumber:15},this)]},void 0,!0,{fileName:Q,lineNumber:119,columnNumber:13},this),(0,V.jsxDEV)(`ol`,{ref:c,"aria-live":`polite`,"aria-label":L(`채팅 글`,`Messages`),children:[e.length===0&&(0,V.jsxDEV)(`li`,{className:`empty`,children:L(`아직 글이 없어요. 인사해 보세요`,`No messages yet. Say hi!`)},void 0,!1,{fileName:Q,lineNumber:138,columnNumber:17},this),e.map((e,n)=>(0,V.jsxDEV)(`li`,{"data-me":e.by===`me`,children:[e.by===`peer`&&(0,V.jsxDEV)(`small`,{children:t},void 0,!1,{fileName:Q,lineNumber:147,columnNumber:39},this),(0,V.jsxDEV)(`span`,{children:e.text},void 0,!1,{fileName:Q,lineNumber:148,columnNumber:19},this)]},`${e.at}-${n}`,!0,{fileName:Q,lineNumber:146,columnNumber:17},this))]},void 0,!0,{fileName:Q,lineNumber:132,columnNumber:13},this),(0,V.jsxDEV)(`div`,{className:`quick`,"aria-label":L(`빠른 말`,`Quick messages`),children:_d().map(e=>(0,V.jsxDEV)(xd,{type:`button`,disabled:r,onClick:()=>{n(e),u.current?.focus()},children:e},e,!1,{fileName:Q,lineNumber:154,columnNumber:17},this))},void 0,!1,{fileName:Q,lineNumber:152,columnNumber:13},this),(0,V.jsxDEV)(`form`,{onSubmit:e=>{e.preventDefault(),g()},children:[(0,V.jsxDEV)(`input`,{ref:u,value:o,maxLength:120,placeholder:r?L(`연결을 기다리는 중`,`Waiting for connection`):L(`메시지 보내기`,`Message`),disabled:r,onChange:e=>s(e.target.value),"aria-label":L(`채팅 메시지`,`Chat message`),enterKeyHint:`send`,autoComplete:`off`},void 0,!1,{fileName:Q,lineNumber:173,columnNumber:15},this),(0,V.jsxDEV)(xd,{className:`send`,type:`submit`,disabled:r||!o.trim(),"aria-label":L(`보내기`,`Send`),title:L(`보내기`,`Send`),children:(0,V.jsxDEV)(Vl,{name:`send`,size:`0.95em`},void 0,!1,{fileName:Q,lineNumber:195,columnNumber:17},this)},void 0,!1,{fileName:Q,lineNumber:188,columnNumber:15},this)]},void 0,!0,{fileName:Q,lineNumber:167,columnNumber:13},this)]},void 0,!0,{fileName:Q,lineNumber:114,columnNumber:11},this)},void 0,!1,{fileName:Q,lineNumber:110,columnNumber:9},this)]},void 0,!0,{fileName:Q,lineNumber:94,columnNumber:5},this)}var bd=t(B)`
  .badge {
    min-width: 1.4em;
    padding: 0 0.35em;
    font-weight: normal;
    color: ${R.ink};
    background: ${R.accent};
  }
`,xd=t.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  height: ${gd}px;
  padding: 0 0.65em;
  border: 0;
  font: inherit;
  font-size: 0.8em;
  white-space: nowrap;
  cursor: pointer;
  color: ${R.text};
  background: ${R.panelDeep};
  ${z(R.line)}
  &:hover:not(:disabled) {
    color: ${R.ice};
    ${z(R.accent)}
  }
  &:disabled {
    cursor: default;
    color: ${R.faint};
  }
`,Sd=t.div`
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(4, 8, 18, 0.25);
  @media (min-width: 700px) {
    justify-content: flex-end;
    padding: 1em;
    background: none;
    pointer-events: none;
  }
`,Cd=t.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  height: min(40dvh, 19rem);
  padding: 8px 8px max(8px, env(safe-area-inset-bottom));
  pointer-events: auto;
  background: ${R.panel};
  ${z(R.lineStrong,`#040a16`)}
  @media (min-width: 700px) {
    width: 18rem;
    height: 21rem;
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: ${gd}px;
  }
  .x {
    width: ${gd}px;
    padding: 0;
  }
  h3 {
    margin: 0;
    font-size: 0.85em;
    font-weight: normal;
    color: ${R.text};
    small {
      color: ${R.faint};
    }
  }
  ol {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
    margin: 0;
    padding: 8px;
    overflow-y: auto;
    overscroll-behavior: contain;
    list-style: none;
    background: ${R.panelDeep};
    ${z(R.line)}
  }
  li {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    max-width: 82%;
    font-size: 0.82em;
    line-height: 1.4;
    word-break: break-word;
    small {
      font-size: 0.8em;
      color: ${R.faint};
    }
    span {
      padding: 3px 8px;
      color: ${R.text};
      background: ${R.panel};
      ${z(R.line)}
    }
  }
  li[data-me='true'] {
    align-self: flex-end;
    align-items: flex-end;
    span {
      color: ${R.ink};
      background: ${R.ice};
      ${z(R.ice)}
    }
  }
  li.empty {
    align-self: center;
    max-width: none;
    margin: auto 0;
    color: ${R.faint};
  }
  /* 빠른 말: 옆으로 밀어 보는 한 줄 (테두리가 잘리지 않게 위아래 1칸 여유) */
  .quick {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    padding: 2px;
    margin: -2px;
    scrollbar-width: none;
    > button {
      height: 26px;
      font-size: 0.75em;
    }
  }
  form {
    display: flex;
    gap: 6px;
  }
  input {
    flex: 1;
    min-width: 0;
    height: ${gd}px;
    padding: 0 8px;
    border: 0;
    font: inherit;
    font-size: 16px; /* 휴대폰에서 누를 때 화면이 커지지 않게 */
    color: ${R.text};
    background: ${R.panelDeep};
    ${z(R.line)}
    &:focus {
      outline: none;
      ${z(R.accent)}
    }
  }
  .send {
    width: ${36}px;
    padding: 0;
  }
`;function wd(){let[e,t]=(0,l.useState)(Di);return[e,()=>t(e=>(Oi(!e),!e))]}function Td(e,t=!1){let[n,r]=(0,l.useState)(!0),i=(0,l.useRef)(e);return(0,l.useEffect)(()=>{if(i.current===e)return;if(i.current=e,t)return r(!0);r(!1);let n=setTimeout(()=>r(!0),1600);return()=>clearTimeout(n)},[e,t]),[n,r]}function Ed(e,t,n,r){let i=(0,l.useRef)(r);i.current=r;let a=n&&e&&t?e.auto?.(t)??null:null;(0,l.useEffect)(()=>{if(a===null)return;let e=setTimeout(()=>i.current(a),900);return()=>clearTimeout(e)},[a,t])}var Dd=(e,t)=>({text:e.length>22?e.slice(0,21)+`…`:e,key:t});function Od(e,t){let[n,r]=(0,l.useState)(null);return(0,l.useEffect)(()=>{if(!e)return;r(e);let n=setTimeout(()=>r(null),t);return()=>clearTimeout(n)},[e,t]),n}function kd(){let[e,t]=(0,l.useState)([]),n=Od(e.at(-1),3200);return{log:e,send:e=>{let n=Nn(e);n&&t(e=>[...e,{text:n,by:`me`,at:Date.now()}].slice(-30))},bubble:n?Dd(n.text,n.at):void 0}}var Ad=(e,t,n)=>t.sides[n]===`선공`||t.sides[n]===`후공`?L(`내 차례`,`Your turn`):L(`내 차례 (${t.sides[n]})`,`Your turn (${yl(e,n)})`),jd=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/Confirm.tsx`;function Md(){let[e,t]=(0,l.useState)(null),n=(0,l.useRef)(null),r=(0,l.useCallback)((e,n=L(`확인`,`OK`),r=!1)=>new Promise(i=>t({text:e,ok:n,danger:r,done:i})),[]),i=n=>{e?.done(n),t(null)};return(0,l.useEffect)(()=>{e&&n.current?.focus()},[e]),Rl(()=>{e?.done(!1),t(null)},!!e),[e?(0,V.jsxDEV)(Nd,{onClick:()=>i(!1),children:(0,V.jsxDEV)(`div`,{className:`card`,role:`alertdialog`,"aria-modal":`true`,"aria-label":e.text,onClick:e=>e.stopPropagation(),children:[(0,V.jsxDEV)(`p`,{children:e.text},void 0,!1,{fileName:jd,lineNumber:58,columnNumber:9},this),(0,V.jsxDEV)(`div`,{className:`row`,children:[(0,V.jsxDEV)(B,{onClick:()=>i(!1),children:L(`취소`,`Cancel`)},void 0,!1,{fileName:jd,lineNumber:60,columnNumber:11},this),(0,V.jsxDEV)(B,{ref:n,$tone:e.danger?`red`:`ice`,onClick:()=>i(!0),children:e.ok},void 0,!1,{fileName:jd,lineNumber:61,columnNumber:11},this)]},void 0,!0,{fileName:jd,lineNumber:59,columnNumber:9},this)]},void 0,!0,{fileName:jd,lineNumber:51,columnNumber:7},this)},void 0,!1,{fileName:jd,lineNumber:50,columnNumber:5},this):null,r]}var Nd=t.div`
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1em;
  background: rgba(4, 8, 18, 0.6);

  .card {
    display: flex;
    flex-direction: column;
    gap: 1em;
    min-width: min(18rem, 100%);
    padding: 1.3em 1.2em 1em;
    text-align: center;
    background: ${R.panel};
    ${z(R.lineStrong,`#040a16`)}
  }
  p {
    margin: 0;
    font-size: 1.05em;
    color: ${R.text};
  }
  .row {
    display: flex;
    justify-content: center;
    gap: 0.6em;
    > * {
      flex: 1;
    }
  }
`,$=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/match/MatchView.tsx`;function Pd({kind:e,mode:t,onExit:n,online:r,players:i,status:a,notice:o,prompt:s,board:c,flat:u,extra:d,actions:f,newGame:p,resign:m,chat:h,result:g}){let[_,v]=Md(),[y,b]=(0,l.useState)(!1),[x,S]=(0,l.useState)(!1),C=Ol[e];return(0,V.jsxDEV)(Rd,{children:[(0,V.jsxDEV)(`section`,{className:`side`,children:[(0,V.jsxDEV)(zd,{children:[(0,V.jsxDEV)(B,{onClick:async()=>{(r!==`on`||await v(L(`대전에서 나갈까요? 연결이 끊겨요`,`Leave the match? You will be disconnected`),L(`나가기`,`Leave`),!0))&&n()},"aria-label":L(`나가기`,`Leave`),children:`←`},void 0,!1,{fileName:$,lineNumber:108,columnNumber:11},this),(0,V.jsxDEV)(`div`,{className:`title`,children:[(0,V.jsxDEV)(`b`,{children:_l(e)},void 0,!1,{fileName:$,lineNumber:112,columnNumber:13},this),(0,V.jsxDEV)(`small`,{children:[r&&(0,V.jsxDEV)(`i`,{className:`dot`,"data-on":r===`on`},void 0,!1,{fileName:$,lineNumber:114,columnNumber:26},this),t]},void 0,!0,{fileName:$,lineNumber:113,columnNumber:13},this)]},void 0,!0,{fileName:$,lineNumber:111,columnNumber:11},this),C.views3d&&(0,V.jsxDEV)(Hl,{className:`view`,icon:u.on?`cube`:`flat`,label:u.on?L(`3D로 보기`,`3D view`):L(`평면으로 보기`,`Flat view`),onClick:u.toggle},void 0,!1,{fileName:$,lineNumber:120,columnNumber:13},this),(0,V.jsxDEV)(B,{className:C.views3d?`small`:`rules`,onClick:()=>b(!0),children:L(`규칙`,`Rules`)},void 0,!1,{fileName:$,lineNumber:131,columnNumber:11},this),(0,V.jsxDEV)(B,{className:`small`,onClick:()=>S(!0),children:L(`설정`,`Settings`)},void 0,!1,{fileName:$,lineNumber:137,columnNumber:11},this)]},void 0,!0,{fileName:$,lineNumber:107,columnNumber:9},this),y&&(0,V.jsxDEV)(Xl,{kind:e,onClose:()=>b(!1)},void 0,!1,{fileName:$,lineNumber:141,columnNumber:19},this),x&&(0,V.jsxDEV)(fu,{onClose:()=>S(!1)},void 0,!1,{fileName:$,lineNumber:142,columnNumber:22},this),(0,V.jsxDEV)(Bd,{children:i.map((e,t)=>(0,V.jsxDEV)(`div`,{className:`p`,"data-active":e.active,children:[(0,V.jsxDEV)(`img`,{className:`chip`,src:e.icon,alt:``},void 0,!1,{fileName:$,lineNumber:147,columnNumber:15},this),(0,V.jsxDEV)(`div`,{className:`who`,children:[(0,V.jsxDEV)(`span`,{children:e.name},void 0,!1,{fileName:$,lineNumber:149,columnNumber:17},this),(e.took?.length||e.lead)&&(0,V.jsxDEV)(`span`,{className:`took`,"aria-label":L(`잡은 기물 ${e.took?.length??0}개`,`${e.took?.length??0} captured`),children:[e.took?.map((e,t)=>(0,V.jsxDEV)(`img`,{src:e,alt:``},t,!1,{fileName:$,lineNumber:159,columnNumber:23},this)),!!e.lead&&(0,V.jsxDEV)(`b`,{children:[`+`,e.lead]},void 0,!0,{fileName:$,lineNumber:161,columnNumber:34},this)]},void 0,!0,{fileName:$,lineNumber:151,columnNumber:19},this)]},void 0,!0,{fileName:$,lineNumber:148,columnNumber:15},this),e.bubble&&(0,V.jsxDEV)(`em`,{children:e.bubble.text},e.bubble.key,!1,{fileName:$,lineNumber:165,columnNumber:28},this)]},t,!0,{fileName:$,lineNumber:146,columnNumber:13},this))},void 0,!1,{fileName:$,lineNumber:144,columnNumber:9},this),(0,V.jsxDEV)(`p`,{className:`status`,role:`status`,children:a},void 0,!1,{fileName:$,lineNumber:170,columnNumber:9},this),o&&(0,V.jsxDEV)(`p`,{className:`notice`,children:o},void 0,!1,{fileName:$,lineNumber:173,columnNumber:20},this),!g&&s]},void 0,!0,{fileName:$,lineNumber:106,columnNumber:7},this),(0,V.jsxDEV)(`section`,{className:`stage`,children:c},void 0,!1,{fileName:$,lineNumber:177,columnNumber:7},this),(0,V.jsxDEV)(`section`,{className:`bar`,children:(0,V.jsxDEV)(Vd,{children:[C.extra&&d&&(0,V.jsxDEV)(B,{disabled:!d.enabled,onClick:d.onPress,children:Un(C.extra.label)},void 0,!1,{fileName:$,lineNumber:182,columnNumber:13},this),f,(0,V.jsxDEV)(B,{disabled:!p.enabled,onClick:async()=>(!p.ask||await v(p.ask,L(`새 판`,`New game`)))&&p.onNew(),children:p.label},void 0,!1,{fileName:$,lineNumber:187,columnNumber:11},this),m&&(0,V.jsxDEV)(B,{$tone:`red`,disabled:!m.enabled,onClick:async()=>await v(L(`기권할까요?`,`Resign?`),L(`기권`,`Resign`),!0)&&m.onResign(),children:L(`기권`,`Resign`)},void 0,!1,{fileName:$,lineNumber:198,columnNumber:13},this),h]},void 0,!0,{fileName:$,lineNumber:180,columnNumber:9},this)},void 0,!1,{fileName:$,lineNumber:179,columnNumber:7},this),g&&(0,V.jsxDEV)(Fd,{...g},void 0,!1,{fileName:$,lineNumber:216,columnNumber:18},this),_]},void 0,!0,{fileName:$,lineNumber:105,columnNumber:5},this)}function Fd({title:e,sub:t,again:n,onView:r,prompt:i}){let a=(0,l.useRef)(null);return(0,l.useEffect)(()=>a.current?.focus(),[]),Rl(r),(0,V.jsxDEV)(Ud,{role:`dialog`,"aria-modal":`true`,"aria-label":e,children:(0,V.jsxDEV)(`div`,{className:`card`,children:[(0,V.jsxDEV)(Hl,{className:`x`,icon:`close`,label:L(`닫기`,`Close`),onClick:r},void 0,!1,{fileName:$,lineNumber:231,columnNumber:9},this),(0,V.jsxDEV)(`h2`,{children:e},void 0,!1,{fileName:$,lineNumber:237,columnNumber:9},this),t&&(0,V.jsxDEV)(`p`,{children:t},void 0,!1,{fileName:$,lineNumber:238,columnNumber:17},this),i,(0,V.jsxDEV)(`div`,{className:`row`,children:(0,V.jsxDEV)(B,{ref:a,$tone:`ice`,disabled:n.disabled,onClick:n.onClick,children:n.label},void 0,!1,{fileName:$,lineNumber:241,columnNumber:11},this)},void 0,!1,{fileName:$,lineNumber:240,columnNumber:9},this)]},void 0,!0,{fileName:$,lineNumber:229,columnNumber:7},this)},void 0,!1,{fileName:$,lineNumber:228,columnNumber:5},this)}var Id=r`
  0% { opacity: 0; transform: translate(-50%, 0.3em) scale(0.9); }
  15%, 85% { opacity: 1; transform: translate(-50%, 0) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -0.3em); }
`,Ld=r`
  from { opacity: 0; transform: translateY(0.6em); }
  to { opacity: 1; transform: none; }
`,Rd=t.main`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6em;
  min-height: 100dvh;
  padding: max(0.8em, env(safe-area-inset-top)) 0.8em 0;
  overflow-x: hidden;
  user-select: none;

  .side,
  .bar {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6em;
    width: min(40rem, 100%);
  }
  /* 판: 남은 자리 가운데 */
  .stage {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 0;
  }
  /* 단추 줄: 아래 (휴대폰은 화면 아래에 붙여 엄지로) */
  .bar {
    padding-bottom: max(1em, env(safe-area-inset-bottom));
  }
  ${Br} {
    .bar {
      position: sticky;
      bottom: 0;
      z-index: 5;
      padding-top: 0.5em;
      background: ${R.bg};
    }
  }
  /* 휴대폰 가로: 판은 왼쪽, 나머지는 오른쪽 */
  @media (orientation: landscape) and (max-height: 540px) {
    display: grid;
    grid-template-columns: 1fr minmax(14rem, 38%);
    grid-template-rows: auto 1fr;
    grid-template-areas: 'stage side' 'stage bar';
    align-items: start;
    padding: max(0.5em, env(safe-area-inset-top))
      max(0.8em, env(safe-area-inset-right)) 0.5em
      max(0.8em, env(safe-area-inset-left));
    .side {
      grid-area: side;
      width: 100%;
    }
    .stage {
      grid-area: stage;
      height: 100%;
    }
    .bar {
      grid-area: bar;
      position: static;
      width: 100%;
      align-self: end;
    }
  }

  .status {
    margin: 0;
    font-size: 0.95em;
    font-weight: 650;
    color: ${R.ice};
  }
  .notice {
    margin: 0;
    padding: 0.4em 0.8em;
    font-size: 0.85em;
    color: ${R.sub};
    background: ${R.panelDeep};
  }
`,zd=t.header`
  display: flex;
  align-items: center;
  gap: 0.8em;
  width: min(40rem, 100%);

  .title {
    display: flex;
    flex-direction: column;
    b {
      font-size: 1.15em;
    }
    small {
      display: flex;
      align-items: center;
      gap: 0.35em;
      font-size: 0.75em;
      color: ${R.sub};
    }
  }
  .rules,
  .view {
    margin-left: auto;
    font-size: 0.85em;
  }
  .small {
    font-size: 0.85em;
  }
  .dot {
    width: 0.5em;
    height: 0.5em;
    border-radius: 50%;
    background: ${R.red};
  }
  .dot[data-on='true'] {
    background: #5fd39a;
  }
`,Bd=t.div`
  display: flex;
  gap: 0.5em;
  width: min(40rem, 100%);

  .p {
    position: relative;
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.55em;
    min-width: 0;
    padding: 0.6em 0.8em;
    ${Hr}
    color: ${R.sub};
    transition:
      box-shadow 0.2s,
      color 0.2s;
  }
  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    > span:first-child {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  /* 잡은 기물: 작은 그림 줄 + 점수 차 */
  .took {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1px;
    min-height: 14px;
    img {
      height: 14px;
      width: auto;
      image-rendering: pixelated;
    }
    b {
      margin-left: 4px;
      font-weight: 400;
      font-size: 0.8em;
      color: ${R.ice};
    }
  }
  .p[data-active='true'] {
    color: ${R.text};
    background: #15305a;
    ${z(R.accent)}
  }
  .chip {
    flex-shrink: 0;
    width: auto;
    height: 28px;
    image-rendering: pixelated;
  }
  em {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 0.3em);
    z-index: 5;
    padding: 0.3em 0.7em;
    font-style: normal;
    font-size: 0.85em;
    white-space: nowrap;
    color: ${R.ink};
    background: ${R.ice};
    animation: ${Id} 2.2s ease forwards;
    pointer-events: none;
  }
`,Vd=t.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5em;

  ${Br} {
    width: 100%;
    > * {
      flex: 1;
      padding: 0 0.6em;
    }
  }
`,Hd=t.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5em;
  padding: 0.5em 0.6em 0.5em 1em;
  background: ${R.panel};
  ${z(R.accent)}
  span {
    font-size: 0.9em;
  }
`,Ud=t.div`
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 1em 1em max(14dvh, 1em + env(safe-area-inset-bottom));
  background: rgba(6, 11, 22, 0.4);

  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6em;
    min-width: min(20rem, 100%);
    padding: 1.4em 1.4em 1.2em;
    text-align: center;
    background: ${R.panel};
    ${z(R.lineStrong,`#040a16`)}
    animation: ${Ld} 0.3s ease-out;
  }
  .x {
    position: absolute;
    top: 0.3em;
    right: 0.3em;
  }
  h2 {
    margin: 0;
    font-size: 2em;
    font-weight: 400;
    color: ${R.ice};
  }
  p {
    margin: 0 0 0.5em;
    color: ${R.sub};
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5em;
  }
`,Wd=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/match/AiMatch.tsx`;function Gd({kind:e,level:t,side:n=0,resume:r,onExit:i}){let a=kd(),o=Tn[e],s=Ol[e],c=()=>n===`random`?Math.random()<.5?0:1:n,[u,d]=(0,l.useState)(()=>r?.game??o.init()),[f,p]=(0,l.useState)(()=>r?.me??c()),[m,h]=wd(),g=o.winner(u),[_,v]=Td(`${g}`),y=g===null&&o.toMove(u)===f,b=g===null&&!y,x=1-f;(0,l.useEffect)(()=>Bi({kind:e,level:t,me:f,game:u}),[e,t,f,u]),(0,l.useEffect)(()=>{if(!b)return;let n=!0,r,i=performance.now(),a=s.cpuDelay();return hd(e,u,t).then(e=>{n&&(r=setTimeout(()=>{d(t=>t===u?o.play(t,e)??t:t),Ma()},Math.max(0,a-(performance.now()-i))))}),()=>{n=!1,clearTimeout(r),md()}},[b,u,t,e,o,s]);let S=(0,l.useCallback)(e=>d(t=>o.toMove(t)===f?o.play(t,e)??t:t),[o,f]);Ed(o,u,y,S);let C=()=>{p(c()),d(o.init())},w=(0,l.useMemo)(()=>On(o,u,f),[o,u,f]),T=(0,l.useMemo)(()=>!!s.extra&&y&&o.play(u,s.extra.move)!==null,[s,o,u,y]);return(0,V.jsxDEV)(Pd,{kind:e,mode:L(`컴퓨터 · ${Cl(t)}`,`Computer · ${Cl(t)}`),onExit:i,players:[{icon:s.icon(f),name:L(`나 (${yl(e,f)})`,`You (${yl(e,f)})`),active:y,bubble:a.bubble,...s.took?.(u,f)},{icon:s.icon(x),name:L(`컴퓨터 (${yl(e,x)})`,`Computer (${yl(e,x)})`),active:b,...s.took?.(u,x)}],status:g===null?b?L(`컴퓨터가 생각하는 중…`,`Computer is thinking…`):`${Ad(e,o,f)}${s.note(u)}`:L(`판이 끝났어요`,`Game over`),board:(0,V.jsxDEV)(s.Board,{game:u,playable:y,me:f,hotSeat:!1,flat:m,onMove:S},void 0,!1,{fileName:Wd,lineNumber:135,columnNumber:9},this),flat:{on:m,toggle:h},extra:{enabled:T,onPress:()=>s.extra&&S(s.extra.move)},actions:(0,V.jsxDEV)(V.Fragment,{children:(0,V.jsxDEV)(B,{disabled:!w,onClick:()=>d(e=>kn(o,e,f)),children:L(`무르기`,`Undo`)},void 0,!1,{fileName:Wd,lineNumber:151,columnNumber:11},this)},void 0,!1,{fileName:Wd,lineNumber:150,columnNumber:9},this),newGame:{label:L(`새 판`,`New game`),enabled:u.moves.length>0,ask:g===null?L(`새 판을 시작할까요? 지금 판은 사라져요`,`Start a new game? The current game will be lost`):null,onNew:C},chat:(0,V.jsxDEV)(yd,{log:a.log,peer:L(`컴퓨터`,`Computer`),onSend:a.send},void 0,!1,{fileName:Wd,lineNumber:172,columnNumber:9},this),result:g!==null&&_?{title:g===`draw`?L(`무승부`,`Draw`):g===f?L(`이겼어요`,`You won`):L(`졌어요`,`You lost`),sub:s.reason(u),again:{label:L(`한 판 더`,`Rematch`),onClick:C},onView:()=>v(!1)}:null},void 0,!1,{fileName:Wd,lineNumber:105,columnNumber:5},this)}var Kd=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/match/LocalMatch.tsx`;function qd({kind:e,onExit:t}){let n=kd(),r=Tn[e],i=Ol[e],[a,o]=(0,l.useState)(()=>Li(e)??r.init());(0,l.useEffect)(()=>Ri(e,a),[e,a]);let[s,c]=wd(),u=r.winner(a),[d,f]=Td(`${u}`),p=r.toMove(a),m=u===null,h=(0,l.useCallback)(e=>o(t=>r.play(t,e)??t),[r]);Ed(r,a,m,h);let g=()=>o(r.init()),_=t=>({icon:i.icon(t),name:yl(e,t),active:m&&p===t,...i.took?.(a,t)});return(0,V.jsxDEV)(Pd,{kind:e,mode:L(`한 화면 2인`,`Two players, one screen`),onExit:t,players:[{..._(0),bubble:n.bubble},_(1)],status:m?L(`${r.sides[p]} 차례${i.note(a)}`,`${yl(e,p)} to move${i.note(a)}`):L(`판이 끝났어요`,`Game over`),board:(0,V.jsxDEV)(i.Board,{game:a,playable:m,me:0,hotSeat:!0,flat:s,onMove:h},void 0,!1,{fileName:Kd,lineNumber:68,columnNumber:9},this),flat:{on:s,toggle:c},extra:{enabled:!!i.extra&&m&&r.play(a,i.extra.move)!==null,onPress:()=>i.extra&&h(i.extra.move)},actions:(0,V.jsxDEV)(V.Fragment,{children:(0,V.jsxDEV)(B,{disabled:!On(r,a,null),onClick:()=>o(e=>kn(r,e,null)),children:L(`무르기`,`Undo`)},void 0,!1,{fileName:Kd,lineNumber:84,columnNumber:11},this)},void 0,!1,{fileName:Kd,lineNumber:83,columnNumber:9},this),newGame:{label:L(`새 판`,`New game`),enabled:a.moves.length>0,ask:m?L(`새 판을 시작할까요? 지금 판은 사라져요`,`Start a new game? The current game will be lost`):null,onNew:g},chat:(0,V.jsxDEV)(yd,{log:n.log,peer:L(`상대`,`Opponent`),onSend:n.send},void 0,!1,{fileName:Kd,lineNumber:104,columnNumber:9},this),result:!m&&d?{title:u===`draw`?L(`무승부`,`Draw`):L(`${r.sides[u]} 승리`,`${yl(e,u)} wins`),sub:i.reason(a),again:{label:L(`한 판 더`,`Rematch`),onClick:g},onView:()=>f(!1)}:null},void 0,!1,{fileName:Kd,lineNumber:54,columnNumber:5},this)}function Jd(e){if(!e)return!1;if(e.endsWith(`.local`))return!0;let t=e.match(/^(\d+)\.(\d+)\./);if(t){let[e,n]=[+t[1],+t[2]];return e===10||e===172&&n>=16&&n<=31||e===192&&n===168||e===169&&n===254}return/^f[cd]|^fe80/i.test(e)}async function Yd(e){let t=await e.getStats(),n;if(t.forEach(e=>{e.type===`transport`&&e.selectedCandidatePairId&&(n=t.get(e.selectedCandidatePairId))}),n||t.forEach(e=>{e.type===`candidate-pair`&&e.state===`succeeded`&&(e.nominated||e.selected)&&(n=e)}),!n)return null;let r=t.get(n.localCandidateId),i=t.get(n.remoteCandidateId);if(!r||!i)return null;let a=typeof n.currentRoundTripTime==`number`?Math.round(n.currentRoundTripTime*1e3):null;if(r.candidateType===`relay`||i.candidateType===`relay`)return{kind:`relay`,rtt:a};let o=e=>e.candidateType===`host`||Jd(e.address??e.ip);return{kind:o(r)&&o(i)?`lan`:`direct`,rtt:a}}function Xd(e,t){let[n,r]=(0,l.useState)(null);return(0,l.useEffect)(()=>{if(!t)return r(null);let n=!0,i=async()=>{let t=e.pc;if(t)try{let e=await Yd(t);n&&r(e)}catch{}};i();let a=setInterval(i,3e3);return()=>{n=!1,clearInterval(a)}},[e,t]),n}var Zd=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/ui/match/OnlineMatch.tsx`;function Qd({link:e,role:t,kind:n,name:r,resume:i,onExit:a,onReconnect:o}){let s=(0,l.useRef)(i??Zr(t,t===`host`?n:null)),[,c]=(0,l.useReducer)(e=>e+1,0),u=(0,l.useCallback)(t=>{let n=t(s.current);s.current=n.s,n.send.forEach(t=>e.send(t)),c()},[e]),d=s.current,[f,p]=(0,l.useState)(e.state),[m,h]=wd();ra(),(0,l.useEffect)(()=>{let t=e.state;return e.onState=n=>{n===`open`&&t===`unstable`&&e.send(di(r)),t=n,p(n)},p(e.state),e.listen(e=>u(t=>fi(t,e))),e.send(di(r)),()=>{e.listen(null),e.onState=()=>{}}},[e,r,u]);let g=ni(d),_=d.game?.moves.length??0,v=(0,l.useRef)(_);(0,l.useEffect)(()=>{g&&_>v.current&&Ma(),v.current=_},[g,_]),(0,l.useEffect)(()=>Hi(d),[d]);let y=ti(d),[b,x]=Td(`${y}|${d.round}`,!!d.resigned);(0,l.useEffect)(()=>{if(!d.notice)return;let e=setTimeout(()=>u(e=>pi(e,{t:`dismiss`})),2600);return()=>clearTimeout(e)},[d.notice,u]);let S=Od(d.emote,2200),C=Od(d.chat.at(-1),3200),w=e=>S?.by===e?{text:Un(S.id),key:S.at}:C?.by===e?Dd(C.text,C.at):void 0,T=Qr(d),E=1-T,D=d.peerName||L(`상대`,`Opponent`),O=f===`closed`||f===`failed`,k=f===`unstable`,A=Xd(e,f===`open`),ee=A?` · ${A.kind===`lan`?L(`같은 와이파이`,`Same Wi-Fi`):A.kind===`direct`?L(`인터넷 직접`,`Direct`):L(`중계`,`Relayed`)}${A.rtt===null?``:` ${A.rtt}ms`}`:``,j=!O&&!k,M=(0,l.useCallback)(e=>u(t=>pi(t,e)),[u]),te=(0,l.useCallback)(e=>M({t:`place`,i:e}),[M]),N=d.game,P=d.kind?Tn[d.kind]:null,ne=d.kind??`omok`,re=Ol[ne],ie=N&&P?P.winner(N):null,ae=N&&P?P.toMove(N):0,oe=ri(d)&&!O&&!k;Ed(P,N,oe&&!d.ask,te);let se=(0,l.useMemo)(()=>!!(P&&N&&On(P,N,T)),[P,N,T]),ce=d.resigned?d.resigned===`me`?{title:L(`기권했어요`,`You resigned`),sub:``}:{title:L(`이겼어요`,`You won`),sub:L(`상대 기권`,`Opponent resigned`)}:ie===null||!N?null:{title:ie===`draw`?L(`무승부`,`Draw`):ie===T?L(`이겼어요`,`You won`):L(`졌어요`,`You lost`),sub:re.reason(N)},le=O?L(`연결이 끊겼어요`,`Disconnected`):k?L(`연결이 잠깐 끊겼어요. 다시 잇는 중…`,`Connection lost. Reconnecting…`):d.mismatch?L(`판본이 달라요. 새로 고침해 주세요`,`Version mismatch. Please refresh`):!d.started||!N||!P?L(`상대를 기다리는 중…`,`Waiting for opponent…`):y?L(`판이 끝났어요`,`Game over`):g?`${Ad(ne,P,T)}${re.note(N)}`:L(`${D} 차례`,`${D}'s turn`),ue=d.ask?.by===`me`,de=d.ask?.by===`peer`?(0,V.jsxDEV)(Hd,{role:`alertdialog`,"aria-label":L(`상대의 요청`,`Opponent request`),children:[(0,V.jsxDEV)(`span`,{children:L(`${D}이(가) ${d.ask.what===`undo`?`무르기를`:`새 판을`} 청했어요`,`${D} requested ${d.ask.what===`undo`?`an undo`:`a new game`}`)},void 0,!1,{fileName:Zd,lineNumber:219,columnNumber:9},this),(0,V.jsxDEV)(B,{$tone:`ice`,onClick:()=>M({t:`reply`,ok:!0}),children:L(`받기`,`Accept`)},void 0,!1,{fileName:Zd,lineNumber:225,columnNumber:9},this),(0,V.jsxDEV)(B,{onClick:()=>M({t:`reply`,ok:!1}),children:L(`거절`,`Decline`)},void 0,!1,{fileName:Zd,lineNumber:228,columnNumber:9},this)]},void 0,!0,{fileName:Zd,lineNumber:215,columnNumber:7},this):null,fe=e=>d.kind?yl(d.kind,e):`?`;return(0,V.jsxDEV)(Pd,{kind:ne,mode:(t===`host`?L(`온라인 · 방장`,`Online · Host`):L(`온라인`,`Online`))+ee,onExit:a,online:O?`off`:`on`,players:[{icon:re.icon(T),name:L(`나 (${fe(T)})`,`You (${fe(T)})`),active:d.started&&!y&&ae===T,bubble:w(`me`),...N?re.took?.(N,T):{}},{icon:re.icon(E),name:`${D} (${fe(E)})`,active:d.started&&!y&&ae!==T,bubble:w(`peer`),...N?re.took?.(N,E):{}}],status:le,notice:d.notice&&Un(d.notice),prompt:O?(0,V.jsxDEV)(Hd,{role:`alert`,children:[(0,V.jsxDEV)(`span`,{children:d.started?L(`판은 저장돼 있어요. 새 코드로 다시 연결하면 이어서 둬요`,`The game is saved. Reconnect with a new code to continue`):L(`연결이 끊겼어요`,`Disconnected`)},void 0,!1,{fileName:Zd,lineNumber:266,columnNumber:13},this),d.started&&(0,V.jsxDEV)(B,{$tone:`ice`,onClick:()=>o(d),children:L(`다시 연결`,`Reconnect`)},void 0,!1,{fileName:Zd,lineNumber:275,columnNumber:15},this)]},void 0,!0,{fileName:Zd,lineNumber:265,columnNumber:11},this):de,board:N?(0,V.jsxDEV)(re.Board,{game:N,playable:oe,me:T,hotSeat:!1,flat:m,onMove:te},void 0,!1,{fileName:Zd,lineNumber:286,columnNumber:11},this):null,flat:{on:m,toggle:h},extra:{enabled:!!re.extra&&!!P&&!!N&&oe&&P.play(N,re.extra.move)!==null,onPress:()=>re.extra&&te(re.extra.move)},actions:(0,V.jsxDEV)(B,{disabled:!j||y||!!d.ask||!se,onClick:()=>M({t:`ask`,what:`undo`}),children:ue&&d.ask?.what===`undo`?L(`무르기 청함…`,`Undo requested…`):L(`무르기`,`Undo`)},void 0,!1,{fileName:Zd,lineNumber:307,columnNumber:9},this),newGame:{label:ue&&d.ask?.what===`rematch`?L(`새 판 청함…`,`New game requested…`):L(`새 판`,`New game`),enabled:j&&!d.ask&&d.started,ask:y?null:L(`상대에게 새 판을 청할까요? 받으면 지금 판은 사라져요`,`Ask your opponent for a new game? The current game will be lost if accepted`),onNew:()=>M({t:`ask`,what:`rematch`})},resign:{enabled:j&&!y&&d.started,onResign:()=>M({t:`resign`})},chat:(0,V.jsxDEV)(yd,{log:d.chat,peer:D,disabled:!j,onSend:e=>M({t:`chat`,text:e})},void 0,!1,{fileName:Zd,lineNumber:335,columnNumber:9},this),result:ce&&b&&!O?{...ce,again:{label:ue?L(`새 판 청함…`,`New game requested…`):L(`한 판 더 (순서 바꿔서)`,`Rematch (swap sides)`),disabled:!!d.ask,onClick:()=>M({t:`ask`,what:`rematch`})},onView:()=>x(!1),prompt:de}:null},void 0,!1,{fileName:Zd,lineNumber:236,columnNumber:5},this)}var $d=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/App.tsx`;function ef(){let e=Ji();if(e)return{t:`connect`,role:`guest`,kind:null,code:e};let t=da();if(t)return{t:`room`,role:`guest`,kind:null,code:t};let n=Xi();if(n)return{t:`relay`,code:n};let r=Ui();if(r?.t===`local`&&Ol[r.kind].hotSeat)return{t:`local`,kind:r.kind};if(r?.t===`ai`){let e=zi();if(e)return{t:`ai`,kind:e.kind,level:e.level,resume:e}}return{t:`home`}}function tf(){Vn();let[e,t]=(0,l.useState)(ef);(0,l.useEffect)(()=>{(Ji()||Xi()||da())&&history.replaceState(null,``,location.pathname+location.search);let e=()=>{if(!(Ji()||Xi()||da()))return;let e=ef();history.replaceState(null,``,location.pathname+location.search),t(t=>t.t===`home`?e:t)};return addEventListener(`hashchange`,e),()=>removeEventListener(`hashchange`,e)},[]);let[n,r]=(0,l.useState)(xi),[i,a]=(0,l.useState)(Ci),[o,s]=(0,l.useState)(Ti),[c,u]=(0,l.useState)(Ni);(0,l.useEffect)(()=>{Wi(e.t===`local`?{t:`local`,kind:e.kind}:e.t===`ai`?{t:`ai`}:null)},[e]);let d=(0,l.useCallback)(()=>{location.hash&&history.replaceState(null,``,location.pathname+location.search),t(e=>(e.t===`online`&&e.link.close(),{t:`home`}))},[]),f=(0,l.useCallback)((e,n,r)=>i=>t({t:`online`,role:e,kind:n,link:i,resume:r}),[]),p=(0,l.useCallback)(e=>{t(t=>(t.t===`online`&&t.link.close(),{t:`room`,role:e.role,kind:e.kind,resume:e}))},[]);return(0,V.jsxDEV)(V.Fragment,{children:[(0,V.jsxDEV)(Vr,{},void 0,!1,{fileName:$d,lineNumber:155,columnNumber:7},this),e.t===`home`&&(0,V.jsxDEV)(mu,{name:n,onName:e=>{r(e),Si(e)},level:i,onLevel:e=>{a(e),wi(e)},side:c,onSide:e=>{u(e),Pi(e)},kind:o,onKind:e=>{s(e),Ei(e)},onPick:e=>{e===`ai`?(Bi(null),t({t:`ai`,kind:o,level:i})):e===`local`?t({t:`local`,kind:o}):(Hi(null),t({t:`room`,role:e,kind:e===`host`?o:null}))},onResume:e=>t(e.t===`ai`?{t:`ai`,kind:e.save.kind,level:e.save.level,resume:e.save}:{t:`room`,role:e.session.role,kind:e.session.kind,resume:e.session})},void 0,!1,{fileName:$d,lineNumber:157,columnNumber:9},this),e.t===`local`&&(0,V.jsxDEV)(qd,{kind:e.kind,onExit:d},e.kind,!1,{fileName:$d,lineNumber:214,columnNumber:9},this),e.t===`ai`&&(0,V.jsxDEV)(Gd,{kind:e.kind,level:e.level,side:c,resume:e.resume,onExit:d},void 0,!1,{fileName:$d,lineNumber:217,columnNumber:9},this),e.t===`relay`&&(0,V.jsxDEV)(ea,{code:e.code,onHome:d},void 0,!1,{fileName:$d,lineNumber:225,columnNumber:32},this),e.t===`room`&&(0,V.jsxDEV)(fa,{role:e.role,initial:e.code,resuming:!!e.resume,onReady:f(e.role,e.kind,e.resume),onManual:()=>t({t:`connect`,role:e.role,kind:e.kind,resume:e.resume}),onBack:d},void 0,!1,{fileName:$d,lineNumber:227,columnNumber:9},this),e.t===`connect`&&(0,V.jsxDEV)($i,{role:e.role,initial:e.code,resuming:!!e.resume,onReady:f(e.role,e.kind,e.resume),onBack:d},void 0,!1,{fileName:$d,lineNumber:244,columnNumber:9},this),e.t===`online`&&(0,V.jsxDEV)(Qd,{link:e.link,role:e.role,kind:e.kind,name:n.trim(),resume:e.resume,onExit:d,onReconnect:p},void 0,!1,{fileName:$d,lineNumber:253,columnNumber:9},this)]},void 0,!0,{fileName:$d,lineNumber:154,columnNumber:5},this)}var nf=`/Users/kyun/Code/kyun/KyunTests/_Frontend/ice-board/src/main.tsx`;du(),(0,u.createRoot)(document.getElementById(`root`)).render((0,V.jsxDEV)(l.StrictMode,{children:(0,V.jsxDEV)(tf,{},void 0,!1,{fileName:nf,lineNumber:11,columnNumber:5},void 0)},void 0,!1,{fileName:nf,lineNumber:10,columnNumber:3},void 0));