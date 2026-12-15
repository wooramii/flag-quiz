import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const context = vm.createContext({ console });
for (const file of ['data.js', 'logic.js']) {
  vm.runInContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), context);
}

test('나라 데이터와 전체 문제 수가 유지된다', () => {
  assert.equal(vm.runInContext('COUNTRIES.length', context), 100);
  assert.equal(vm.runInContext('TOTAL_Q', context), 22);
});

test('오답 보기는 정답을 제외한 서로 다른 3개 나라다', () => {
  const result = vm.runInContext(`
    (() => {
      const correct = COUNTRIES[0];
      const wrong = pickDistractors(correct, COUNTRIES.filter(c => c !== correct), 3);
      return { codes: wrong.map(c => c[2]), correctCode: correct[2] };
    })()
  `, context);
  assert.equal(result.codes.length, 3);
  assert.equal(new Set(result.codes).size, 3);
  assert.equal(result.codes.includes(result.correctCode), false);
});

test('시간 표시 형식이 유지된다', () => {
  assert.equal(vm.runInContext('fmtTime(75400)', context), '1:15');
});
