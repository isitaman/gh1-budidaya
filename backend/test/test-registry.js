const fs = require('fs');
const path = require('path');
const assert = require('assert');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const src = read('api-core.gs') + '\n' + read('Api.gs');
const api = new Function(src + '\nreturn {API_ACTIONS, apiHandlers_};')();

const handlers = api.apiHandlers_();
assert.deepStrictEqual(Object.keys(handlers).sort(), api.API_ACTIONS.slice().sort());
api.API_ACTIONS.forEach(function (a) {
  assert.strictEqual(typeof handlers[a], 'function', 'handler bukan fungsi: ' + a);
});

// ping mengembalikan pong + time
const pong = handlers.ping({});
assert.strictEqual(pong.pong, true);
assert.strictEqual(typeof pong.time, 'number');

console.log('OK registry ' + api.API_ACTIONS.length + ' aksi');
