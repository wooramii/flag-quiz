/* 화면 렌더링과 게임 진행 */
let state = {};
const app = document.getElementById('app');
const flash = document.getElementById('flash');

/* ---------- 사운드 (Web Audio, 외부파일 불필요) ---------- */
let actx=null;
function beep(type){
  try{
    actx = actx || new (window.AudioContext||window.webkitAudioContext)();
    const now = actx.currentTime;
    const seq = type==='ok' ? [[660,0],[880,.09],[1175,.18]]
             : type==='no' ? [[300,0],[200,.12]]
             : [[523,0],[659,.12],[784,.24],[1047,.36]]; // win
    seq.forEach(([f,t])=>{
      const o=actx.createOscillator(), g=actx.createGain();
      o.type = type==='no'?'sawtooth':'triangle';
      o.frequency.value=f;
      o.connect(g); g.connect(actx.destination);
      g.gain.setValueAtTime(0.0001, now+t);
      g.gain.exponentialRampToValueAtTime(0.25, now+t+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now+t+0.22);
      o.start(now+t); o.stop(now+t+0.24);
    });
  }catch(e){}
}

/* ---------- 유틸 ---------- */

function newGame(){
  const mode = state.mode || 'classic';
  // 대륙별 모드는 대륙을 미리 고르지 않고, 문제마다 나라를 무작위로 뽑되
  // 그 나라와 같은 대륙 나라들로만 보기를 구성함
  const sourcePool = mode==='region' ? REGION_MODE_POOL : COUNTRIES;
  const picks = makePicks(sourcePool, TOTAL_Q);
  let idx=0, questions=[];
  STAGES.forEach((st,si)=>{
    for(let k=0;k<st.q;k++){
      const c = picks[idx++];

      if(mode==='continent'){
        const correct = continentOf(c);
        const wrongContinents = shuffle(CONTINENTS_KO.filter(x=>x!==correct)).slice(0,3);
        const options = shuffle([correct, ...wrongContinents]);
        questions.push({c, type:'continent', correct, options, stage:si, answer:null});
      }else{
        const type = Math.random()<0.5 ? 'country' : 'capital';
        // 대륙별 모드: 오답 후보를 정답과 같은 대륙 나라로만 제한
        const pool = mode==='region'
          ? COUNTRIES.filter(x=>x!==c && continentOf(x)===continentOf(c))
          : COUNTRIES.filter(x=>x!==c);
        const wrong = pickDistractors(c, pool, 3);
        let correct, options;
        if(type==='country'){ // 국기 → 나라
          correct=c[0];
          options=shuffle([c[0], ...wrong.map(w=>w[0])]);
        }else{ // 나라 → 수도
          correct=c[1];
          options=shuffle([c[1], ...wrong.map(w=>w[1])]);
        }
        questions.push({c,type,correct,options,stage:si,answer:null});
      }
    }
  });
  state={name:state.name||'', mode, qi:0, correct:0, questions, startAt:Date.now(),
         stageCorrect:0, stageStart:0};
  renderQuestion();
}

/* ---------- 시작(모드 선택 + 이름 입력) ---------- */
function renderStart(){
  app.classList.remove('bg-og');
  if(!state.mode) state.mode = 'classic';
  const mode = state.mode;
  const m = MODES[mode];
  const rank = loadRank(mode);
  const modeTabs = `
    <div class="modetabs">
      ${Object.keys(MODES).map(key=>`
        <button class="modetab ${key===mode?'active':''}" data-mode="${key}">${MODES[key].label}</button>
      `).join('')}
    </div>`;

  const rulesHtml=`
    <div class="rules">
      <div class="rules-h">${m.rulesTitle}</div>
      <ul>
        ${m.rulesList.map(li=>`<li>${li}</li>`).join('')}
      </ul>
      <div class="rules-h mt">스테이지 (총 ${TOTAL_Q}문제)</div>
      <ul>
        ${STAGES.map((st,i)=>`<li><b>${st.name}</b> \u2014 ${st.q}문제 중 <b style="color:var(--gold)">${st.pass}개</b> 이상 맞히면 ${i===STAGES.length-1?'최종 승리!':'통과'}</li>`).join('')}
      </ul>
      <div class="rules-note">한 스테이지라도 통과하지 못하면 처음부터 다시 도전!</div>
    </div>`;
  app.innerHTML=`
    <img class="start-banner" src="og-image.png" alt="도훈이의 세계 수도 Song 퀴즈">
    <h1>세계 국기·수도 퀴즈</h1>
    <div class="sub">${m.desc}</div>
    ${modeTabs}
    ${rulesHtml}
    <input type="text" id="pname" maxlength="12" placeholder="플레이어 이름을 입력하세요"
           value="${escapeHtml(state.name||'')}">
    <button class="btn" id="startBtn">게임 시작</button>
    ${rank.length? `<h3 style="margin:22px 0 4px">최고 기록 (${m.label})</h3>`+rankTable(rank,-1):''}
    ${rank.length? `<button class="btn sec" id="resetBtn" style="margin-top:12px">이 모드 기록 리셋</button>`:''}
    <div class="muted">기록은 이 브라우저에 저장됩니다.</div>
  `;
  document.querySelectorAll('.modetab').forEach(b=>{
    b.onclick=()=>{ state.mode=b.dataset.mode; renderStart(); };
  });
  document.getElementById('startBtn').onclick=()=>{
    const v=document.getElementById('pname').value.trim();
    state.name = v || '익명';
    newGame();
  };
  document.getElementById('pname').addEventListener('keydown',e=>{if(e.key==='Enter')document.getElementById('startBtn').click();});
  const rb=document.getElementById('resetBtn');
  if(rb) rb.onclick=()=>{
    if(confirm('이 모드에 저장된 기록(랭킹)을 삭제할까요? 되돌릴 수 없습니다.')){
      localStorage.removeItem(rankKey(mode));
      renderStart();
    }
  };
}

