/**
 * Conversas 100% SINTÉTICAS (nomes, textos e números inventados) para testes.
 * Nunca colar aqui trechos de conversas reais.
 *
 * \u200e = LRM (marcador invisível do iOS), \u202f = espaço estreito (antes de AM/PM).
 */

const L = '\u200e';
const NB = '\u202f';

/** iOS, pt-BR, 24h, conversa individual com mídias e documento. */
export const IOS_PT_24H = [
  `[03/02/2026, 09:15:00] Ana Souza: ${L}As mensagens e ligações são protegidas com a criptografia de ponta a ponta. Somente as pessoas que fazem parte desta conversa podem ler, ouvir ou compartilhar esse conteúdo.`,
  `[03/02/2026, 09:15:00] Ana Souza: ${L}Ana está na sua lista de contatos`,
  `[03/02/2026, 09:14:10] Ana Souza: Bom dia!`,
  `[03/02/2026, 09:16:02] Bruno Lima: Oi Ana, tudo bem?`,
  `[03/02/2026, 09:16:30] Bruno Lima: Segue a lista:`,
  ``,
  `- pão`,
  `- *café*`,
  `${L}[03/02/2026, 09:17:00] Ana Souza: ${L}<anexado: 00000004-AUDIO-2026-02-03-09-17-00.opus>`,
  `${L}[03/02/2026, 09:18:00] Bruno Lima: ${L}<anexado: 00000005-PHOTO-2026-02-03-09-18-00.jpg>`,
  `${L}[03/02/2026, 09:18:30] Bruno Lima: ${L}<anexado: 00000006-STICKER-2026-02-03-09-18-30.webp>`,
  `${L}[13/02/2026, 14:00:00] Ana Souza: Orçamento final - Loja Exemplo.pdf • ${L}3 páginas ${L}<anexado: 00000007-Orçamento final - Loja Exemplo.pdf>`,
  `${L}[13/02/2026, 14:01:00] Ana Souza: ${L}<anexado: 00000008-Contato Exemplo.vcf>`,
  `[13/02/2026, 14:02:00] Bruno Lima: ${L}imagem ocultada`,
  `${L}[13/02/2026, 14:03:00] Ana Souza: ${L}<anexado: 00000010-GIF-2026-02-13-14-03-00.mp4>`,
  `${L}[13/02/2026, 14:04:00] Ana Souza: ${L}<anexado: 00000011-VIDEO-2026-02-13-14-04-00.mp4>`,
  `[13/02/2026, 14:05:00] Bruno Lima: Combinado ${L}<Mensagem editada>`,
  `[13/02/2026, 14:06:00] Ana Souza: ${L}Esta mensagem foi apagada.`,
  `[13/02/2026, 14:07:00] Bruno Lima: ${L}Chamada de voz perdida`,
  `[13/02/2026, 14:08:00] Ana Souza: Localização: https://maps.google.com/?q=-22.9,-43.2`,
  `[13/02/2026, 14:09:00] Bruno Lima: Mensagem com: dois pontos no texto`,
  ``,
].join('\n');

/** iOS, en-US, 12h (mm/dd/yy) com espaço estreito antes de AM/PM. */
export const IOS_EN_12H = [
  `[1/5/26, 9:05:00${NB}AM] Carla Dias: ${L}Messages and calls are end-to-end encrypted.`,
  `[1/5/26, 9:06:12${NB}AM] Carla Dias: Hi there`,
  `[1/5/26, 12:30:00${NB}PM] Diego Reis: Lunch?`,
  `[1/5/26, 12:00:00${NB}AM] Diego Reis: midnight test`,
  `[1/13/26, 11:59:59${NB}PM] Carla Dias: ${L}<attached: 00000005-PHOTO-2026-01-13-23-59-59.jpg>`,
  `[1/13/26, 11:59:59${NB}PM] Carla Dias: ${L}image omitted`,
  `[1/14/26, 8:00:00${NB}AM] Diego Reis: This message was deleted.`,
].join('\n');

/** iOS, pt-BR, grupo. */
export const IOS_PT_GROUP = [
  `[10/03/2026, 20:00:00] Família Teste: ${L}As mensagens e ligações são protegidas com a criptografia de ponta a ponta.`,
  `[10/03/2026, 20:00:00] Família Teste: ${L}Ana Souza criou o grupo “Família Teste”`,
  `[10/03/2026, 20:00:01] Família Teste: ${L}Ana Souza adicionou você`,
  `[10/03/2026, 20:01:00] Ana Souza: Bem-vindos!`,
  `[10/03/2026, 20:02:00] ~${NB}Eduardo Moura: Valeu`,
  `[10/03/2026, 20:03:00] +55 11 90000-0000: Oi`,
].join('\n');

/** Android, pt-BR, 24h, com CRLF e BOM. */
export const ANDROID_PT_24H = [
  `\ufeff03/02/2026 09:15 - As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta.`,
  `03/02/2026 09:16 - Ana Souza: Oi!`,
  `03/02/2026 09:17 - Bruno Lima: IMG-20260203-WA0001.jpg (arquivo anexado)`,
  `Legenda da foto`,
  `03/02/2026 09:18 - Ana Souza: PTT-20260203-WA0002.opus (arquivo anexado)`,
  `03/02/2026 09:19 - Bruno Lima: <Mídia oculta>`,
  `03/02/2026 09:20 - Ana Souza: Linha 1`,
  `Linha 2`,
  ``,
  `Linha 4`,
  `03/02/2026 09:21 - Ana Souza adicionou Carla Dias`,
  `25/02/2026 18:00 - Bruno Lima: DOC-20260225-WA0003.pdf (arquivo anexado)`,
  `25/02/2026 18:01 - Bruno Lima: STK-20260225-WA0004.webp (arquivo anexado)`,
  `25/02/2026 18:02 - Carla Dias: Mensagem apagada`,
].join('\r\n');

/** Android, en-US, 12h (m/d/yy). */
export const ANDROID_EN_12H = [
  `2/3/26, 9:15${NB}AM - Messages and calls are end-to-end encrypted.`,
  `2/3/26, 9:16${NB}AM - Ana Souza: Hello`,
  `2/14/26, 1:05${NB}PM - Bruno Lima: VID-20260214-WA0001.mp4 (file attached)`,
  `2/14/26, 1:06${NB}PM - Bruno Lima: <Media omitted>`,
].join('\n');

/** Android, es, 24h, datas ambíguas (todas com dia ≤ 12) mas em sequência dd/mm. */
export const ANDROID_ES_AMBIGUOUS = [
  `01/02/26, 10:00 - Ana Souza: Hola`,
  `05/02/26, 10:00 - Bruno Lima: ¿Qué tal?`,
  `09/02/26, 10:00 - Ana Souza: Bien`,
  `02/03/26, 10:00 - Bruno Lima: IMG-20260302-WA0001.jpg (archivo adjunto)`,
  `10/03/26, 10:00 - Ana Souza: Se eliminó este mensaje.`,
].join('\n');

/** Data ISO (aaaa-mm-dd). */
export const ANDROID_ISO = [
  `2026-02-03 09:15 - Ana Souza: Olá`,
  `2026-02-04 10:00 - Bruno Lima: Olá!`,
].join('\n');
