// Monta o PDF a partir do mesmo documento mostrado na prévia.
let carregando;
export const carregarPDF = () => carregando ??= new Promise((ok, erro) => {
  const s = document.createElement('script');
  s.src = './bibliotecas/jspdf.js';
  s.onload = ok;
  s.onerror = () => { carregando = null; erro(new Error('Não consegui abrir o gerador de PDF.')); };
  document.head.append(s);
});

export function gerarPDF(doc) {
  const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const L = 210, A = 297, M = 16;
  let y = 20;
  pdf.setProperties({ title: doc.titulo });
  const cabecalho = () => {
    pdf.setFont('helvetica', 'bold').setFontSize(16).setTextColor(20, 32, 43).text(doc.titulo, M, y);
    pdf.setFont('helvetica', 'normal').setFontSize(10).setTextColor(85, 99, 111);
    for (const l of [doc.nome, doc.info].filter(Boolean)) { y += 5.5; pdf.text(l, M, y); }
    y += 5;
  };
  const linhaTabela = (cols, x, larg, yy, opc = {}) => {
    cols.forEach((t, i) => {
      const dir = doc.duasColunas && i > 0;
      pdf.setFont('helvetica', opc.titulo || (doc.duasColunas && i !== 1) ? 'bold' : 'normal');
      pdf.setTextColor(...(doc.duasColunas && i === 1 && !opc.titulo ? [85, 99, 111] : [20, 32, 43]));
      const xx = x + larg.slice(0, i).reduce((a, b) => a + b, 0);
      let s = String(t);
      while (s && pdf.getTextWidth(s) > larg[i] - 3) s = s.slice(0, -1);
      if (s !== String(t)) s = s.slice(0, -1) + '…';
      pdf.text(s, dir ? xx + larg[i] - 2 : xx + 2, yy, { align: dir ? 'right' : 'left' });
    });
  };
  const topo = (x, larg, yy) => {
    pdf.setFillColor(228, 233, 237).rect(x, yy, larg.reduce((a, b) => a + b, 0), 7, 'F');
    pdf.setFontSize(9); linhaTabela(doc.colunas, x, larg, yy + 4.8, { titulo: true });
  };
  const risco = (x, larg, yy) => pdf.setDrawColor(213, 220, 225).setLineWidth(0.2).line(x, yy, x + larg.reduce((a, b) => a + b, 0), yy);

  cabecalho();
  if (doc.duasColunas) {
    const metade = Math.ceil(doc.linhas.length / 2), alt = 7, larg = [21, 32, 32], ini = y;
    for (const lado of [0, 1]) {
      const x = lado ? L - M - 85 : M;
      topo(x, larg, ini);
      pdf.setFontSize(10.5);
      doc.linhas.slice(lado * metade, (lado + 1) * metade).forEach((l, i) => {
        const yy = ini + 7 + i * alt;
        linhaTabela(l, x, larg, yy + 4.9);
        risco(x, larg, yy + alt);
      });
    }
    y = ini + 7 + metade * alt;
  } else {
    const pesos = { Data: 26, Apto: 18, Local: 36, Morador: 48, Tipo: 24, 'Situação': 28 };
    const soma = doc.colunas.reduce((s, c) => s + pesos[c], 0);
    const larg = doc.colunas.map(c => pesos[c] / soma * (L - 2 * M));
    topo(M, larg, y); y += 7;
    for (const l of doc.linhas) {
      if (y > A - 28) { pdf.addPage(); y = 18; topo(M, larg, y); y += 7; }
      pdf.setFontSize(10.5); linhaTabela(l, M, larg, y + 5.2); y += 7.6; risco(M, larg, y);
    }
  }
  y += 7;
  pdf.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(20, 32, 43);
  for (const n of doc.notas) for (const l of pdf.splitTextToSize(n, L - 2 * M)) {
    if (y > A - 14) { pdf.addPage(); y = 20; }
    pdf.text(l, M, y); y += 5;
  }
  const total = pdf.getNumberOfPages();
  if (total > 1) for (let i = 1; i <= total; i++) { pdf.setPage(i).setFontSize(8.5).setTextColor(85, 99, 111).text(`Página ${i} de ${total}`, L - M, A - 8, { align: 'right' }); }
  return new File([pdf.output('blob')], doc.arquivo, { type: 'application/pdf' });
}
