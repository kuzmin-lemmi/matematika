// Автотест темы «Площади: параллелограмм, треугольник, трапеция» на сайте.
// Общие проверки делает тест-контракт конструктора; здесь — НЕЗАВИСИМОЕ решение каждого типа,
// геометрическая проверка площади на клетках по точкам SVG и проверка законов живой доски.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadMaterial } from './helpers.mjs';

const SLUG = 'ploshchadi-figur';

function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
function frac(n, d = 1) { const g = gcd(n, d); return { n: n / g, d: d / g }; }
function keyOf(q) {
  if (q.d === 1) return String(q.n);
  if (q.d === 2) return `${Math.floor(q.n / 2)},5`;
  throw new Error('Неожиданный знаменатель: ' + q.d);
}

// Независимое решение каждого типа задачи
function solve(t) {
  if (t.type === 'pickh') return { value: t.labs[0], key: t.labs[0] };
  let q;
  if (t.type === 'para') q = frac(t.a * t.h);
  else if (t.type === 'para2') q = frac((t.form === 'toA' ? t.a : t.b) * t.h);
  else if (t.type === 'tri') q = frac(t.a * t.h, 2);
  else if (t.type === 'rtri') q = frac(t.a * t.b, 2);
  else if (t.type === 'trap') q = frac((t.a + t.b) * t.h, 2);
  else if (t.type === 'gridfig') {
    // Площадь многоугольника по формуле шнурования (Гаусса) напрямую из координат узлов t.pts
    let s2 = 0;
    for (let i = 0; i < t.pts.length; i++) {
      const [x1, y1] = t.pts[i], [x2, y2] = t.pts[(i + 1) % t.pts.length];
      s2 += x1 * y2 - x2 * y1;
    }
    q = frac(Math.abs(s2), 2);
  } else if (t.type === 'inv') {
    if (t.form === 'para') q = frac(t.S, t.a);
    else if (t.form === 'tri') q = frac(2 * t.S, t.a);
    else q = frac(2 * t.S, t.a + t.b);
  } else {
    throw new Error('Нет независимого решения для типа ' + t.type);
  }
  return { value: q, key: keyOf(q) };
}

function open(t, query = '') {
  const m = loadMaterial(SLUG, { query });
  t.after(m.close);
  return m;
}

test('генератор: независимое решение совпадает с ответом материала', t => {
  const { APP } = open(t).window;
  for (const type of Object.keys(APP.TYPES)) {
    const rnd = APP.mulberry32(type.length * 977 + 13);
    for (let i = 0; i < 250; i++) {
      const task = APP.generate(type, rnd), e = solve(task);
      assert.ok(APP.TYPES[type].same(task, e.value), `${type}: ${JSON.stringify(task)}`);
      assert.equal(APP.TYPES[type].key(task), e.key, `${type}: запись ответа`);
      for (const trap of APP.TYPES[type].traps(task)) {
        assert.notEqual(trap.key, e.key, `${type}: ловушка не совпадает с ответом`);
      }
    }
  }
});

test('чертежи на клетках: площадь многоугольника в SVG совпадает с ответом', t => {
  const { window: w } = open(t);
  const { APP } = w;
  const rnd = APP.mulberry32(2026);
  for (let i = 0; i < 60; i++) {
    const task = APP.generate('gridfig', rnd);
    const box = w.document.createElement('div');
    box.innerHTML = APP.TYPES.gridfig.sheet(task);
    const poly = box.querySelector('polygon.pf-fill');
    assert.ok(poly, 'многоугольник на клетках нарисован');
    const cell = +poly.getAttribute('data-cell');
    const pts = poly.getAttribute('points').trim().split(/\s+/).map(s => s.split(',').map(Number));
    let s2 = 0;
    for (let k = 0; k < pts.length; k++) {
      const [x1, y1] = pts[k], [x2, y2] = pts[(k + 1) % pts.length];
      s2 += x1 * y2 - x2 * y1;
    }
    const areaCells = Math.abs(s2) / (2 * cell * cell);
    const e = solve(task).value;
    assert.ok(Math.abs(areaCells - e.n / e.d) < 1e-6, `SVG площадь ${areaCells} ≠ ${e.n}/${e.d}`);
  }
});

