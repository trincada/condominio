// Monta o PDF a partir do mesmo documento mostrado na prévia.
import { textoAnterior } from './regras.js';

let carregando;
export const carregarPDF = () => carregando ??= new Promise((ok, erro) => {
  const s = document.createElement('script');
  s.src = './bibliotecas/jspdf.js';
  s.onload = ok;
  s.onerror = () => { carregando = null; erro(new Error('Não consegui abrir o gerador de PDF.')); };
  document.head.append(s);
});

const TINTA = [20, 32, 43], CINZA = [81, 96, 108], FAIXA = [240, 243, 246], ESCURO = [22, 50, 74];
const L = 210, A = 297, M = 18, LARG = L - 2 * M;

export function gerarPDF(doc) {
  const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  pdf.setProperties({ title: doc.titulo });
  let y;
  const letra = (tam, cor = TINTA, peso = 'normal') => pdf.setFont('helvetica', peso).setFontSize(tam).setTextColor(...cor);
  const caber = (t, larg) => {
    let s = String(t);
    if (pdf.getTextWidth(s) <= larg) return s;
    while (s && pdf.getTextWidth(s + '...') > larg) s = s.slice(0, -1);
    return s + '...';
  };
  const cabecalho = () => {
    letra(18, TINTA, 'bold'); pdf.text(doc.titulo, M, 20);
    letra(11, CINZA); pdf.text([doc.nome, doc.info].filter(Boolean).join('   |   '), M, 27);
    y = 32;
  };
  const topo = titulos => {
    pdf.setFillColor(...ESCURO).rect(M, y, LARG, 8, 'F');
    letra(11, [255, 255, 255], 'bold');
    titulos.forEach(([t, x]) => pdf.text(t, x, y + 5.5));
    y += 8;
  };
  const faixa = (alt, pinta) => { if (pinta) pdf.setFillColor(...FAIXA).rect(M, y, LARG, alt, 'F'); };

  cabecalho();
  if (doc.tipo === 'gas') {
    // Uma linha por apartamento; um andar branco, outro cinza. Oito andares por folha.
    const alt = 7.3, fimValor = M + 80;
    const titulos = [['Apartamento', M + 4], ['Leitura atual', fimValor - 24]];
    topo(titulos);
    doc.linhas.forEach((l, i) => {
      if (i && i % 32 === 0) { pdf.addPage(); cabecalho(); topo(titulos); }
      faixa(alt, Math.floor(i / 4) % 2);
      letra(14, TINTA, 'bold'); pdf.text(l[0], M + 4, y + 5.4);
      if (l[2] === '-') { letra(12, CINZA, 'bold'); pdf.text('não lido', fimValor, y + 5.4, { align: 'right' }); }
      else pdf.text(l[2], fimValor, y + 5.4, { align: 'right' });
      letra(10.5, CINZA); pdf.text(textoAnterior(doc, l), fimValor + 6, y + 5.3);
      y += alt;
    });
  } else {
    const pesos = { Data: 32, Apto: 24, Local: 42, Morador: 46, Tipo: 30, 'Situação': 32 };
    const soma = doc.colunas.reduce((s, c) => s + pesos[c], 0), larg = doc.colunas.map(c => pesos[c] / soma * LARG);
    const x = larg.map((_, i) => M + 4 + larg.slice(0, i).reduce((a, b) => a + b, 0)), alt = 9.5;
    const titulos = doc.colunas.map((c, i) => [c, x[i]]);
    topo(titulos);
    doc.linhas.forEach((l, i) => {
      if (y + alt > A - 20) { pdf.addPage(); cabecalho(); topo(titulos); }
      faixa(alt, i % 2);
      l.forEach((t, k) => {
        const apto = doc.colunas[k] === 'Apto';
        letra(apto ? 14 : 11.5, TINTA, apto || doc.colunas[k] === 'Situação' ? 'bold' : 'normal');
        pdf.text(caber(t, larg[k] - 4), x[k], y + 6.5);
      });
      y += alt;
    });
  }
  y += 8;
  letra(11);
  for (const n of doc.notas) for (const l of pdf.splitTextToSize(n, LARG)) {
    if (y > A - 16) { pdf.addPage(); cabecalho(); y += 6; letra(11); }
    pdf.text(l, M, y); y += 5.5;
  }
  const total = pdf.getNumberOfPages();
  if (total > 1) for (let i = 1; i <= total; i++) { pdf.setPage(i); letra(9.5, CINZA); pdf.text(`Folha ${i} de ${total}`, L - M, A - 9, { align: 'right' }); }
  return new File([pdf.output('blob')], doc.arquivo, { type: 'application/pdf' });
}
