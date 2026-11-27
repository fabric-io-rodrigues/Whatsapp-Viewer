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

/** Nomes genéricos que não identificam a conversa ("_chat.txt" do iOS, "chat.txt"…). */
const GENERIC = /^_?(chat|conversa|conversation|whatsapp|whatsapp chat)$/i;

function baseName(fileName: string): string {
  return (fileName.split(/[\\/]/).pop() ?? fileName)
    .replace(/\.(zip|txt)$/i, '')
    .replace(/\s\(\d+\)$/, '')
    .trim();
}

/** Nome da conversa só se o arquivo seguir um padrão conhecido do WhatsApp. */
export function chatTitleFromExportName(fileName: string): string | null {
  const base = baseName(fileName);
  for (const re of PATTERNS) {
    const m = re.exec(base);
    if (m?.[1]) return m[1].trim();
  }
  return null;
}

export function chatTitleFromFileName(fileName: string): string | null {
  const base = baseName(fileName);
  if (!base || GENERIC.test(base)) return null;
  return chatTitleFromExportName(fileName) ?? base;
}

/**
 * Título de uma conversa dentro de um zip: o nome do .txt quando segue o padrão do
 * WhatsApp ("Conversa do WhatsApp com Fulano.txt"); senão, o nome do zip — o .txt
 * costuma ter nome genérico ("_chat.txt", "chat.txt") igual em todas as exportações.
 */
export function chatTitleForZipEntry(txtName: string, zipName: string): string | null {
  return (
    chatTitleFromExportName(txtName) ??
    chatTitleFromFileName(zipName) ??
    chatTitleFromFileName(txtName)
  );
}
