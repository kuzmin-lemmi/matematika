// Автотест темы «Сумма углов треугольника и внешний угол» на сайте.
// Общие проверки делает тест-контракт конструктора; здесь — НЕЗАВИСИМОЕ решение каждого типа,
// проверка 30 вариантов раздатки, тренажёра, типичных ошибок и законов живой доски.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadMaterial } from './helpers.mjs';

const SLUG = 'summa-uglov-treugolnika';
const EXIST_KEY = { acute: 'остроугольный', right: 'прямоугольный', obtuse: 'тупоугольный', no: 'не существует' };

function solve(t) {
  if (t.type === 'exist') {
    const s = t.a + t.b;
    let form;
    if (s >= 180) form = 'no';
    else {
      const m = Math.max(t.a, t.b, 180 - s);
      form = m === 90 ? 'right' : m > 90 ? 'obtuse' : 'acute';
    }
    return { value: form, key: EXIST_KEY[form] };
  }
  let n;
  if (t.type === 'third') n = 180 - t.a - t.b;
  else if (t.type === 'right') n = 90 - t.a;
  else if (t.type === 'iso') n = t.form === 'base' ? (180 - t.top) / 2 : 180 - 2 * t.base;
  else if (t.type === 'ext') n = t.a + t.c;
  else if (t.type === 'ext_in') n = t.ext - t.a;
  else if (t.type === 'ext_iso') n = t.form === 'atBase' ? 180 - 2 * (180 - t.extBase) : t.extTop / 2;
  else if (t.type === 'ratio') {
    const u = 180 / (t.p + t.q + t.r);
    n = u * (t.which === 'max' ? t.r : t.which === 'min' ? t.p : t.q);
  } else {
    throw new Error('Нет независимого решения для типа ' + t.type);
  }
  return { value: { n, d: 1 }, key: String(n) };
}

function open(t, query = '') {
  const m = loadMaterial(SLUG, { query });
  t.after(m.close);
  return m;
}

test('генератор: независимое решение совпадает с ответом материала', t => {
  const { APP } = open(t).window;
  for (const type of Object.keys(APP.TYPES)) {
    const rnd = APP.mulberry32(type.length * 977 + 19);
    for (let i = 0; i < 250; i++) {
      const task = APP.generate(type, rnd), e = solve(task);
      assert.ok(APP.TYPES[type].same(task, e.value), `${type}: ${JSON.stringify(task)}`);
      assert.equal(APP.TYPES[type].key(task), e.key, `${type}: запись ответа`);
      if (e.value.n != null) assert.ok(Number.isInteger(e.value.n) && e.value.n > 0 && e.value.n < 180, `${type}: целые градусы 1..179`);
      for (const trap of APP.TYPES[type].traps(task)) {
        assert.notEqual(trap.key, e.key, `${type}: ловушка не совпадает с ответом`);
      }
    }
  }
});

test('раздатка: ключ 30 вариантов совпадает с независимым решением', t => {
  const { APP } = open(t, '?mode=print').window;
  for (let i = 0; i < 30; i++) {
    const n = 1000 + i * 293, v = APP.makeVariant(n);
    assert.deepEqual([...v.answers], [...v.tasks].map(x => solve(x).key));
    assert.equal(new Set(v.answers).size, v.answers.length, 'ответы в варианте различны');
  }
});

test('тренажёр: независимый ответ принимается в каждом разделе', t => {
  const { window: w, errors } = open(t, '?mode=home');
  const h = w.APP.home;
  for (let level = 0; level < w.APP.SECTIONS.length; level++) {
    h.start({ level, seed: 17 + level });
    for (let k = 0; k < 10; k++) {
      const r = h.check(solve(h.state.task).value);
      assert.ok(r.ok, `раздел ${level + 1}: ${r.msg}`);
      h.next();
    }
  }
  assert.deepEqual(errors, []);
});

test('тренажёр: типичные ошибки называются адресно', t => {
  const { window: w } = open(t, '?mode=home');
  const h = w.APP.home;
  const ask = (task, n) => {
    h.start({ level: 0, seed: 1 });
    Object.assign(h.state, { task, wait: false, taskDone: false });
    return h.check({ n, d: 1 });
  };
  // забыл вычесть сумму двух углов из 180°
  let r = ask({ type: 'third', a: 50, b: 60, c: 70 }, 110);
  assert.equal(r.cat, 'sum2');
  // в прямоугольном вычел из 180° вместо 90°
  r = ask({ type: 'right', a: 35, b: 55 }, 145);
  assert.equal(r.cat, 'forgot90');
  // в равнобедренном забыл разделить (180 - top) на 2
  r = ask({ type: 'iso', form: 'base', top: 40, base: 70 }, 140);
  assert.equal(r.cat, 'nohalf');
  // нашёл внутренний угол вместо внешнего
  r = ask({ type: 'ext', a: 45, c: 65, b: 70, ext: 110 }, 70);
  assert.equal(r.cat, 'inner');
  // сложил внешний и внутренний вместо вычитания
  r = ask({ type: 'ext_in', a: 40, c: 65, b: 75, ext: 105 }, 145);
  assert.equal(r.cat, 'ext_add');
});

test('живая доска: сумма углов 180° при движении вершины и контрпример', t => {
  const { window: w } = open(t, '?mode=board');
  const B = w.APP.board;

  // Шаг 1: тянем вершину C — сумма трёх показанных углов всегда 180°
  B.go(0, 1);
  for (const [x, y] of [[150, 90], [320, 75], [490, 140], [220, 200]]) {
    B.drag('c', { x, y });
    const html = w.document.getElementById('bStage').innerHTML;
    const m = html.match(/(\d+)° \+ (\d+)° \+ (\d+)°/);
    assert.ok(m, 'три угла подписаны');
    assert.equal(+m[1] + +m[2] + +m[3], 180, 'сумма углов равна 180°');
  }

  // Шаг 4 (индекс 3): при 90° + 95° треугольника нет
  B.go(3, 1);
  assert.match(w.document.getElementById('bStage').innerHTML, /Треугольника нет/);
  B.set('angA', 50);
  B.set('angB', 60);
  assert.match(w.document.getElementById('bStage').innerHTML, /= 70°/);

  // Шаг 7 (индекс 6): внешний угол равен сумме двух несмежных
  B.go(6, 1);
  const mExt = w.document.getElementById('bStage').innerHTML.match(/(\d+)° \+ (\d+)° = (\d+)°/);
  assert.ok(mExt);
  assert.equal(+mExt[1] + +mExt[2], +mExt[3]);
});
