// rust/casos/<fn>.json (grabados por grabar-casos.mjs) → inputs.jsonl de rust-anything.
//   node rust/ra/casos-a-inputs.mjs <salida.jsonl> fn1 fn2 …
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const casos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'casos');
const [salida, ...fns] = process.argv.slice(2);
const conv = (x) => {
  if (x && typeof x === 'object' && !Array.isArray(x) && typeof x.$js === 'string')
    return x.$js === 'undefined' ? { $undefined: true } : { $num: x.$js };
  if (Array.isArray(x)) return x.map(conv);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, conv(v)]));
  return x;
};
const lineas = [];
for (const fn of fns) {
  // hallazgos se graba como (checklist, respuestas)
  for (const c of JSON.parse(fs.readFileSync(path.join(casos, fn + '.json'), 'utf8')).casos) lineas.push(JSON.stringify({ fn, args: conv(c.args) }));
}
fs.writeFileSync(salida, lineas.join('\n') + '\n');
console.log(lineas.length, 'entradas →', salida);
