// Gera public/demo/conversas-exemplo.zip: exportação 100% INVENTADA (nomes, textos,
// fotos, áudios, documento e contato criados por este script) para o botão
// "Ver uma conversa de exemplo" e para os prints do README.
//
// Uso: npm run demo
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import {
  BlobWriter,
  TextReader,
  Uint8ArrayReader,
  ZipWriter,
} from '@zip.js/zip.js/lib/zip-core-native.js';

const OUT = 'public/demo/conversas-exemplo.zip';

// ---------- imagens (SVG → JPEG/WebP) ----------
const landscape = (sky1, sky2, sun, m1, m2, m3) => `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900">
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs>
  <rect width="1200" height="900" fill="url(#s)"/>
  <circle cx="860" cy="280" r="110" fill="${sun}" opacity=".95"/>
  <path d="M0 620 L230 380 L420 560 L640 300 L860 540 L1000 430 L1200 600 V900 H0Z" fill="${m1}"/>
  <path d="M0 720 L180 560 L380 690 L600 520 L820 700 L1030 580 L1200 690 V900 H0Z" fill="${m2}"/>
  <path d="M0 820 Q300 740 600 800 T1200 790 V900 H0Z" fill="${m3}"/>
</svg>`;

const coffee = `
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000">
  <rect width="1000" height="1000" fill="#c8a27a"/>
  <rect y="620" width="1000" height="380" fill="#8b5e3c"/>
  <ellipse cx="500" cy="700" rx="300" ry="60" fill="#f4efe9"/>
  <path d="M300 420 h400 v170 a200 160 0 0 1 -400 0z" fill="#fdfaf6"/>
  <path d="M700 460 a80 70 0 1 1 0 140" fill="none" stroke="#fdfaf6" stroke-width="36"/>
  <ellipse cx="500" cy="420" rx="200" ry="40" fill="#5b3a21"/>
  <path d="M440 330 q-30 -50 0 -100 M500 330 q-30 -50 0 -100 M560 330 q-30 -50 0 -100"
        stroke="#fff" stroke-width="14" fill="none" opacity=".7" stroke-linecap="round"/>
</svg>`;

const sticker = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
  <g stroke="#f59e0b" stroke-width="22" stroke-linecap="round">
    ${Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return `<line x1="${256 + Math.cos(a) * 170}" y1="${256 + Math.sin(a) * 170}" x2="${256 + Math.cos(a) * 230}" y2="${256 + Math.sin(a) * 230}"/>`;
    }).join('')}
  </g>
  <circle cx="256" cy="256" r="140" fill="#fbbf24" stroke="#f59e0b" stroke-width="10"/>
  <circle cx="205" cy="230" r="18" fill="#3b2a12"/><circle cx="307" cy="230" r="18" fill="#3b2a12"/>
  <path d="M190 295 q66 60 132 0" stroke="#3b2a12" stroke-width="16" fill="none" stroke-linecap="round"/>
</svg>`;

const jpg = (svg) => sharp(Buffer.from(svg)).jpeg({ quality: 78 }).toBuffer();
const webp = (svg) => sharp(Buffer.from(svg)).webp({ quality: 85 }).toBuffer();

// ---------- áudio (WAV sintético, parecido com fala) ----------
function voiceWav(seconds, seed) {
  const rate = 16000;
  const n = Math.floor(seconds * rate);
  const data = new Int16Array(n);
  let x = seed;
  const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    // "sílabas": envelope que sobe e desce ~4x por segundo, com pausas
    const syll = Math.max(0, Math.sin(t * Math.PI * 4.2 + Math.sin(t * 1.3) * 2));
    const pause = Math.sin(t * 0.9 + seed) > -0.92 ? 1 : 0.1;
    const f0 = 140 + 30 * Math.sin(t * 2.1);
    const voice = Math.sin(2 * Math.PI * f0 * t) * 0.6 + Math.sin(2 * Math.PI * f0 * 2 * t) * 0.25;
    data[i] = Math.round((voice + rnd() * 0.15) * syll * pause * 0.5 * 32767);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + n * 2, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(n * 2, 40);
  return Buffer.concat([header, Buffer.from(data.buffer)]);
}

// ---------- PDF simples (1 página) ----------
function pdf(lines) {
  const text = lines
    .map(
      (l, i) =>
        `BT /F1 ${i === 0 ? 22 : 13} Tf 60 ${770 - i * (i === 0 ? 0 : 26) - (i ? 30 : 0)} Td (${l}) Tj ET`,
    )
    .join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(text, 'latin1')} >>\nstream\n${text}\nendstream`,
  ];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

