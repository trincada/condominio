// Regras do aplicativo: contas, situação de envio e textos.
// Nada aqui mexe na tela nem no banco de dados.

export const ANDARES = 16;
export const POR_ANDAR = 4;
export const UNIDADES = [];
for (let a = 1; a <= ANDARES; a++) {
  for (let n = 1; n <= POR_ANDAR; n++) UNIDADES.push(String(a * 100 + n));
}

export const ESPACOS = { churrasqueira: 'Churrasqueira', gourmet: 'Salão gourmet' };
export const TIPOS_MUDANCA = { saida: 'Saída', entrada: 'Entrada' };
export const NOME_TIPO = { gas: 'Medição de gás', reservas: 'Reservas dos salões', mudancas: 'Mudanças' };

// ---------- datas ----------
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const dois = n => String(n).padStart(2, '0');
export const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);

export const isoDe = d => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
export const hoje = () => isoDe(new Date());
export const mesDe = iso => iso.slice(0, 7);
export const dataDe = iso => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
export function somarMes(mes, n) {
  const [a, m] = mes.split('-').map(Number);
  const t = a * 12 + m - 1 + n;
  return `${Math.floor(t / 12)}-${dois(t % 12 + 1)}`;
}
export const distanciaMeses = (de, ate) => {
  const [a, m] = de.split('-').map(Number), [b, n] = ate.split('-').map(Number);
  return (b * 12 + n) - (a * 12 + m);
};
export const nomeDoMes = mes => MESES[+mes.slice(5, 7) - 1];
export const mesExtenso = mes => `${nomeDoMes(mes)} de ${mes.slice(0, 4)}`;
export const mesBarra = mes => `${nomeDoMes(mes)}/${mes.slice(0, 4)}`;
export const dataBR = iso => iso ? iso.split('-').reverse().join('/') : '';
export const diaMes = iso => `${iso.slice(8)}/${iso.slice(5, 7)}`;
export const diaSemana = iso => SEMANA[dataDe(iso).getDay()];
export const dataCurta = iso => `${diaMes(iso)} (${diaSemana(iso).slice(0, 3)})`;
export const dataLonga = iso => `${maiuscula(diaSemana(iso))}, ${+iso.slice(8)} de ${nomeDoMes(iso)}`;
export const quando = ms => {
  const d = new Date(ms);
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
};
export const dataValida = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && isoDe(dataDe(s)) === s;

// Quadradinhos do calendário, de domingo a sábado (null = fora do mês)
export function diasDoCalendario(mes) {
  const [a, m] = mes.split('-').map(Number);
  const total = new Date(a, m, 0).getDate();
  const dias = Array(new Date(a, m - 1, 1).getDay()).fill(null);
  for (let d = 1; d <= total; d++) dias.push(`${mes}-${dois(d)}`);
  while (dias.length % 7) dias.push(null);
  return dias;
}

