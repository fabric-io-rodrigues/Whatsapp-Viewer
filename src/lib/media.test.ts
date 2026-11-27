import { describe, expect, it } from 'vitest';
import { canOpenInline, fileExtension, friendlyFileName } from './files';
import { parseVCard } from './vcard';

describe('parseVCard', () => {
  it('lê nome, telefones, e-mail e empresa', () => {
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:Souza;Ana;;;',
      'FN:Ana Souza',
      'item1.TEL;waid=5511900000000:+55 11 90000-0000',
      'item1.X-ABLabel:Celular',
      'TEL;TYPE=WORK:+55 11 3000-0000',
      'EMAIL:ana@exemplo.com',
      'ORG:Empresa Exemplo;Vendas',
      'END:VCARD',
    ].join('\r\n');
    expect(parseVCard(vcf)).toEqual([
      {
        name: 'Ana Souza',
        phones: ['+55 11 90000-0000', '+55 11 3000-0000'],
        emails: ['ana@exemplo.com'],
        org: 'Empresa Exemplo · Vendas',
      },
    ]);
  });

  it('usa N quando não há FN, desdobra linhas e lê vários contatos', () => {
    const vcf = [
      'BEGIN:VCARD',
      'N:Lima;Bruno',
      'TEL:+55 21',
      ' 90000-1111',
      'END:VCARD',
      'BEGIN:VCARD',
      'FN:Carla',
      'END:VCARD',
    ].join('\n');
    const contacts = parseVCard(vcf);
    expect(contacts.map((c) => c.name)).toEqual(['Bruno Lima', 'Carla']);
    expect(contacts[0]?.phones).toEqual(['+55 2190000-1111']);
  });

  it('ignora conteúdo inválido', () => {
    expect(parseVCard('qualquer coisa')).toEqual([]);
  });
});

describe('arquivos', () => {
  it('só abre inline tipos seguros', () => {
    expect(canOpenInline('relatorio.PDF')).toBe(true);
    expect(canOpenInline('foto.jpg')).toBe(true);
    expect(canOpenInline('pagina.html')).toBe(false);
    expect(canOpenInline('imagem.svg')).toBe(false);
    expect(canOpenInline('script.js')).toBe(false);
    expect(canOpenInline('planilha.xlsx')).toBe(false);
  });

  it('nome amigável e extensão', () => {
    expect(friendlyFileName('00000007-Contrato.pdf')).toBe('Contrato.pdf');
    expect(friendlyFileName('00000007-x.pdf', 'Nome real.pdf')).toBe('Nome real.pdf');
    expect(fileExtension('a.docx')).toBe('DOCX');
    expect(fileExtension('sem-extensao')).toBe('');
  });
});