function rankTable(list, meIdx){
  const medal=i=>['1위','2위','3위'][i]||(i+1)+'위';
  return `<table class="rank"><thead><tr><th>순위</th><th>이름</th>
    <th class="n">정답</th><th class="n">시간</th></tr></thead><tbody>`+
    list.slice(0,10).map((r,i)=>`<tr class="${i===meIdx?'me':''}">
      <td class="medal">${medal(i)}</td><td>${escapeHtml(r.name)}</td>
      <td class="n">${r.correct}/${r.total}</td><td class="n">${fmtTime(r.time)}</td></tr>`).join('')+
    `</tbody></table>`;
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}

/* ---------- 문제 화면 ---------- */
function renderQuestion(){
  app.classList.add('bg-og');
  const q=state.questions[state.qi];
  const st=STAGES[q.stage];
  const globalNo=state.qi+1;
  const elapsed=Date.now()-state.startAt;
  let qhtml;
  if(q.type==='country'){
    qhtml = `<div class="flagbox"><img src="${flagURL(q.c)}" alt="국기"
         onerror="this.style.background='#334';this.alt='국기 로드 실패'"></div>
       <div class="qtext">이 나라의 <span class="hl">이름</span>은 무엇일까요?</div>`;
  }else if(q.type==='capital'){
    qhtml = `<div class="flagbox"><img src="${flagURL(q.c)}" alt="국기"
         onerror="this.style.background='#334'"></div>
       <div class="qtext">이 나라의 <span class="hl">수도</span>는 어디일까요?</div>`;
  }else{ // continent
    qhtml = `<div class="flagbox"><img src="${flagURL(q.c)}" alt="국기"
         onerror="this.style.background='#334'"></div>
       <div class="qtext">이 나라는 <span class="hl">어느 대륙</span>일까요?</div>`;
  }
  app.innerHTML=`
    <div class="top"><span>${st.name} · 통과 ${st.pass}개</span>
       <span class="timer" id="timer">${fmtTime(elapsed)}</span>
       <span>문제 ${globalNo}/${TOTAL_Q} · 정답 ${state.correct}</span></div>
    <div class="bar"><div style="width:${globalNo/TOTAL_Q*100}%"></div></div>
    ${qhtml}
    <div class="opts" id="opts">
      ${q.options.map((o,i)=>`<button class="opt" data-i="${i}">${escapeHtml(o)}</button>`).join('')}
    </div>
    <button class="homelink" id="quitBtn">처음으로</button>`;
  document.querySelectorAll('.opt').forEach(b=>b.onclick=()=>choose(b, q));
  document.getElementById('quitBtn').onclick=()=>{
    if(confirm('지금 게임을 그만두고 처음 화면으로 갈까요? 진행 중인 기록은 저장되지 않습니다.')){
      clearInterval(timerIv);
      renderStart();
    }
  };
}

let timerIv=null;
function startTimer(){
  clearInterval(timerIv);
  timerIv=setInterval(()=>{const t=document.getElementById('timer');
    if(t)t.textContent=fmtTime(Date.now()-state.startAt); else clearInterval(timerIv);},1000);
}

function choose(btn, q){
  if(q.answer!==null) return;
  const picked=btn.textContent;
  q.answer=picked;
  const isOk=picked===q.correct;
  document.querySelectorAll('.opt').forEach(b=>{
    b.onclick=null;
    if(b.textContent===q.correct) b.classList.add('correct');
    else if(b===btn) b.classList.add('wrong');
    else b.classList.add('dim');
  });
  if(isOk){state.correct++; beep('ok'); flashFx('ok');}
  else{beep('no'); flashFx('no');}
  setTimeout(nextStep, 950);
}
function flashFx(type){flash.className='flash '+type; setTimeout(()=>flash.className='flash',500);}