// ---------- saudação e feriados ----------
export const NOME = 'Alexandra';
export function saudacao(agora = new Date()) {
  const h = +new Intl.DateTimeFormat('en-US', { hour: '2-digit', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(agora);
  return h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite';
}
// Só feriados nacionais. Carnaval e Corpus Christi são ponto facultativo.
const FERIADOS = {
  '01-01': 'Ano Novo', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho', '09-07': 'Independência',
  '10-12': 'Nossa Senhora Aparecida', '11-02': 'Finados', '11-15': 'Proclamação da República',
  '11-20': 'Consciência Negra', '12-25': 'Natal',
};
function sextaSanta(a) {
  const c = Math.floor(a / 100), d = a % 100, g = a % 19;
  const h = (19 * g + c - Math.floor(c / 4) - Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (c % 4) + 2 * Math.floor(d / 4) - h - d % 4) % 7;
  const n = h + l - 7 * Math.floor((g + 11 * h + 22 * l) / 451) + 114;
  return isoDe(new Date(a, Math.floor(n / 31) - 1, n % 31 + 1 - 2)); // Páscoa menos dois dias
}
export function feriado(iso) {
  const nome = FERIADOS[iso.slice(5)];
  if (nome) return iso.slice(5) === '11-20' && iso < '2024' ? '' : nome;
  return iso === sextaSanta(+iso.slice(0, 4)) ? 'Sexta-feira Santa' : '';
}

// ---------- gás ----------
// A data que veio da planilha antiga não é certa, então não aparece
export const dataDaLeitura = g => g && !g.importado ? g.data || '' : '';
export const leitura = (gas, mes, u) => {
  const v = gas[mes]?.leituras?.[u];
  return typeof v === 'number' ? v : null;
};

// Última leitura registrada antes do mês pedido
export function leituraAnterior(gas, mes, u) {
  for (const m of Object.keys(gas).filter(m => m < mes).sort().reverse()) {
    const valor = leitura(gas, m, u);
    if (valor !== null) return { mes: m, valor };
  }
  return null;
}

export function ultimasLeituras(gas, mes, u, quantas = 13) {
  return Object.keys(gas).filter(m => m <= mes).sort().reverse()
    .map(m => ({ mes: m, valor: leitura(gas, m, u) }))
    .filter(l => l.valor !== null).slice(0, quantas);
}

// Consumo "normal" do apartamento: valor do meio dos últimos 12 meses.
// O valor do meio não se deixa enganar por um erro de digitação antigo.
export function consumoTipico(gas, mes, u) {
  const l = ultimasLeituras(gas, somarMes(mes, -1), u);
  const difs = [];
  for (let i = 0; i + 1 < l.length; i++) difs.push((l[i].valor - l[i + 1].valor) / distanciaMeses(l[i + 1].mes, l[i].mes));
  const ok = difs.filter(d => d >= 0).sort((a, b) => a - b);
  return ok.length ? ok[Math.floor(ok.length / 2)] : null;
}

// Devolve null se a leitura parece normal, 'menor' ou 'alto' se merece conferência
export function avaliarLeitura(gas, mes, u, valor) {
  const ant = leituraAnterior(gas, mes, u);
  if (!ant) return null;
  if (valor < ant.valor) return 'menor';
  const tipico = consumoTipico(gas, mes, u);
  if (tipico === null) return null;
  const limite = Math.max(15, tipico * 3 + 5) * distanciaMeses(ant.mes, mes);
  return valor - ant.valor > limite ? 'alto' : null;
}

export const faltando = (gas, mes) => UNIDADES.filter(u => leitura(gas, mes, u) === null);

export function proximaFaltando(gas, mes, u) {
  const f = faltando(gas, mes).filter(x => x !== u);
  return f.find(x => +x > +u) || f[0] || null;
}

// ---------- situação de envio ----------
// Cada item guarda uma "impressão digital" do que foi mandado. Se o item mudar
// depois, a impressão não bate mais e o aplicativo avisa que precisa reenviar.
export const chaveGas = doc => {
  const t = UNIDADES.map(u => `${doc?.leituras?.[u] ?? ''}:${doc?.obs?.[u] ?? ''}`).join('|') + (doc?.data || '');
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36);
};
export const chaveReserva = r => [r.data, r.espaco, r.unidade, r.cancelada ? 'cancelada' : ''].join('|');
export const chaveMudanca = m => [m.data, m.tipo, m.unidade, m.cancelada ? 'cancelada' : ''].join('|');
export const chaveDe = (tipo, item) => tipo === 'gas' ? chaveGas(item) : tipo === 'reservas' ? chaveReserva(item) : chaveMudanca(item);

// 'novo' | 'enviado' | 'corrigido' | 'cancelado' (avisar) | 'nada'
export function situacao(tipo, item) {
  if (!item.enviado) return item.cancelada ? 'nada' : 'novo';
  if (item.enviado.chave === chaveDe(tipo, item)) return item.cancelada ? 'nada' : 'enviado';
  return item.cancelada ? 'cancelado' : 'corrigido';
}
export const precisaEnviar = (tipo, item) => ['novo', 'corrigido', 'cancelado'].includes(situacao(tipo, item));

export const doMes = (colecao, mes) => Object.entries(colecao)
  .map(([id, x]) => ({ id, ...x }))
  .filter(x => mesDe(x.data) === mes)
  .sort((a, b) => a.data.localeCompare(b.data) || +a.unidade - +b.unidade || (a.criadoEm || 0) - (b.criadoEm || 0));

export const ocupante = (reservas, data, espaco, menosId) => Object.entries(reservas)
  .map(([id, r]) => ({ id, ...r }))
  .find(r => r.data === data && r.espaco === espaco && !r.cancelada && r.id !== menosId) || null;

// Nome do morador já guardado para o apartamento. Depois que alguém sai, o nome
// antigo deixa de aparecer até um novo ser escrito.
export function moradorDe(moradores, reservas, mudancas, u) {
  const saiu = Object.values(mudancas).filter(m => m.tipo === 'saida' && m.unidade === u && !m.cancelada && m.data < hoje()).map(m => m.data).sort().pop();
  const g = moradores?.[u];
  if (g) return saiu && (g.entrada ? g.desde < saiu : g.desde <= saiu) ? '' : g.nome;
  return [...Object.values(reservas), ...Object.values(mudancas).filter(m => m.tipo === 'entrada')]
    .filter(x => x.unidade === u && !x.cancelada && x.nome && (!saiu || x.data > saiu))
    .sort((a, b) => a.data.localeCompare(b.data)).pop()?.nome || '';
}

// ---------- documentos para a Euro ----------
// O mesmo documento vira prévia na tela, PDF e mensagem.
const marca = (tipo, x) => ({ corrigido: 'CORREÇÃO', cancelado: 'CANCELADA' }[situacao(tipo, x)] || '');

// Para correções: o que a Euro tinha recebido antes
function antes(tipo, x) {
  if (situacao(tipo, x) !== 'corrigido') return '';
  const [data, onde, unidade] = x.enviado.chave.split('|');
  return `antes era ${diaMes(data)}, ${(ESPACOS[onde] || TIPOS_MUDANCA[onde]).toLowerCase()}, apto ${unidade}`;
}
const marcaTexto = (tipo, x) => marca(tipo, x) ? ` - *${marca(tipo, x)}*${antes(tipo, x) ? ` (${antes(tipo, x)})` : ''}` : '';
const notasCorrecao = (tipo, itens) => itens.filter(x => antes(tipo, x)).map(x => `Correção em ${diaMes(x.data)}, apto ${x.unidade}: ${antes(tipo, x)}.`);

export function documentoGas(gas, mes, nome) {
  const d = gas[mes] || {};
  const notas = [];
  // Cada linha: apto, leitura anterior, leitura atual, mês da anterior
  const linhas = UNIDADES.map(u => {
    const ant = leituraAnterior(gas, mes, u), atual = leitura(gas, mes, u);
    const quando = !ant ? '' : distanciaMeses(ant.mes, mes) < 12 ? nomeDoMes(ant.mes) : mesBarra(ant.mes);
    return [u, ant ? String(ant.valor) : '-', atual === null ? '-' : String(atual), quando];
  });
  const f = faltando(gas, mes);
  if (f.length) notas.push(`Sem leitura neste mês: ${f.join(', ')}.`);
  const titulo = `Medição de gás - ${mesExtenso(mes)}`;
  const info = dataDaLeitura(d) ? `Leitura feita em ${dataBR(d.data)}` : '';
  return {
    tipo: 'gas', mes, titulo, nome, info, notas,
    colunas: ['Apartamento', 'Leitura atual'], linhas,
    arquivo: `gas-${mes}.pdf`,
    // Na mensagem vai só o valor atual, uma linha por apartamento
    texto: [`*${titulo}*`, nome, info, '',
      ...linhas.map(l => `Apto ${l[0]}: *${l[2] === '-' ? 'não lido' : l[2]}*`), ...(notas.length ? ['', ...notas] : [])]
      .filter((l, i) => l || i > 2).join('\n'),
  };
}
// Texto ao lado do valor atual, no PDF e na prévia
export const textoAnterior = (doc, l) => {
  const quando = l[3] ?? doc.colunas[1].split('/')[0].toLowerCase();
  return l[1] === '-' ? '(sem leitura anterior)' : `(em ${quando} era ${l[1]})`;
};

export function documentoReservas(itens, mes, nome, soNovidades) {
  const titulo = `Reservas dos salões - ${mesExtenso(mes)}`;
  const info = soNovidades ? 'Somente o que mudou desde o último envio' : '';
  const ativas = itens.filter(r => !r.cancelada);
  const total = Object.keys(ESPACOS).map(e => `${ESPACOS[e]}: ${ativas.filter(r => r.espaco === e).length}`).join('  |  ');
  const temMarca = itens.some(r => marca('reservas', r));
  return {
    tipo: 'reservas', mes, titulo, nome, info, notas: [total, ...notasCorrecao('reservas', itens)],
    colunas: ['Apto', 'Local', 'Data', 'Morador', ...(temMarca ? ['Situação'] : [])],
    linhas: itens.map(r => [r.unidade, ESPACOS[r.espaco], dataCurta(r.data), r.nome || '', ...(temMarca ? [marca('reservas', r)] : [])]),
    arquivo: `reservas-${mes}.pdf`,
    texto: [`*${titulo}*`, nome, info, '',
      ...itens.map(r => `Apto *${r.unidade}* - ${ESPACOS[r.espaco]} - ${dataCurta(r.data)}${r.nome ? ` - ${r.nome}` : ''}${marcaTexto('reservas', r)}`),
      '', total].filter((l, i) => l || i > 2).join('\n'),
  };
}

export function documentoMudancas(itens, mes, nome, soNovidades) {
  const titulo = `Mudanças - ${mesExtenso(mes)}`;
  const info = soNovidades ? 'Somente o que mudou desde o último envio' : '';
  const temMarca = itens.some(m => marca('mudancas', m));
  const grupo = t => {
    const g = itens.filter(m => m.tipo === t);
    return g.length ? ['', `*${TIPOS_MUDANCA[t].toUpperCase()}*`, ...g.map(m => `Apto *${m.unidade}* - ${dataCurta(m.data)}${m.nome ? ` - ${m.nome}` : ''}${marcaTexto('mudancas', m)}`)] : [];
  };
  return {
    tipo: 'mudancas', mes, titulo, nome, info, notas: notasCorrecao('mudancas', itens),
    colunas: ['Apto', 'Tipo', 'Data', 'Morador', ...(temMarca ? ['Situação'] : [])],
    linhas: itens.map(m => [m.unidade, TIPOS_MUDANCA[m.tipo], dataCurta(m.data), m.nome || '', ...(temMarca ? [marca('mudancas', m)] : [])]),
    arquivo: `mudancas-${mes}.pdf`,
    texto: [`*${titulo}*`, nome, info, ...grupo('saida'), ...grupo('entrada')].filter((l, i) => l || i > 2).join('\n'),
  };
}

// No celular o endereço whatsapp:// abre direto o aplicativo, sem passar por página
export const linkWhatsApp = (telefone, texto, celular) => {
  let n = String(telefone || '').replace(/\D/g, '');
  if (n.length === 10 || n.length === 11) n = '55' + n;
  return `${celular ? `whatsapp://send?${n ? `phone=${n}&` : ''}` : `https://wa.me/${n}?`}text=${encodeURIComponent(texto)}`;
};

// ---------- planilha dos salões ----------
// Um mês do jeito que a planilha espera: uma linha por dia de reserva
export function mesParaPlanilha(reservas, mudancas, mes) {
  const simSe = (tipo, l) => l.every(x => situacao(tipo, x) === 'enviado') ? 'SIM' : '';
  const porDia = {};
  for (const r of doMes(reservas, mes)) if (!r.cancelada) (porDia[+r.data.slice(8)] ??= []).push(r);
  const unicos = l => [...new Set(l.filter(Boolean))];
  return {
    reservas: Object.entries(porDia).map(([dia, l]) => {
      const aptos = unicos(l.map(r => r.unidade));
      const marca = e => { const r = l.find(x => x.espaco === e); return !r ? '' : aptos.length > 1 ? `X (${r.unidade})` : 'X'; };
      return {
        dia: +dia, apto: aptos.length > 1 ? aptos.join(' / ') : +aptos[0],
        churrasqueira: marca('churrasqueira'), gourmet: marca('gourmet'),
        nome: unicos(l.map(r => (r.nome || '').toUpperCase())).join(' / '), enviado: simSe('reservas', l),
      };
    }),
    mudancas: doMes(mudancas, mes).filter(m => !m.cancelada)
      .map(m => ({ tipo: m.tipo, apto: +m.unidade, data: dataBR(m.data), enviado: simSe('mudancas', [m]) })),
  };
}
