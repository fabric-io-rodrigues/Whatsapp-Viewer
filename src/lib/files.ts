/**
 * Tipos que podem ser abertos com segurança em uma nova aba a partir de `blob:`.
 * Qualquer outro (HTML, SVG, XML, scripts, executáveis…) é oferecido só para download:
 * um arquivo malicioso dentro do zip não pode virar uma página com acesso ao app.
 */
const SAFE_INLINE =
  /\.(pdf|jpe?g|png|gif|webp|bmp|heic|heif|mp4|m4v|mov|webm|mp3|m4a|aac|ogg|opus|wav|txt)$/i;

export function canOpenInline(fileName: string): boolean {
  return SAFE_INLINE.test(fileName);
}

/** Nome amigável para mostrar/baixar: sem o prefixo numérico do iOS. */
export function friendlyFileName(fileName: string, displayName?: string): string {
  return displayName ?? fileName.replace(/^\d{8}-/, '');
}

/** Extensão em maiúsculas para o ícone do documento ("PDF", "DOCX"). */
export function fileExtension(fileName: string): string {
  return /\.([a-z0-9]{1,5})$/i.exec(fileName)?.[1]?.toUpperCase() ?? '';
}
