import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MENU, money, total } from '../src/menu.js';

test('нийт үнийг зөв нэмнэ', () => {
  assert.equal(total([{ id: 'suutei-tsai', count: 2 }, { id: 'boortsog', count: 1 }]), 5500);
});

test('цэсэнд байхгүй зүйлд алдаа өгнө', () => {
  assert.throws(() => total([{ id: 'pizza', count: 1 }]), /Цэсэнд алга/);
});

test('үнийг мянгатаар нь таслана', () => {
  assert.equal(money(2000), '2,000 ₮');
  assert.equal(money(1250000), '1,250,000 ₮');
});

test('цэсийн id давхардахгүй', () => {
  assert.equal(new Set(MENU.map((m) => m.id)).size, MENU.length);
});
