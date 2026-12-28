import { gzipSync } from 'node:zlib'; import fs from 'node:fs'; import path from 'node:path';
// Los modelos se publican también comprimidos (.bin.gz): el servidor no comprime application/octet-stream y en el móvil cuenta
export default { plugins: [{ name: 'modelos-gz', apply: 'build', closeBundle() { const d = path.resolve('dist/models'); for (const f of fs.readdirSync(d)) if (f.endsWith('.bin')) fs.writeFileSync(path.join(d, f + '.gz'), gzipSync(fs.readFileSync(path.join(d, f)), { level: 9 })); } }] };