// ---------- conversas (formato Android, pt-BR) ----------
const A = (d, h, who, text) => `${d} ${h} - ${who}: ${text}`;
const S = (d, h, text) => `${d} ${h} - ${text}`;

const grupo = [
  S(
    '10/10/2026',
    '19:02',
    'As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta.',
  ),
  S('10/10/2026', '19:02', 'Marina Costa criou o grupo "Viagem para a Serra 🏔️"'),
  S('10/10/2026', '19:02', 'Marina Costa adicionou você'),
  A('10/10/2026', '19:03', 'Marina Costa', 'Gente, bora fechar a viagem pro feriado? 🎉'),
  A('10/10/2026', '19:04', 'Rafael Lima', 'Bora! Já separei o *fim de semana*'),
  A('10/10/2026', '19:05', 'Você', 'Tô dentro! Alguém já viu pousada?'),
  A('10/10/2026', '19:07', 'Júlia Alves', 'Achei essa aqui, perto da trilha 👇'),
  A('10/10/2026', '19:07', 'Júlia Alves', 'Pousada Vale Verde.vcf (arquivo anexado)'),
  A('10/10/2026', '19:09', 'Marina Costa', 'Localização: https://maps.google.com/?q=-22.42,-45.45'),
  A('10/10/2026', '19:12', 'Rafael Lima', 'PTT-20261010-WA0004.wav (arquivo anexado)'),
  A('10/10/2026', '19:13', 'Você', 'Combinado. Vou montar o _roteiro_ e mando aqui'),
  A('11/10/2026', '09:30', 'Você', 'Roteiro da viagem.pdf (arquivo anexado)'),
  A('11/10/2026', '09:31', 'Você', 'Dá uma olhada e me diz se falta algo ✅'),
  A('11/10/2026', '09:40', 'Júlia Alves', 'Perfeito! Só acrescentaria a cachoeira no domingo'),
  A('11/10/2026', '09:41', 'Júlia Alves', 'Mensagem apagada'),
  A(
    '11/10/2026',
    '09:45',
    'Marina Costa',
    'Combinado então: saímos sexta às 7h <Mensagem editada>',
  ),
  A('17/10/2026', '07:58', 'Rafael Lima', 'Bom dia! Saindo agora 🚗'),
  A('17/10/2026', '11:20', 'Marina Costa', 'IMG-20261017-WA0001.jpg (arquivo anexado)'),
  'Que vista!! Valeu muito a pena 😍',
  A('17/10/2026', '11:22', 'Você', 'IMG-20261017-WA0002.jpg (arquivo anexado)'),
  A('17/10/2026', '11:23', 'Júlia Alves', 'STK-20261017-WA0003.webp (arquivo anexado)'),
  A('17/10/2026', '16:05', 'Rafael Lima', 'Pôr do sol no lago, pra fechar o dia'),
  A('17/10/2026', '16:05', 'Rafael Lima', 'IMG-20261017-WA0005.jpg (arquivo anexado)'),
  A('17/10/2026', '16:10', 'Você', 'PTT-20261017-WA0006.wav (arquivo anexado)'),
  A('18/10/2026', '20:15', 'Marina Costa', 'Melhor viagem! Próxima já tem data? 😄'),
  A('18/10/2026', '20:16', 'Você', 'Já tô pensando na *praia* em janeiro 🏖️'),
].join('\n');

