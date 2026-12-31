// node src/build.js → index.html 한 파일로 묶는다
const fs = require('fs'), read = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const safe = s => s.replace(/<\/script/gi, '<\\/script').replace(/\/\/# sourceMappingURL.*$/gm, '');
const dict = {}, icons = JSON.parse(read('icons.json'));
for (const line of require('./words.js').split('\n')) { const [name, words] = line.split(':'); if (!icons[name]) throw Error('그림 없음: ' + name); for (const w of words.split(' ')) dict[w] ??= name; }
const design = read('design.js').replace('{/*DICT*/}', () => JSON.stringify(dict)).replace('{/*ICON*/}', () => JSON.stringify(icons));
const html = read('page.html')
  .replace('/*ENGINE*/', () => safe(read('engine.js')))
  .replace('/*DESIGN*/', () => '/* Fluent Emoji High Contrast (MIT, Microsoft) */\n' + safe(design))
  .replace('/*EDIT*/', () => safe(read('edit.js')))
  .replace('/*PROMPTS*/', () => read('prompts.js').trim())
  .replace('/*PPTX*/', () => '/* PptxGenJS 3.12.0 (MIT, Brent Ely), JSZip (MIT). THIRD-PARTY-NOTICES.md */\n' + safe(read('vendor/pptxgen.min.js')));
for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(m[1]);
fs.writeFileSync(__dirname + '/../index.html', html); console.log('index.html', html.length, '낱말', Object.keys(dict).length);
