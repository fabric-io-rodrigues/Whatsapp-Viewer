/**
 * Extrai o nome da conversa do nome do arquivo exportado.
 *
 * - "WhatsApp Chat - Fulano.zip"            (iOS)
 * - "Conversa do WhatsApp com Fulano.txt"  (Android pt)
 * - "WhatsApp Chat with Fulano.txt"        (Android en)
 * - "Chat de WhatsApp con Fulano.txt"      (Android es)
 *
 * Números no final fazem parte do nome (o contato pode se chamar "Fulano 2");
 * só o sufixo " (1)" que o navegador adiciona em downloads repetidos é removido.
 */
const PATTERNS: RegExp[] = [
  /^WhatsApp Chat - (.+)$/i,
  /^Conversa do WhatsApp com (.+)$/i,
  /^WhatsApp Chat with (.+)$/i,
  /^Chat de WhatsApp con (.+)$/i,
  /^Chat WhatsApp con (.+)$/i,
  /^Discussion WhatsApp avec (.+)$/i,
  /^WhatsApp[- ]Chat mit (.+)$/i,
];

export function chatTitleFromFileName(fileName: string): string | null {
  const base = (fileName.split(/[\\/]/).pop() ?? fileName)
    .replace(/\.(zip|txt)$/i, '')
    .replace(/\s\(\d+\)$/, '')
    .trim();
  if (!base || base === '_chat') return null;
  for (const re of PATTERNS) {
    const m = re.exec(base);
    if (m?.[1]) return m[1].trim();
  }
  return base;
}