const marina = [
  S(
    '03/10/2026',
    '14:00',
    'As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta.',
  ),
  A('03/10/2026', '14:01', 'Marina Costa', 'Oi! Tudo bem?'),
  A('03/10/2026', '14:02', 'Você', 'Tudo ótimo, e você?'),
  A('03/10/2026', '14:05', 'Marina Costa', 'Pensando numa viagem com o pessoal, topa? 😉'),
  A('03/10/2026', '14:06', 'Você', 'Topo! Me chama no grupo'),
  A('19/10/2026', '10:00', 'Marina Costa', 'IMG-20261019-WA0007.jpg (arquivo anexado)'),
  'Café da manhã da pousada, saudade já ☕',
  A('19/10/2026', '10:02', 'Você', 'Que delícia! Temos que voltar'),
].join('\n');

const padaria = [
  S(
    '20/10/2026',
    '08:00',
    'As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta.',
  ),
  A('20/10/2026', '08:01', 'Padaria Pão Quente', 'Olá! Bem-vindo à *Padaria Pão Quente* 🥖'),
  A('20/10/2026', '08:01', 'Padaria Pão Quente', 'Confira o cardápio: www.exemplo.com.br/cardapio'),
  A('20/10/2026', '08:03', 'Você', 'Bom dia! Vocês entregam no centro?'),
  A('20/10/2026', '08:04', 'Padaria Pão Quente', 'Entregamos sim, das 7h às 11h 😊'),
].join('\n');

const vcf = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  'FN:Pousada Vale Verde',
  'ORG:Pousada Vale Verde',
  'TEL;TYPE=CELL:+55 35 99999-0000',
  'EMAIL:reservas@exemplo.com.br',
  'END:VCARD',
].join('\r\n');

const files = {
  'IMG-20261017-WA0001.jpg': await jpg(
    landscape('#7dd3fc', '#e0f2fe', '#fde68a', '#64748b', '#334155', '#166534'),
  ),
  'IMG-20261017-WA0002.jpg': await jpg(
    landscape('#a5b4fc', '#fce7f3', '#fff7ed', '#7c3aed', '#4c1d95', '#15803d'),
  ),
  'IMG-20261017-WA0005.jpg': await jpg(
    landscape('#fb923c', '#fde68a', '#fef3c7', '#9a3412', '#7c2d12', '#1e3a8a'),
  ),
  'IMG-20261019-WA0007.jpg': await jpg(coffee),
  'STK-20261017-WA0003.webp': await webp(sticker),
  'PTT-20261010-WA0004.wav': voiceWav(9, 7),
  'PTT-20261017-WA0006.wav': voiceWav(5, 21),
  'Roteiro da viagem.pdf': pdf([
    'Roteiro da viagem - Serra',
    'Sexta: saida as 7h, check-in na pousada',
    'Sabado: trilha do mirante e almoco no centro',
    'Domingo: cachoeira e volta no fim da tarde',
    '(documento de exemplo, conteudo ficticio)',
  ]),
  'Pousada Vale Verde.vcf': Buffer.from(vcf),
};

const zip = new ZipWriter(new BlobWriter('application/zip'), { useWebWorkers: false });
await zip.add('Conversa do WhatsApp com Viagem para a Serra 🏔️.txt', new TextReader(grupo));
await zip.add('Conversa do WhatsApp com Marina Costa.txt', new TextReader(marina));
await zip.add('Conversa do WhatsApp com Padaria Pão Quente.txt', new TextReader(padaria));
for (const [name, data] of Object.entries(files)) {
  await zip.add(name, new Uint8ArrayReader(new Uint8Array(data)));
}
const blob = await zip.close();
await mkdir('public/demo', { recursive: true });
await writeFile(OUT, Buffer.from(await blob.arrayBuffer()));
console.log(`${OUT}: ${(blob.size / 1024).toFixed(0)} KB`);
