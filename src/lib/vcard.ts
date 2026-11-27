export interface VCardContact {
  name: string;
  phones: string[];
  emails: string[];
  org?: string;
}

/**
 * Leitura simples de vCard (.vcf) — o suficiente para mostrar nome, telefones e e-mails.
 * Suporta várias pessoas no mesmo arquivo e linhas "dobradas" (continuação com espaço).
 */
export function parseVCard(text: string): VCardContact[] {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .replace(/\n[ \t]/g, '') // desdobra linhas
    .split('\n');

  const contacts: VCardContact[] = [];
  let current: VCardContact | null = null;

  for (const line of lines) {
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const rawKey = line.slice(0, idx);
    const value = unescape(line.slice(idx + 1).trim());
    const key = rawKey
      .split(';')[0]!
      .replace(/^item\d+\./i, '')
      .toUpperCase();

    if (key === 'BEGIN' && /vcard/i.test(value)) {
      current = { name: '', phones: [], emails: [] };
    } else if (key === 'END' && current) {
      if (current.name || current.phones.length || current.emails.length) contacts.push(current);
      current = null;
    } else if (current) {
      if (key === 'FN' && value) current.name = value;
      else if (key === 'N' && !current.name) {
        const [last = '', first = ''] = value.split(';');
        current.name = [first, last].filter(Boolean).join(' ');
      } else if (key === 'TEL' && value) current.phones.push(value);
      else if (key === 'EMAIL' && value) current.emails.push(value);
      else if (key === 'ORG' && value) current.org = value.replace(/;+$/, '').replace(/;/g, ' · ');
    }
  }
  return contacts;
}

function unescape(v: string): string {
  return v.replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ');
}
