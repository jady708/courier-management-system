/**
 * A tiny test runner (no install needed): open tests/index.html in a browser.
 */
(function (global) {
  'use strict';

  const tests = [];

  global.test = (name, fn) => tests.push({ name, fn });

  global.assert = {
    equal(actual, expected, msg = '') {
      if (actual !== expected) throw new Error(`${msg} expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    },
    ok(value, msg = 'expected value to be truthy') {
      if (!value) throw new Error(msg);
    },
    throws(fn, pattern) {
      try {
        fn();
      } catch (err) {
        if (pattern && !pattern.test(err.message)) throw new Error(`threw "${err.message}", expected ${pattern}`);
        return err;
      }
      throw new Error('expected function to throw');
    },
    async rejects(promise, pattern) {
      try {
        await promise;
      } catch (err) {
        if (pattern && !pattern.test(err.message)) throw new Error(`rejected with "${err.message}", expected ${pattern}`);
        return err;
      }
      throw new Error('expected promise to reject');
    },
  };

  global.runTests = async function runTests() {
    const out = document.getElementById('results');
    let passed = 0;
    for (const t of tests) {
      const row = document.createElement('li');
      try {
        await t.fn();
        passed++;
        row.className = 'pass';
        row.textContent = `✓ ${t.name}`;
      } catch (err) {
        row.className = 'fail';
        row.textContent = `✗ ${t.name} — ${err.message}`;
        console.error(t.name, err);
      }
      out.appendChild(row);
    }
    const summary = document.getElementById('summary');
    summary.textContent = `${passed} / ${tests.length} passed`;
    summary.className = passed === tests.length ? 'pass' : 'fail';
    global.TEST_RESULT = { passed, total: tests.length };
  };
})(window);
