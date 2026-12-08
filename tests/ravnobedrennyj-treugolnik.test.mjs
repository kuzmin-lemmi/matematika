// Автотест темы «Равнобедренный треугольник» на сайте. Общие проверки (режимы, 30 вариантов,
// доска, тренажёр) делает тест-контракт конструктора; здесь — НЕЗАВИСИМОЕ решение: ответ считает
// сам тест, а не код материала, иначе тест повторит ошибку материала.
//
// Обозначения темы: AB = AC — боковые стороны, BC — основание, A — вершина;
// углы при основании B и C равны.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadMaterial } from './helpers.mjs';

const SLUG = 'ravnobedrennyj-treugolnik';

test('живая доска: складывание и возврат вершины на ось', t => {
  const { window: w, errors } = open(t, '?mode=board');
  const board = w.APP.board;
  board.go(3, 0);
  assert.equal(board.model.fold, 0);
  board.next();
  assert.equal(board.model.fold, 1, 'движущаяся половина полностью наложилась');
  board.again();
  assert.equal(board.model.fold, 1);
  board.prev();
  assert.equal(board.model.fold, 0);

  board.go(4, 0);
  assert.equal(board.model.dx, 0);
  const onAxis = board.handles.find(handle => handle.id === 'apex').at;
  board.next();
  assert.notEqual(board.model.dx, 0, 'опыт показывает отличие от симметричной фигуры');
  assert.match(w.document.getElementById('bA').textContent, /расходятся|разные|разошлись|не совпадают/i);
  const { w: halfBase } = board.model;
  board.drag('apex', onAxis);
  assert.equal(board.model.dx, 0);
  assert.equal(board.model.w, halfBase);
  assert.match(w.document.getElementById('bA').textContent, /совпали|совпадают|совпал/i);
  assert.deepEqual(errors, []);
});

// Ответ задания: value — что ввести в тренажёр, key — запись в ключе раздатки.
function solve(t) {
  switch (t.type) {
    case 'baseAngles': {
      const n = (180 - t.top) / 2;
      return { value: { n, d: 1 }, key: String(n) };
    }
    case 'vertexAngle': {
      const n = 180 - 2 * t.ang;
      return { value: { n, d: 1 }, key: String(n) };
    }
    case 'lateralByP': {
      const n = (t.P - t.base) / 2;
      return { value: { n, d: 1 }, key: String(n) };
    }
    case 'baseByP': {
      const n = t.P - 2 * t.side;
      return { value: { n, d: 1 }, key: String(n) };
    }
    case 'medianAngle': {
      const n = 90 - t.ang;
      return { value: { n, d: 1 }, key: String(n) };
    }
    case 'criterion': {
      const iso = t.a === t.b || t.b === t.c || t.a === t.c;
      return { value: iso ? 'yes' : 'no', key: iso ? 'yes' : 'no' };
    }
  }
  throw new Error('Нет независимого решения для типа ' + t.type);
}

function open(t, query = '') {
  const m = loadMaterial(SLUG, { query });
  t.after(m.close);
  return m;
}

test('генератор: независимое решение совпадает с ответом материала', t => {
  const { APP } = open(t).window;
  for (const type of Object.keys(APP.TYPES)) {
    const rnd = APP.mulberry32(type.length * 977 + 31);
    for (let i = 0; i < 250; i++) {
      const task = APP.generate(type, rnd), e = solve(task);
      assert.ok(APP.TYPES[type].same(task, e.value), `${type}: ${JSON.stringify(task)}`);
      assert.equal(APP.TYPES[type].key(task), e.key, `${type}: запись ответа`);
      if (e.value && typeof e.value === 'object') {
        assert.ok(Number.isInteger(e.value.n) && e.value.n > 0, `${type}: ответ — целое положительное число`);
      }
      if (type === 'criterion') {
        assert.equal(task.a + task.b + task.c, 180, 'сумма углов 180°');
        assert.ok(!(task.a === task.b && task.b === task.c), 'равносторонний случай не тренируется');
      }
      for (const trap of APP.TYPES[type].traps(task)) {
        assert.notEqual(trap.key, e.key, `${type}: ловушка не совпадает с ответом`);
        assert.doesNotMatch(String(trap.html), /undefined|NaN|\[object Object\]/, `${type}: ловушка читается`);
      }
    }
  }
});

test('ловушки: каждая получается при типичной ошибке, а не случайно', t => {
  const { APP } = open(t).window;
  for (const type of Object.keys(APP.TYPES)) {
    const T = APP.TYPES[type];
    const rnd = APP.mulberry32(type.length * 131 + 7);
    for (let i = 0; i < 120; i++) {
      const task = APP.generate(type, rnd), e = solve(task);
      for (const trap of T.traps(task)) {
        assert.notEqual(trap.key, e.key);
        const x = T.input === 'choice' ? trap.key : APP.parseQ(trap.key);
        assert.ok(x, `${type}: ловушку «${trap.key}» можно разобрать`);
        const r = T.wrong(task, x);
        assert.notEqual(r.cat, 'calc', `${type}: ловушка «${trap.key}» объясняется как типичная ошибка`);
        assert.match(r.msg, /\d/, `${type}: в объяснении есть вычисление`);
        assert.doesNotMatch(r.msg, /undefined|NaN|\[object Object\]/, `${type}: объяснение читается`);
      }
    }
  }
});

