# 세계 국기·수도 퀴즈

국기를 보고 나라 이름이나 수도를 맞히는 웹 퀴즈입니다. 대륙 맞히기 모드와 대륙별 모드도 포함되어 있습니다.

- 실행: https://wooramii.github.io/flag-quiz/
- 구성: 3스테이지, 총 22문제, 모드별 랭킹과 걸린 시간 기록

## 파일 구조

```text
index.html   화면 구조
style.css    디자인
data.js      나라·수도·대륙 데이터
logic.js     문제 생성·랭킹·모드 규칙
app.js       화면 렌더링과 게임 진행
fireworks.gif 결과 화면 폭죽 이미지
tests/       로직 테스트
```

## 테스트

Node.js에서 다음 명령을 실행합니다.

```sh
node --test tests/logic.test.mjs
```
