/* 문제 생성·랭킹·모드 규칙 */
/* 오답(distractor) 3개를 뽑을 때 같은 대륙 · 헷갈리는 국기를 우선 사용 */
function pickDistractors(correct, pool, n){
  const cont = continentOf(correct);
  const conf = CONFUSABLE[correct[2]] || [];
  const used = new Set();
  const result = [];

  const tryAdd = (arr) => {
    for(const item of arr){
      if(result.length>=n) return;
      if(used.has(item)) continue;
      used.add(item); result.push(item);
    }
  };
  // 1순위: 잘 알려진 헷갈리는 국기
  tryAdd(shuffle(pool.filter(c=>conf.includes(c[2]))));
  // 2순위: 같은 대륙 (국기 색·구성이 비슷한 경우가 많음)
  tryAdd(shuffle(pool.filter(c=>continentOf(c)===cont)));
  // 3순위: 나머지 아무 나라
  tryAdd(shuffle(pool));
  return result.slice(0,n);
}

/* 대륙별 모드: 보기 4개를 전부 같은 대륙 안에서만 채울 수 있도록,
   나라 수가 4개 미만인 대륙(오세아니아)은 이 모드에서 아예 제외 */
const REGION_ELIGIBLE = CONTINENTS_KO.filter(r => COUNTRIES.filter(c=>continentOf(c)===r).length >= 4);
const REGION_MODE_POOL = COUNTRIES.filter(c => REGION_ELIGIBLE.includes(continentOf(c)));
/* 문제로 낼 나라 n개를 고름 (후보가 n보다 적을 일이 없도록 방어적으로 반복 채움) */
function makePicks(pool, n){
  if(pool.length===0) return [];
  let result=[];
  while(result.length<n){ result=result.concat(shuffle(pool)); }
  return result.slice(0,n);
}

const flagURL = c => "https://flagcdn.com/w320/"+c[2]+".png";
const STAGES = [
  {q:5, pass:3, name:"1스테이지"},
  {q:7, pass:5, name:"2스테이지"},
  {q:10,pass:8, name:"3스테이지"},
];
const TOTAL_Q = STAGES.reduce((a,s)=>a+s.q,0); // 22


const shuffle = a => {a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
function fmtTime(ms){const s=Math.floor(ms/1000);return Math.floor(s/60)+":"+String(s%60).padStart(2,'0');}

/* ---------- 랭킹 저장 (모드별로 분리 저장) ---------- */
function rankKey(mode){
  if(mode==='continent') return "flagquiz_ranking_continent_v1";
  if(mode==='region') return "flagquiz_ranking_region_v1";
  return "flagquiz_ranking_v1";
}
function loadRank(mode){try{return JSON.parse(localStorage.getItem(rankKey(mode)))||[]}catch(e){return[]}}
function saveRank(mode, list){localStorage.setItem(rankKey(mode), JSON.stringify(list.slice(0,20)))}
function addRecord(mode, rec){
  const list=loadRank(mode); list.push(rec);
  // 정렬: 정답 많은 순 → 시간 짧은 순
  list.sort((a,b)=> b.correct-a.correct || a.time-b.time);
  saveRank(mode, list);
  return list.findIndex(r=>r===rec);
}

/* ---------- 모드 설명 ---------- */
const MODES = {
  classic:{
    label:"클래식 모드",
    desc:"국기 100개국 · 나라/수도 맞히기 · 3스테이지",
    rulesTitle:"게임 방법",
    rulesList:[
      "국기를 보고 <b>나라 이름</b>을 맞히거나, 나라의 <b>수도</b>를 맞혀요.",
      "4개의 보기 중 정답 하나를 고르면 됩니다.",
      "오답 보기에는 <b>모양이 비슷한 국기</b>의 나라가 섞여 나와 더 헷갈리고 재미있어요!",
      "걸린 시간이 기록되니 빠르고 정확하게 도전하세요!"
    ]
  },
  continent:{
    label:"대륙 맞히기 모드 🆕",
    desc:"국기만 보고 소속 대륙을 맞히는 신규 모드",
    rulesTitle:"게임 방법 (신규)",
    rulesList:[
      "국기를 보고 이 나라가 <b>어느 대륙</b>에 속하는지 맞혀요.",
      "아시아·유럽·아프리카·북아메리카·남아메리카·오세아니아 중에서 골라요.",
      "대륙별로 국기 색과 무늬가 비슷한 경우가 많아서, 감으로도 맞힐 수 있어요!",
      "걸린 시간이 기록되니 빠르고 정확하게 도전하세요!"
    ]
  },
  region:{
    label:"대륙별 모드 🆕",
    desc:"문제마다 대륙이 무작위로 나오고, 보기는 항상 같은 대륙끼리만!",
    rulesTitle:"게임 방법 (신규)",
    rulesList:[
      "문제마다 나라가 무작위로 나오는데, <b>보기 4개는 모두 정답 나라와 같은 대륙</b> 나라들로만 구성돼요.",
      "예를 들어 정답이 유럽 나라면 오답 3개도 전부 유럽 나라예요. 대륙별 색·무늬 특징을 익히기 좋아요!",
      "나라 수가 너무 적은 대륙(오세아니아)은 보기를 채울 수 없어서 이 모드에서는 제외돼요.",
      "걸린 시간이 기록되니 빠르고 정확하게 도전하세요!"
    ]
  }
};

/* ---------- 게임 생성 ---------- */