test('раздатка и бланк ОГЭ: ключ 30 вариантов совпадает с независимым решением', t => {
  const { APP } = open(t, '?mode=print').window;
  for (let i = 0; i < 30; i++) {
    const n = 1000 + i * 293, v = APP.makeVariant(n), oge = APP.makeVariantOGE(n);
    assert.deepEqual([...v.answers], [...v.tasks].map(x => solve(x).key));
    assert.deepEqual([...oge.answers], [...oge.tasks].map(x => solve(x.t).key));
    assert.equal(new Set(v.answers).size, v.answers.length, 'ответы в варианте различны');
  }
});

test('тренажёр: независимый ответ принимается в каждом разделе', t => {
  const { window: w, errors } = open(t, '?mode=home');
  const h = w.APP.home;
  for (let level = 0; level < w.APP.SECTIONS.length; level++) {
    h.start({ level, seed: 11 + level });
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
  const ask = (task, val) => {
    h.start({ level: 0, seed: 1 });
    Object.assign(h.state, { task, wait: false, taskDone: false });
    return h.check(val);
  };
  // умножил стороны параллелограмма a * b
  let r = ask({ type: 'para', a: 8, h: 4, b: 6 }, { n: 48, d: 1 });
  assert.equal(r.cat, 'sides');
  // взял высоту не к тому основанию
  r = ask({ type: 'para2', form: 'toB', a: 10, b: 6, h: 4 }, { n: 40, d: 1 });
  assert.equal(r.cat, 'wrong_h');
  // забыл разделить на 2 в треугольнике
  r = ask({ type: 'tri', form: 'obtuse', a: 10, h: 5 }, { n: 50, d: 1 });
  assert.equal(r.cat, 'half');
  // вычел основания трапеции вместо суммы
  r = ask({ type: 'trap', form: 'iso', a: 10, b: 4, h: 6 }, { n: 18, d: 1 });
  assert.equal(r.cat, 'diff');
  // в обратной задаче для треугольника забыл умножить S на 2
  r = ask({ type: 'inv', form: 'tri', a: 8, b: 0, h: 6, S: 24 }, { n: 3, d: 1 });
  assert.equal(r.cat, 'twice');
});

test('живая доска: инвариантность площади и превращения на модели', t => {
  const { window: w } = open(t, '?mode=board');
  const B = w.APP.board;

  // Шаг 3 (индекс 2): наклон рамки от 90° до 30° уменьшает площадь ровно вдвое
  B.go(2, 0);
  const s90 = +w.document.getElementById('bStage').innerHTML.match(/S = ([\d,]+)/)[1].replace(',', '.');
  B.set('tilt', 30);
  const s30 = +w.document.getElementById('bStage').innerHTML.match(/S = ([\d,]+)/)[1].replace(',', '.');
  assert.ok(Math.abs(s30 - s90 / 2) < 0.05, `при 30° площадь ${s30} должна быть половиной от ${s90}`);

  // Шаг 4 (индекс 3): сдвиг верхнего основания параллелограмма не меняет площадь
  B.go(3, 1);
  const p0 = w.document.getElementById('bStage').innerHTML.match(/S = \d+ · \d+ = (\d+)/)[1];
  for (const x of [120, 480, 820]) {
    B.drag('shift', { x, y: 120 });
    const p1 = w.document.getElementById('bStage').innerHTML.match(/S = \d+ · \d+ = (\d+)/)[1];
    assert.equal(p1, p0, 'сдвиг параллелограмма не меняет площадь');
  }

  // Шаг 6 (индекс 5): движение вершины треугольника по рельсам не меняет площадь
  B.go(5, 1);
  const t0 = w.document.getElementById('bStage').innerHTML.match(/S = ½ · \d+ · \d+ = ([\d,]+)/)[1];
  for (const x of [150, 500, 860]) {
    B.drag('cx', { x, y: 120 });
    const t1 = w.document.getElementById('bStage').innerHTML.match(/S = ½ · \d+ · \d+ = ([\d,]+)/)[1];
    assert.equal(t1, t0, 'сдвиг вершины треугольника не меняет площадь');
  }

  // Шаг 9 (индекс 8): b = 0 → Треугольник (½ah), b = a → Параллелограмм (ah)
  B.go(8, 0);
  const a = B.model.a, h = B.model.h;
  B.set('morphB', 0);
  let html = w.document.getElementById('bStage').innerHTML;
  assert.match(html, /Треугольник/);
  assert.equal(+html.match(/S = ([\d,]+)/)[1].replace(',', '.'), a * h / 2);
  B.set('morphB', a);
  html = w.document.getElementById('bStage').innerHTML;
  assert.match(html, /Параллелограмм/);
  assert.equal(+html.match(/S = ([\d,]+)/)[1].replace(',', '.'), a * h);
});
