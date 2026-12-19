import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  calculateBudgetTier,
  calculateTotalBudget,
  formatEur,
  getCategoryBreakdown,
  getTierLabel,
} from '../src/lib/utils/budgetHelpers.ts';
import {
  inferProfileDefaultsFromEmail,
  issueOtpForEmail,
  validateEduEmail,
  verifyOtpForEmail,
} from '../src/lib/utils/eduValidator.ts';

describe('validateEduEmail', () => {
  it('accepts supported academic TLDs and normalizes case/whitespace', () => {
    const tr = validateEduEmail('  Student@KGTU.EDU.TR  ');
    assert.equal(tr.valid, true);
    assert.equal(tr.normalizedEmail, 'student@kgtu.edu.tr');
    assert.equal(tr.matchedTld, '.edu.tr');

    const lv = validateEduEmail('anna.ozola@lu.lv');
    assert.equal(lv.valid, true);
    assert.equal(lv.matchedTld, '.lv');

    const uk = validateEduEmail('bob@ox.ac.uk');
    assert.equal(uk.valid, true);
    assert.equal(uk.matchedTld, '.ac.uk');
  });

  it('rejects non-academic and malformed addresses', () => {
    assert.equal(validateEduEmail('').valid, false);
    assert.equal(validateEduEmail('user@gmail.com').valid, false);
    assert.equal(validateEduEmail('bad..email@rtu.lv').valid, false);
    assert.equal(validateEduEmail('@rtu.lv').valid, false);
    assert.equal(validateEduEmail('user@.edu.tr').valid, false);
  });
});

describe('inferProfileDefaultsFromEmail', () => {
  it('maps Latvian academic domains to Riga, Latvia and parses student name', () => {
    const profile = inferProfileDefaultsFromEmail('janis.berzins24@rtu.lv');
    assert.equal(profile.fullName, 'Janis Berzins');
    assert.equal(profile.hostCity, 'Riga');
    assert.equal(profile.hostCountry, 'Latvia');
  });
});

describe('OTP issue and verification lifecycle', () => {
  it('accepts a freshly issued 6-digit OTP once and rejects reuse', () => {
    const email = 'otp-happy@lu.lv';
    const issued = issueOtpForEmail(email);
    assert.match(issued.code, /^\d{6}$/);

    const ok = verifyOtpForEmail(email, ` ${issued.code.slice(0, 3)} ${issued.code.slice(3)} `);
    assert.equal(ok.ok, true);

    const reuse = verifyOtpForEmail(email, issued.code);
    assert.equal(reuse.ok, false);
  });

  it('locks out OTP after 5 failed attempts', () => {
    const email = 'otp-lock@rtu.lv';
    const issued = issueOtpForEmail(email);
    const wrong = issued.code === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i += 1) {
      assert.equal(verifyOtpForEmail(email, wrong).ok, false);
    }
    // 6th check deletes record even if code is correct
    assert.equal(verifyOtpForEmail(email, issued.code).ok, false);
  });
});

describe('budgetHelpers', () => {
  it('classifies Euro amounts into accurate tiers at boundaries', () => {
    assert.equal(calculateBudgetTier(0), 'under_100');
    assert.equal(calculateBudgetTier(99.99), 'under_100');
    assert.equal(calculateBudgetTier(100), '100_200');
    assert.equal(calculateBudgetTier(200), '100_200');
    assert.equal(calculateBudgetTier(200.01), '200_350');
    assert.equal(calculateBudgetTier(350), '200_350');
    assert.equal(calculateBudgetTier(350.01), '350_plus');
    assert.equal(calculateBudgetTier(Number.NaN), 'under_100');
  });

  it('sums totals safely ignoring negative or non-finite values', () => {
    const total = calculateTotalBudget([
      { cost_eur: 42.5 },
      { cost_eur: -10 },
      { cost_eur: Number.POSITIVE_INFINITY },
      { cost_eur: 17.255 },
    ]);
    assert.equal(total, 59.76);
  });

  it('computes category breakdown percentages and labels', () => {
    const breakdown = getCategoryBreakdown([
      { category: 'transport', cost_eur: 50 },
      { category: 'stay', cost_eur: 100 },
      { category: 'food', cost_eur: 50 },
    ]);
    assert.equal(breakdown.totalEur, 200);
    assert.equal(breakdown.transport.percentage, 25);
    assert.equal(breakdown.stay.percentage, 50);
    assert.equal(breakdown.food.percentage, 25);
    assert.equal(breakdown.activity.percentage, 0);
    assert.equal(breakdown.activity.count, 0);
    assert.equal(getTierLabel('100_200'), '€100 – €200');
    assert.match(formatEur(84), /84/);
  });
});
