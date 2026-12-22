import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../src/services/aiCheck.js';

describe('Рішення за даними ШІ', () => {
  const claim = { category: 'military', fullName: 'Бондар Андрій Олегович', docTail: '3940' };
  const doc = {
    isDocument: true, category: 'military', readable: true, fullName: 'БОНДАР Андрій Олегович',
    docNumber: 'АА 513940', expiresOn: '', isSpecimen: false, suspicious: false,
  };
  const now = new Date('2026-12-22');
  const verdict = (patch, opts) => decide({ ...doc, ...patch }, claim, { now, ...opts }).verdict;

  test('усе збігається — підтверджено', () => assert.equal(verdict({}), 'approve'));
  test('не документ, нечітке, інший тип, прострочений — відхилено', () => {
    for (const p of [{ isDocument: false }, { readable: false }, { category: 'student' }, { expiresOn: '2026-01-01' }]) {
      assert.equal(verdict(p), 'reject');
    }
  });
  test('сумніви — адміністратору', () => {
    for (const p of [{ fullName: 'Інша Людина' }, { docNumber: '111111' }, { suspicious: true }, { isSpecimen: true }, { expiresOn: 'колись' }]) {
      assert.equal(verdict(p), 'manual');
    }
  });
  test('зразки дозволяються лише за прапорцем', () => assert.equal(verdict({ isSpecimen: true }, { allowSamples: true }), 'approve'));
});