test('раздатка: ключ 30 вариантов совпадает с независимым решением', t => {
  const { APP } = open(t, '?mode=print').window;
  const seen = new Set();
  for (let i = 0; i < 30; i++) {
    const n = 1000 + i * 293, v = APP.makeVariant(n);
    assert.equal(v.label, `${APP.GEN_VERSION}-${n}`);
    assert.deepEqual([...v.answers], [...v.tasks].map(x => solve(x).key));
    assert.equal(v.answers.length, 6, 'в варианте шесть заданий');
    assert.equal(new Set(v.answers).size, v.answers.length, 'ответы заданий различны');
    assert.equal(v.word.length, v.tasks.length, 'в слове столько букв, сколько заданий');
    assert.ok(v.bank.length > v.tasks.length, 'в таблице букв есть ловушки');
    const signature = JSON.stringify(v.tasks);
    assert.ok(!seen.has(signature), 'варианты различны');
    seen.add(signature);
    const bank = new Map(v.bank.map(x => [x.key, x.letter]));
    v.answers.forEach((a, k) => assert.equal(bank.get(a), v.word[k], 'верный ответ даёт букву слова'));
  }
});

test('печать: короткий набор листов собирается без ошибок', t => {
  for (const kind of ['word', 'exit', 'test']) {
    const { window: w, errors } = open(t, `?mode=print&kind=${kind}`);
    w.APP.print.nums = [4817, 1234, 5555];
    w.APP.print.draw();
    const html = w.document.getElementById('pSheets').innerHTML;
    assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/, `лист ${kind}`);
    assert.ok(html.includes('class="page'), `лист ${kind} нарисован`);
    assert.deepEqual(errors, [], `лист ${kind}: без ошибок`);
  }
});

test('тренажёр: независимый ответ принимается в каждом разделе', t => {
  const { window: w, errors } = open(t, '?mode=home');
  const h = w.APP.home;
  for (let level = 0; level < w.APP.SECTIONS.length; level++) {
    h.start({ level, seed: 7 + level });
    for (let k = 0; k < 10; k++) {
      const r = h.check(solve(h.state.task).value);
      assert.ok(r && r.ok, `раздел ${level + 1}, задание ${k + 1}: ${r?.msg}`);
      h.next();
    }
  }
  assert.deepEqual(errors, []);
});

test('тренажёр: типичные ошибки называются по имени', t => {
  const { window: w } = open(t, '?mode=home');
  const h = w.APP.home;
  const ask = (task, value) => {
    h.start({ level: 0, seed: 1 });
    Object.assign(h.state, { task, wait: false, taskDone: false });
    return h.check(value);
  };

  // забыл разделить сумму углов при основании на 2
  let r = ask({ type: 'baseAngles', top: 40 }, { n: 140, d: 1 });
  assert.equal(r.cat, 'nohalf');
  assert.match(r.msg, /\d/);

  // вычел только один угол при основании
  r = ask({ type: 'vertexAngle', ang: 50 }, { n: 130, d: 1 });
  assert.equal(r.cat, 'onebase');
  assert.match(r.msg, /\d/);

  // нашёл сумму двух боковых сторон, но не разделил на 2
  r = ask({ type: 'lateralByP', P: 30, base: 8 }, { n: 22, d: 1 });
  assert.equal(r.cat, 'nohalf');
  assert.match(r.msg, /\d/);

  // вычел одну боковую сторону вместо двух
  r = ask({ type: 'baseByP', P: 30, side: 12 }, { n: 18, d: 1 });
  assert.equal(r.cat, 'side');
  assert.match(r.msg, /\d/);

  // взял весь угол при вершине вместо половины
  r = ask({ type: 'medianAngle', ang: 70 }, { n: 40, d: 1 });
  assert.equal(r.cat, 'median');
  assert.match(r.msg, /\d/);

  // не увидел двух равных углов
  r = ask({ type: 'criterion', a: 50, b: 50, c: 80 }, 'no');
  assert.equal(r.cat, 'criterion');
  assert.match(r.msg, /\d/);
});

test('настройки: короткий набор листов и показов, без бланка ОГЭ', t => {
  const { APP } = open(t).window;
  assert.equal(APP.GEN_VERSION, 1);
  assert.equal(APP.CONFIG.board.previewDelay, 2600);
  assert.deepEqual([...APP.CONFIG.print.formats], ['word', 'exit', 'test']);
  assert.deepEqual([...APP.CONFIG.board.shows], ['warmup', 'dictation', 'truefalse']);
  assert.equal(APP.makeVariantOGE, undefined, 'в 7 классе бланка ОГЭ нет');
  for (const k of APP.CONFIG.print.formats) assert.ok(APP.SHEETS[k], `лист ${k}`);
  for (const k of APP.CONFIG.board.shows) assert.ok(APP.SHOWS[k]?.available(), `показ ${k}`);
});