function nextStep(){
  const cur=state.questions[state.qi];
  const nx=state.questions[state.qi+1];
  const stageEnd = !nx || nx.stage!==cur.stage;
  if(stageEnd){ renderStageResult(cur.stage); }
  else { state.qi++; renderQuestion(); }
}

/* ---------- 스테이지 결과 ---------- */
function typeLabel(t){ return t==='country'?'나라' : t==='capital'?'수도' : '대륙'; }

function renderStageResult(si){
  app.classList.add('bg-og');
  const st=STAGES[si];
  const qs=state.questions.filter(q=>q.stage===si);
  const got=qs.filter(q=>q.answer===q.correct).length;
  const passed=got>=st.pass;
  const isLast=si===STAGES.length-1;
  const rows=qs.map(q=>{
    const ok=q.answer===q.correct;
    return `<tr><td><img class="rimg" src="${flagURL(q.c)}" onerror="this.style.background='#334'"></td>
      <td>${typeLabel(q.type)}</td><td>${escapeHtml(q.c[0])}</td>
      <td class="${ok?'o':'x'}">${ok?'○':'✕'} ${escapeHtml(q.answer||'-')}</td>
      <td>${escapeHtml(q.correct)}</td></tr>`;
  }).join('');
  const table=`<table><thead><tr><th>국기</th><th>유형</th><th>나라</th>
    <th>내 선택</th><th>정답</th></tr></thead><tbody>${rows}</tbody></table>`;

  if(!passed){ return renderGameOver(table, st, got); }
  if(isLast){ return renderWin(table); }

  app.innerHTML=`
    <div class="center"><div class="big win">${st.name} 통과!</div>
      <div class="sub">${qs.length}문제 중 <b style="color:var(--gold)">${got}</b>개 정답 (통과 ${st.pass}개)</div></div>
    ${table}
    <button class="btn" id="nextStage" style="margin-top:16px">다음 스테이지로 →</button>`;
  document.getElementById('nextStage').onclick=()=>{state.qi++; renderQuestion();};
}

/* ---------- 실패 ---------- */
function renderGameOver(table, st, got){
  app.classList.add('bg-og');
  clearInterval(timerIv);
  const time=Date.now()-state.startAt;
  const meIdx=addRecord(state.mode, {name:state.name,correct:state.correct,total:TOTAL_Q,time,date:Date.now()});
  app.innerHTML=`
    <div class="center">
      <div class="big lose">처음부터 다시해볼까?</div>
      <div class="sub">${st.name}에서 아쉽게 탈락 (${got}/${st.q}, 통과 ${st.pass}개 필요)</div>
      <div class="stat">
        <div><b>${state.correct}/${TOTAL_Q}</b><span>총 정답</span></div>
        <div><b>${fmtTime(time)}</b><span>걸린 시간</span></div>
      </div>
    </div>
    ${table}
    <h3 style="margin:20px 0 4px">최고 기록</h3>
    ${rankTable(loadRank(state.mode), meIdx)}
    <div class="row2">
      <button class="btn" id="retry">다시 도전</button>
      <button class="btn sec" id="home">처음 화면</button>
    </div>`;
  document.getElementById('retry').onclick=newGame;
  document.getElementById('home').onclick=renderStart;
}

/* ---------- 승리 ---------- */
function renderWin(table){
  app.classList.add('bg-og');
  clearInterval(timerIv);
  beep('win');
  const time=Date.now()-state.startAt;
  const meIdx=addRecord(state.mode, {name:state.name,correct:state.correct,total:TOTAL_Q,time,date:Date.now()});
  const best=loadRank(state.mode)[0];
  const isBest = best && best.name===state.name && best.correct===state.correct && best.time===time && meIdx===0;
  app.innerHTML=`
    <div class="center">
      <div class="big win">성공~! 🎉</div>
      <div class="sub">${escapeHtml(state.name)}님, 모든 스테이지 클리어!${isBest?' <b style="color:var(--gold)">신기록!</b>':''}</div>
      <img class="fw" src="${FW}" alt="폭죽">
      <div class="stat">
        <div><b>${state.correct}/${TOTAL_Q}</b><span>총 정답</span></div>
        <div><b>${fmtTime(time)}</b><span>걸린 시간</span></div>
      </div>
    </div>
    ${table}
    <h3 style="margin:20px 0 4px">최고 기록</h3>
    ${rankTable(loadRank(state.mode), meIdx)}
    <div class="row2">
      <button class="btn" id="again">새로운 게임 하기</button>
      <button class="btn sec" id="home">처음 화면</button>
    </div>`;
  document.getElementById('again').onclick=newGame;
  document.getElementById('home').onclick=renderStart;
}

/* 타이머는 문제 렌더 후 항상 켜기 */
const _rq=renderQuestion;
renderQuestion=function(){_rq();startTimer();};

renderStart();
