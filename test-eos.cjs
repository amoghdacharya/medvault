global.process = { env: {} };
global.window = global;
global.global = global;
const noop = function() {};
const qnt = global.Bare ? queueMicrotask : process.nextTick.bind(process);
console.log("Success");
