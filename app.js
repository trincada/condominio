import * as D from './dados.js';
import { estado, config, aplicar, criar, mudar } from './dados.js';
import * as R from './regras.js';
import { UNIDADES, ESPACOS, TIPOS_MUDANCA, maiuscula } from './regras.js';
import { carregarPDF, gerarPDF } from './pdf.js';
import * as Planilha from './planilha.js';

const $ = (s, e = document) => e.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nomeCondominio = () => config().nome || 'Condomínio';
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const I = Object.fromEntries(Object.entries({
  gas: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-1.8.8-3 1.8-4 .3 1.4 1 2 1.7 2.3C10.300 8 10.800 5 12 3Z"/>',
  saloes: '<rect x="4" y="5.500" width="16" height="14.500" rx="2"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>',
  mudancas: '<path d="M4 8h13l-3.500-3.500M20 16H7l3.500 3.500"/>',
  historico: '<path d="M4.500 12a7.500 7.500 0 1 0 2.300-5.400L4.500 8.800M4.500 4.500v4.300h4.300M12 8v4.300l3 1.800"/>',
  esq: '<path d="m14.500 5-7 7 7 7"/>', dir: '<path d="m9.500 5 7 7-7 7"/>',
  desfazer: '<path d="M8.500 5 4.500 9l4 4M4.500 9H14a5 5 0 0 1 0 10h-3.500"/>',
  refazer: '<path d="m15.500 5 4 4-4 4M19.500 9H10a5 5 0 0 0 0 10h3.500"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  fechar: '<path d="m6 6 12 12M18 6 6 18"/>', mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
  grade: '<path d="m7 10 5 5 5-5"/>',
}).map(([k, v]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true">${v}</svg>`]));

// ---------- avisos e perguntas ----------
let relogioAviso, recado = '', avisoEm = 0;
function aviso(texto, { botao, acao, erro } = {}) {
  const c = $('#avisos');
  // Na tela de leitura o recado vai no título, sem cobrir nenhum botão
  if (rota.tela === 'ler' && !erro) {
    recado = texto; clearTimeout(relogioAviso); c.innerHTML = '';
    relogioAviso = setTimeout(() => { recado = ''; if (rota.tela === 'ler') mostrar(); }, 5000);
    return mostrar();
  }
  // Coloca por cima de qualquer janela aberta
  if (c.showPopover) { c.popover = 'manual'; if (c.matches(':popover-open')) c.hidePopover(); c.showPopover(); }
  c.innerHTML = `<div class="aviso${erro ? ' erro' : ''}"><span>${esc(texto)}</span>${botao ? `<button>${esc(botao)}</button>` : ''}</div>`;
  if (botao) $('button', c).onclick = () => { c.innerHTML = ''; acao(); };
  avisoEm = Date.now();
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => { c.innerHTML = ''; }, erro ? 9000 : 5000);
}

function folha(html, { classe = '', formulario = false } = {}) {
  const d = document.createElement('dialog');
  d.className = `folha ${classe} ${formulario ? 'formulario' : ''}`;
  d.innerHTML = `<div class="miolo" tabindex="-1" ${formulario ? '' : 'autofocus'}>${html}</div>`;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  if (!formulario) d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.showModal();
  return d;
}
const fecharFolhas = () => document.querySelectorAll('dialog').forEach(d => d.close());

function perguntar({ titulo, texto = '', sim, nao = 'Voltar', outro, perigo }) {
  return new Promise(ok => {
    const d = folha(`<h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}
      <div class="botoes"><button class="${perigo ? 'perigo' : 'principal'}" value="sim">${esc(sim)}</button>
      ${outro ? `<button class="secundario" value="outro">${esc(outro)}</button>` : ''}
      <button class="simples" value="">${esc(nao)}</button></div>`);
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) d.close(b.value); });
    d.addEventListener('close', () => ok(d.returnValue || false));
  });
}

// ---------- caminhos ----------
const HOJE_MES = () => R.mesDe(R.hoje());
let mes = HOJE_MES();
let rota = { tela: 'saloes' };
function lerRota() {
  const [tela, a, b] = location.hash.slice(1).split('/');
  const mesOk = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');
  if (['gas', 'saloes', 'mudancas'].includes(tela)) {
    if (mesOk(a)) mes = a;
    rota = { tela: tela === 'gas' && UNIDADES.includes(b) ? 'ler' : tela, u: b };
  } else if (tela === 'enviar' && R.NOME_TIPO[a] && mesOk(b)) { mes = b; rota = { tela, tipo: a }; }
  else if (['historico', 'ajustes'].includes(tela)) rota = { tela };
  else rota = { tela: 'saloes' }; // tela que abre primeiro
}
const ir = h => { if (location.hash === '#' + h) mostrar(); else location.hash = h; };
const trocar = h => { history.replaceState(null, '', '#' + h); lerRota(); mostrar(); };
addEventListener('hashchange', () => {
  // Botão "voltar" do aparelho no meio de uma leitura ainda não salva
  if (medidor?.tocado && rota.tela === 'ler') {
    const destino = location.hash, daqui = `#gas/${medidor.mes}/${medidor.u}`;
    if (destino !== daqui) { history.replaceState(null, '', daqui); podeSair().then(ok => { if (ok) trocar(destino.slice(1)); }); return; }
  }
  if (Date.now() - avisoEm > 400) $('#avisos').innerHTML = ''; // recado da tela anterior
  fecharFolhas(); lerRota(); mostrar(); scrollTo(0, 0);
});

// ---------- partes comuns ----------
function situacaoNuvem() {
  if (!D.nuvem) return ['teste', 'Modo teste: os dados ficam só neste aparelho'];
  if (!estado.online) return ['fora', estado.pendente ? 'Sem internet. Salvo no aparelho, sobe quando a conexão voltar' : 'Sem internet. Pode usar normalmente'];
  if (estado.pendente) return ['subindo', 'Salvando na nuvem…'];
  if (Planilha.ligada() && Planilha.erro) return ['subindo', 'Salvo na nuvem. A planilha não atualizou: veja Ajustes'];
  return ['ok', 'Tudo salvo na nuvem'];
}
const ferramentas = () => `<div class="ferramentas">
  <button class="icone" data-a="desfazer" aria-label="Desfazer" ${D.podeDesfazer() ? '' : 'disabled'}>${I.desfazer}</button>
  <button class="icone" data-a="refazer" aria-label="Refazer" ${D.podeRefazer() ? '' : 'disabled'}>${I.refazer}</button>
  <a class="icone" href="#ajustes" aria-label="Ajustes">${I.ajustes}</a></div>`;
const linhaNuvem = () => { const [c, t] = situacaoNuvem(); return `<p class="nuvem ${c}">${t}</p>`; };
const topoMes = () => `<header class="topo"><div class="mes">
  <button class="icone" data-a="mes" data-n="-1" aria-label="Mês anterior">${I.esq}</button>
  <h1><button data-a="escolherMes">${maiuscula(R.nomeDoMes(mes))} <span>${mes.slice(0, 4)}</span></button></h1>
  <button class="icone" data-a="mes" data-n="1" aria-label="Próximo mês">${I.dir}</button></div>${ferramentas()}</header>${linhaNuvem()}`;
const topoTitulo = t => `<header class="topo"><h1>${t}</h1>${ferramentas()}</header>${linhaNuvem()}`;

// Meses passados com algo que a Euro ainda não recebeu
function mesesPendentes(tipo) {
  const atual = HOJE_MES();
  if (tipo === 'gas') return Object.keys(estado.gas).filter(m => m < atual && !estado.gas[m].importado && Object.keys(estado.gas[m].leituras || {}).length && R.precisaEnviar('gas', estado.gas[m])).sort();
  return [...new Set(Object.values(estado[tipo]).filter(x => R.precisaEnviar(tipo, x)).map(x => R.mesDe(x.data)))].filter(m => m < atual).sort();
}
function faixaPendentes(tipo, tela) {
  const p = mesesPendentes(tipo).filter(m => m !== mes);
  return p.length ? `<a class="faixa" href="#${tela}/${p[0]}">Falta enviar ${p.map(R.mesBarra).join(', ')} para a Euro. <b>Ver</b></a>` : '';
}
const barra = () => {
  const itens = [['saloes', 'Salões', `saloes/${mes}`, 'reservas'], ['gas', 'Gás', `gas/${mes}`, 'gas'], ['mudancas', 'Mudanças', `mudancas/${mes}`, 'mudancas'], ['historico', 'Histórico', 'historico']];
  return `<nav class="barra">${itens.map(([t, n, h, tipo]) => `<a href="#${h}" ${rota.tela === t ? 'aria-current="page"' : ''}>${I[t]}<span>${n}</span>${tipo && mesesPendentes(tipo).length ? '<i aria-label="há pendências"></i>' : ''}</a>`).join('')}</nav>`;
};
function etiqueta(tipo, x) {
  const s = R.situacao(tipo, x);
  return { novo: '<span class="et aberto">Não enviado</span>', enviado: '<span class="et ok">Enviado</span>', corrigido: '<span class="et alerta">Mudou, reenviar</span>', cancelado: '<span class="et alerta">Avisar cancelamento</span>', nada: '<span class="et">Cancelada</span>' }[s];
}

// ---------- GÁS: lista ----------
function telaGas() {
  const g = estado.gas[mes], falta = R.faltando(estado.gas, mes), lidas = UNIDADES.length - falta.length;
  const futuro = mes > R.somarMes(HOJE_MES(), 1);
  const s = g && lidas ? R.situacao('gas', g) : 'novo';
  let acao, linha;
  if (futuro) { acao = ''; linha = 'Este mês ainda não chegou.'; }
  else if (!lidas) { acao = `<a class="principal" href="#gas/${mes}/101">Iniciar medição de gás</a>`; linha = 'Nenhum apartamento lido ainda.'; }
  else if (falta.length) {
    acao = `<a class="principal" href="#gas/${mes}/${falta[0]}">Continuar no ${falta[0]}</a><a class="secundario" href="#enviar/gas/${mes}">Enviar assim</a>`;
    linha = `${lidas} de ${UNIDADES.length} apartamentos. ${falta.length === 1 ? 'Falta' : 'Faltam'} ${falta.length}.`;
  } else {
    acao = `<a class="${s === 'enviado' ? 'secundario' : 'principal'}" href="#enviar/gas/${mes}">Enviar para a Euro</a>`;
    const prox = R.somarMes(mes, 1);
    if (s === 'enviado' && mes === HOJE_MES() && !estado.gas[prox]) acao += `<a class="principal" href="#gas/${prox}">Ir para ${R.nomeDoMes(prox)}</a>`;
    linha = s === 'enviado' ? (g.enviado.em ? `Enviado para a Euro em ${R.quando(g.enviado.em)}.` : 'Completo. Veio da planilha antiga.')
      : s === 'corrigido' ? 'Uma leitura mudou depois do envio. Envie de novo para a Euro.' : 'Medição completa, pronta para enviar.';
  }
  const vazio = !Object.keys(estado.gas).length;
  const linhas = [];
  for (let a = 1; a <= R.ANDARES; a++) {
    linhas.push(`<div class="andar">${UNIDADES.filter(u => Math.floor(u / 100) === a).map(u => {
      const v = R.leitura(estado.gas, mes, u), ant = R.leituraAnterior(estado.gas, mes, u);
      const olho = v !== null && R.avaliarLeitura(estado.gas, mes, u, v);
      return `<${futuro ? 'span' : 'a'} class="cel ${v === null ? 'falta' : olho ? 'olhar' : 'lido'}" ${futuro ? '' : `href="#gas/${mes}/${u}"`} aria-label="Apartamento ${u}, ${v === null ? 'falta ler' : 'leitura ' + v}"><small>${u}</small><b>${v ?? ant?.valor ?? '–'}</b></${futuro ? 'span' : 'a'}>`;
    }).join('')}</div>`);
  }
  return `${topoMes()}<main class="duas"><section>
    ${vazio ? '<a class="faixa" href="#ajustes">Para ter a leitura do mês passado, importe o histórico das planilhas. <b>Abrir ajustes</b></a>' : ''}
    ${faixaPendentes('gas', 'gas')}
    <div class="progresso" role="img" aria-label="${lidas} de ${UNIDADES.length} lidos"><i style="width:${lidas / UNIDADES.length * 100}%"></i></div>
    <p class="estado">${linha}</p>
    <div class="acoes">${acao}</div>
    ${lidas ? `<label class="linha-campo">Data da leitura <input type="date" data-m="dataGas" value="${g.data || ''}"></label>` : ''}
    </section><section class="predio">${linhas.join('')}
    <p class="legenda"><span><i class="falta"></i>Falta ler (mostra a última leitura)</span><span><i class="lido"></i>Lido</span><span><i class="olhar"></i>Conferir</span></p></section></main>${barra()}`;
}

// ---------- GÁS: leitura de um apartamento ----------
let medidor = null;
function prepararMedidor(u) {
  if (medidor?.mes === mes && medidor.u === u && medidor.tocado) return;
  const v = R.leitura(estado.gas, mes, u), ant = R.leituraAnterior(estado.gas, mes, u);
  medidor = { mes, u, valor: v ?? ant?.valor ?? 0, tocado: false };
}
const vizinho = (u, n) => UNIDADES[UNIDADES.indexOf(u) + n] || null;

function telaLer() {
  prepararMedidor(rota.u);
  const { u } = medidor, ant = R.leituraAnterior(estado.gas, mes, u), feito = R.leitura(estado.gas, mes, u);
  const casas = Math.max(4, String(medidor.valor).length, String(ant?.valor ?? 0).length);
  const falta = R.faltando(estado.gas, mes).length, a = vizinho(u, -1), p = vizinho(u, 1);
  const obs = estado.gas[mes]?.obs?.[u];
  return `<div class="ler"><header class="topo"><button class="icone" data-a="sairLeitura" aria-label="Fechar">${I.fechar}</button>
    <p class="titulo-ler">${maiuscula(R.mesBarra(mes))}<small role="status">${esc(recado) || (falta ? `${UNIDADES.length - falta} de ${UNIDADES.length} lidos` : 'todos lidos')}</small></p>
    <div class="ferramentas"><button class="icone" data-a="desfazer" aria-label="Desfazer" ${D.podeDesfazer() ? '' : 'disabled'}>${I.desfazer}</button>
    <button class="icone" data-a="refazer" aria-label="Refazer" ${D.podeRefazer() ? '' : 'disabled'}>${I.refazer}</button></div></header>
    <div class="progresso"><i style="width:${(UNIDADES.length - falta) / UNIDADES.length * 100}%"></i></div>
    <div class="aptos"><button data-a="irApto" data-u="${a || ''}" ${a ? '' : 'disabled'} aria-label="Apartamento anterior">${I.esq}${a || ''}</button>
      <h1><button data-a="escolherApto" aria-label="Apartamento ${u}. Escolher outro">${u}${I.grade}</button></h1>
      <button data-a="irApto" data-u="${p || ''}" ${p ? '' : 'disabled'} aria-label="Próximo apartamento">${p || ''}${I.dir}</button></div>
    <div class="medidor" style="--casas:${casas}">
      ${[...Array(casas).keys()].map(i => { const n = 10 ** (casas - 1 - i); return `<div class="casa"><button data-a="girar" data-n="${n}" aria-label="Somar ${n}">${I.mais}</button><button class="tambor" data-a="digitar" tabindex="-1" aria-hidden="true"><b></b></button><button data-a="girar" data-n="-${n}" aria-label="Diminuir ${n}">${I.menos}</button></div>`; }).join('')}</div>
    <p class="so-leitor" id="valor-lido" aria-live="polite"></p>
    <dl class="comparar"><div><dt>${ant ? maiuscula(R.mesBarra(ant.mes)) : 'Mês passado'}</dt><dd>${ant ? ant.valor : 'sem leitura'}</dd></div>
      <div><dt>Subiu</dt><dd id="subiu"></dd></div><div><dt>Situação</dt><dd>${feito === null ? 'Falta ler' : 'Anotado: ' + feito}</dd></div></dl>
    <p class="cuidado" id="cuidado"></p>
    <div class="rodape-ler"><div class="extras"><button class="simples" data-a="digitar">Digitar</button><button class="simples" data-a="anotar">${obs ? 'Ver observação' : 'Observação'}</button><button class="simples" data-a="verApto">Meses anteriores</button></div>
      <button class="principal" data-a="salvarLeitura"><span id="rotulo-salvar"></span><small id="destino"></small></button>
      <button class="simples" data-a="pular">Pular sem anotar</button></div></div>`;
}
const ritmo = t => t < 1 ? 'o relógio quase não anda' : `o costume é perto de ${Math.round(t)} por mês`;
function pintarMedidor(sentido = 0) {
  const { u, valor } = medidor, casas = document.querySelectorAll('.tambor');
  if (!casas.length) return;
  if (String(valor).length > casas.length) { mostrar(); return; }
  const s = String(valor).padStart(casas.length, '0'), feito = R.leitura(estado.gas, mes, u), ant = R.leituraAnterior(estado.gas, mes, u);
  const zeros = casas.length - String(valor).length;
  casas.forEach((c, i) => {
    const b = $('b', c);
    if (b.textContent !== s[i]) {
      b.textContent = s[i];
      if (sentido) { c.classList.remove('sobe', 'desce'); void c.offsetWidth; c.classList.add(sentido > 0 ? 'sobe' : 'desce'); }
    }
    c.classList.toggle('zero', i < zeros);
  });
  $('.medidor').classList.toggle('previo', feito === null && !medidor.tocado);
  $('#valor-lido').textContent = `Leitura ${valor}`;
  $('#subiu').textContent = ant ? (valor < ant.valor ? `−${ant.valor - valor}` : valor - ant.valor) : '–';
  const a = R.avaliarLeitura(estado.gas, mes, u, valor), t = R.consumoTipico(estado.gas, mes, u);
  $('#cuidado').textContent = a === 'menor' ? 'Está menor que a última leitura. Confira o relógio.' : a === 'alto' ? `Subiu bem mais que o normal: ${ritmo(t)}.` : '';
  const igual = feito === valor, prox = R.proximaFaltando(estado.gas, mes, u);
  $('#rotulo-salvar').textContent = igual ? (prox ? `Ir para o ${prox}` : 'Voltar para a lista') : `Salvar ${valor}`;
  $('#destino').textContent = igual ? 'já está anotado' : prox ? `e ir para o ${prox}` : 'e terminar';
}

// Já foi para a Euro (ou é de ano passado)? Pergunta antes de mexer.
async function confirmarMesFechado() {
  const g = estado.gas[mes];
  if (!g?.enviado || R.situacao('gas', g) !== 'enviado') return true;
  return await perguntar({
    titulo: g.enviado.em ? `${maiuscula(R.mesBarra(mes))} já foi enviado` : `${maiuscula(R.mesBarra(mes))} é um mês antigo`,
    texto: g.enviado.em ? 'Se você mudar, vai precisar enviar de novo para a Euro.' : 'Esta leitura veio da planilha. Quer mesmo mudar?', sim: 'Mudar mesmo assim',
  });
}
async function salvarLeitura(seguir = true) {
  const { u, valor } = medidor, feito = R.leitura(estado.gas, mes, u), ant = R.leituraAnterior(estado.gas, mes, u);
  if (feito !== valor) {
    const a = R.avaliarLeitura(estado.gas, mes, u, valor);
    if (a && !await perguntar({
      titulo: a === 'menor' ? `${valor} é menor que ${ant.valor}` : `Subiu ${valor - ant.valor} de uma vez`,
      texto: a === 'menor' ? `Em ${R.mesBarra(ant.mes)} o apto ${u} marcava ${ant.valor}. O relógio só volta se foi trocado. Está certo?` : `No apto ${u}, ${ritmo(R.consumoTipico(estado.gas, mes, u))}. O número está certo?`,
      sim: `Está certo, salvar ${valor}`, nao: 'Corrigir',
    })) return false;
    if (feito !== null && !await confirmarMesFechado()) return false;
    aplicar(`Gás ${R.mesBarra(mes)}: apto ${u} = ${valor}${feito !== null ? ` (era ${feito})` : ''}`,
      [mudar('gas', mes, { [`leituras.${u}`]: valor, ...(estado.gas[mes]?.data ? {} : { data: R.hoje() }) })]);
   
  }
  const recadoSalvo = () => { if (feito !== valor) aviso(`Apto ${u}: ${valor} salvo`, { botao: 'Desfazer', acao: () => acoes.desfazer() }); };
  medidor.tocado = false;
  if (!seguir) return true;
  const prox = R.proximaFaltando(estado.gas, mes, u);
  trocar(prox ? `gas/${mes}/${prox}` : `gas/${mes}`);
  if (prox || feito !== null) recadoSalvo();
  else {
    if (await perguntar({ titulo: 'Medição completa', texto: `Os ${UNIDADES.length} apartamentos de ${R.mesBarra(mes)} estão anotados.`, sim: 'Enviar para a Euro', nao: 'Conferir a lista primeiro' })) ir(`enviar/gas/${mes}`);
  }
  return true;
}
async function podeSair() {
  if (!medidor?.tocado || medidor.valor === R.leitura(estado.gas, medidor.mes, medidor.u)) { if (medidor) medidor.tocado = false; return true; }
  const r = await perguntar({ titulo: `Salvar ${medidor.valor} no apto ${medidor.u}?`, texto: 'Você mudou o número e ainda não salvou.', sim: 'Salvar', outro: 'Descartar', nao: 'Continuar aqui' });
  if (r === 'sim') return salvarLeitura(false);
  if (r === 'outro') { medidor.tocado = false; return true; }
  return false;
}

// ---------- SALÕES ----------
function painelMes(m) {
  const porDia = {};
  for (const [id, r] of Object.entries(estado.reservas)) if (!r.cancelada && R.mesDe(r.data) === m) (porDia[r.data] ??= []).push({ id, ...r });
  return `<div class="painel">${R.diasDoCalendario(m).map(d => {
    if (!d) return '<span class="dia fora"></span>';
    const rs = (porDia[d] || []).sort((a, b) => a.espaco.localeCompare(b.espaco));
    return `<button class="dia ${d === R.hoje() ? 'hoje' : d < R.hoje() ? 'passou' : ''}" data-a="abrirDia" data-d="${d}" aria-label="${R.dataLonga(d)}${rs.length ? ': ' + rs.map(r => `${ESPACOS[r.espaco]}, apto ${r.unidade}`).join('; ') : ', livre'}"><span>${+d.slice(8)}</span>${rs.map(r => `<b class="${r.espaco}">${r.unidade}</b>`).join('')}</button>`;
  }).join('')}</div>`;
}
function telaSaloes() {
  const lista = R.doMes(estado.reservas, mes), pend = lista.filter(r => R.precisaEnviar('reservas', r)).length;
  const ativas = lista.filter(r => !r.cancelada);
  return `${topoMes()}<main class="duas"><section>${faixaPendentes('reservas', 'saloes')}
    <div class="acoes"><button class="${pend ? 'secundario' : 'principal'}" data-a="novaReserva">Nova reserva</button>
      <a class="${pend ? 'principal' : 'secundario'}" href="#enviar/reservas/${mes}">Enviar para a Euro</a></div>
    <div class="calendario"><div class="semana">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(d => `<span>${d}</span>`).join('')}</div>
    <div class="janela"><div class="trilho">${[-1, 0, 1].map(n => painelMes(R.somarMes(mes, n))).join('')}</div></div></div>
    <p class="legenda"><span><i class="churrasqueira"></i>Churrasqueira</span><span><i class="gourmet"></i>Salão gourmet</span>
      ${mes !== HOJE_MES() ? '<button class="simples" data-a="hoje">Voltar para hoje</button>' : ''}</p></section>
    <section><p class="estado">${ativas.length ? `${plural(ativas.length, 'reserva', 'reservas')} em ${R.nomeDoMes(mes)}${pend ? `, ${pend} para enviar` : ', tudo enviado'}.` : 'Nenhuma reserva neste mês. Toque em um dia para reservar.'}</p>
    <ul class="lista">${lista.map(r => itemReserva(r)).join('')}</ul></section></main>${barra()}`;
}
const itemReserva = r => `<li><button data-a="abrirDia" data-d="${r.data}" class="${r.cancelada ? 'cancelada' : ''}"><span class="data"><b>${r.data.slice(8)}</b>${R.diaSemana(r.data).slice(0, 3)}</span>
  <span class="corpo"><b>${r.unidade}</b> ${esc(r.nome || '')}<small class="${r.espaco}">${ESPACOS[r.espaco]}</small></span>${etiqueta('reservas', r)}</button></li>`;

function abrirDia(d) {
  const todas = Object.entries(estado.reservas).map(([id, r]) => ({ id, ...r })).filter(r => r.data === d);
  const linhas = Object.keys(ESPACOS).map(e => {
    const r = todas.find(x => x.espaco === e && !x.cancelada);
    return `<div class="espaco ${e}"><h3>${ESPACOS[e]}</h3>${r ? `<p><b>${r.unidade}</b> ${esc(r.nome || '')} ${etiqueta('reservas', r)}</p>${r.obs ? `<p class="obs">${esc(r.obs)}</p>` : ''}
      <div class="lado"><button class="secundario" data-a="editarReserva" data-id="${r.id}">Editar</button><button class="secundario tinta-perigo" data-a="cancelarReserva" data-id="${r.id}">Cancelar reserva</button></div>`
      : `<p class="livre">Livre</p><button class="secundario" data-a="novaReserva" data-d="${d}" data-e="${e}">Reservar</button>`}</div>`;
  }).join('');
  const canc = todas.filter(r => r.cancelada);
  folha(`<h2>${R.dataLonga(d)}</h2>${linhas}
    ${canc.length ? `<h3>Canceladas</h3>${canc.map(r => `<p class="canc"><span>${r.unidade} ${esc(r.nome || '')}, ${ESPACOS[r.espaco].toLowerCase()}</span><button class="simples" data-a="recolocarReserva" data-id="${r.id}">Recolocar</button></p>`).join('')}` : ''}
    <div class="botoes"><button class="simples" data-a="fecharFolha">Fechar</button></div>`);
}

const campoUnidade = v => `<label>Apartamento<input name="unidade" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="Ex.: 1503" value="${esc(v || '')}" required></label>`;
const lerUnidade = (f, erro) => {
  const u = f.unidade.value.trim();
  if (UNIDADES.includes(u)) return u;
  erro(u ? `O apto ${u} não existe. Vai do 101 ao 1604, com final de 1 a 4.` : 'Escreva o número do apartamento.');
  f.unidade.focus();
  return null;
};
function prepararFormulario(d, aoSalvar) {
  const f = $('form', d), erro = t => { $('.erro-form', f).textContent = t; };
  // Sugere o nome que já foi usado nesse apartamento
  let sugerido = f.nome.value === '' ? '' : null;
  f.unidade.addEventListener('input', () => {
    erro('');
    if (sugerido === null || f.nome.value !== sugerido) return;
    sugerido = UNIDADES.includes(f.unidade.value) ? R.nomeConhecido(estado.reservas, estado.mudancas, f.unidade.value) : '';
    f.nome.value = sugerido;
  });
  f.addEventListener('submit', e => { e.preventDefault(); aoSalvar(f, erro); });
}

function formularioReserva({ id, data, espaco }) {
  const r = id ? estado.reservas[id] : { data, espaco };
  const d = folha(`<form novalidate><h2>${id ? 'Editar reserva' : 'Nova reserva'}</h2>
    <fieldset class="escolha"><legend>${id ? 'Local' : 'Local (pode marcar os dois)'}</legend>${Object.entries(ESPACOS).map(([e, n]) => `<label class="${e}"><input type="${id ? 'radio' : 'checkbox'}" name="espaco" value="${e}" ${r.espaco === e ? 'checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>
    <div class="par">${campoUnidade(r.unidade)}<label>Data<input type="date" name="data" value="${r.data || ''}" required></label></div>
    <label>Morador (opcional)<input name="nome" autocomplete="off" value="${esc(r.nome || '')}"></label>
    <label>Observação (opcional)<input name="obs" autocomplete="off" value="${esc(r.obs || '')}"></label>
    <p class="erro-form" role="alert"></p>
    <div class="botoes"><button class="principal">${id ? 'Salvar mudanças' : 'Reservar'}</button><button type="button" class="simples" data-a="fecharFolha">Voltar</button></div></form>`, { formulario: true });
  prepararFormulario(d, async (f, erro) => {
    const locais = [...f.querySelectorAll('[name=espaco]:checked')].map(x => x.value);
    if (!locais.length) return erro('Escolha a churrasqueira, o salão gourmet ou os dois.');
    const unidade = lerUnidade(f, erro);
    if (!unidade) return;
    const data = f.data.value;
    if (!R.dataValida(data)) return erro('Escolha a data.');
    for (const e of locais) {
      const o = R.ocupante(estado.reservas, data, e, id);
      if (o) return erro(`${ESPACOS[e]} já está com o apto ${o.unidade}${o.nome ? ` (${o.nome})` : ''} em ${R.dataBR(data)}.`);
    }
    if (!id && data < R.hoje() && !await perguntar({ titulo: 'Essa data já passou', texto: `Registrar a reserva em ${R.dataBR(data)} mesmo assim?`, sim: 'Registrar' })) return;
    const campos = { data, unidade, nome: f.nome.value.trim(), obs: f.obs.value.trim() };
    const onde = locais.map(e => ESPACOS[e]).join(' e ');
    if (id) {
      const m = mudar('reservas', id, { ...campos, espaco: locais[0] });
      if (r.enviado && ['data', 'unidade', 'espaco'].some(c => c in m.depois) && !await perguntar({ titulo: 'Esta reserva já foi enviada', texto: 'Se mudar, ela volta a aparecer para enviar, marcada como correção.', sim: 'Mudar mesmo assim' })) return;
      aplicar(`Editou reserva: ${onde}, apto ${unidade}, ${R.dataBR(data)}`, [m]);
    } else aplicar(`Reservou ${onde}: apto ${unidade}, ${R.dataBR(data)}`, locais.map(e => criar('reservas', { ...campos, espaco: e })));
    fecharFolhas();
    if (R.mesDe(data) !== mes) trocar(`saloes/${R.mesDe(data)}`);
    aviso(id ? 'Reserva atualizada' : `Reservado para o ${unidade} em ${R.diaMes(data)}`, { botao: 'Desfazer', acao: () => acoes.desfazer() });
  });
  if (!id) f0(d);
}
const f0 = d => $('[name=unidade]', d).focus();

// ---------- MUDANÇAS ----------
function telaMudancas() {
  const lista = R.doMes(estado.mudancas, mes), pend = lista.filter(m => R.precisaEnviar('mudancas', m)).length;
  const grupo = t => {
    const g = lista.filter(m => m.tipo === t);
    return `<section><h2 class="grupo">${TIPOS_MUDANCA[t]}</h2>${g.length ? `<ul class="lista">${g.map(m => `<li><button data-a="editarMudanca" data-id="${m.id}" class="${m.cancelada ? 'cancelada' : ''}"><span class="data"><b>${m.data.slice(8)}</b>${R.diaSemana(m.data).slice(0, 3)}</span><span class="corpo"><b>${m.unidade}</b> ${esc(m.nome || '')}${m.obs ? `<small>${esc(m.obs)}</small>` : ''}</span>${etiqueta('mudancas', m)}</button></li>`).join('')}</ul>` : `<p class="estado">Nenhuma ${t === 'saida' ? 'saída' : 'entrada'} em ${R.nomeDoMes(mes)}.</p>`}</section>`;
  };
  return `${topoMes()}<main>${faixaPendentes('mudancas', 'mudancas')}
    <div class="acoes"><button class="${pend ? 'secundario' : 'principal'}" data-a="novaMudanca">Registrar mudança</button>
    <a class="${pend ? 'principal' : 'secundario'}" href="#enviar/mudancas/${mes}">Enviar para a Euro</a></div>
    <div class="duas">${grupo('saida')}${grupo('entrada')}</div></main>${barra()}`;
}
function formularioMudanca(id) {
  const m = id ? estado.mudancas[id] : { data: mes === HOJE_MES() ? R.hoje() : `${mes}-01` };
  const d = folha(`<form novalidate><h2>${id ? 'Editar mudança' : 'Registrar mudança'}</h2>
    ${m.cancelada ? '<p class="obs">Esta mudança está cancelada.</p>' : ''}
    <fieldset class="escolha"><legend>O apartamento teve</legend>${Object.entries(TIPOS_MUDANCA).map(([e, n]) => `<label><input type="radio" name="tipo" value="${e}" ${m.tipo === e ? 'checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>
    <div class="par">${campoUnidade(m.unidade)}<label>Data<input type="date" name="data" value="${m.data}" required></label></div>
    <label>Morador (opcional)<input name="nome" autocomplete="off" value="${esc(m.nome || '')}"></label>
    <label>Observação (opcional)<input name="obs" autocomplete="off" value="${esc(m.obs || '')}"></label>
    <p class="erro-form" role="alert"></p>
    <div class="botoes"><button class="principal">${id ? 'Salvar mudanças' : 'Registrar'}</button>
    ${id ? (m.cancelada ? `<button type="button" class="secundario" data-a="recolocarMudanca" data-id="${id}">Recolocar</button>` : `<button type="button" class="secundario tinta-perigo" data-a="cancelarMudanca" data-id="${id}">Cancelar esta mudança</button>`) : ''}
    <button type="button" class="simples" data-a="fecharFolha">Voltar</button></div></form>`, { formulario: true });
  prepararFormulario(d, async (f, erro) => {
    const tipo = f.tipo.value;
    if (!tipo) return erro('Escolha saída ou entrada.');
    const unidade = lerUnidade(f, erro);
    if (!unidade) return;
    const data = f.data.value;
    if (!R.dataValida(data)) return erro('Escolha a data.');
    const campos = { tipo, unidade, data, nome: f.nome.value.trim(), obs: f.obs.value.trim() };
    const texto = `${TIPOS_MUDANCA[tipo].toLowerCase()} do apto ${unidade} em ${R.dataBR(data)}`;
    const repetida = Object.entries(estado.mudancas).some(([i, x]) => i !== id && !x.cancelada && x.tipo === tipo && x.unidade === unidade && x.data === data);
    if (repetida) return erro(`Já existe uma ${texto}.`);
    if (id) {
      const c = mudar('mudancas', id, campos);
      if (m.enviado && ['data', 'unidade', 'tipo'].some(k => k in c.depois) && !await perguntar({ titulo: 'Esta mudança já foi enviada', texto: 'Se alterar, ela volta a aparecer para enviar, marcada como correção.', sim: 'Alterar mesmo assim' })) return;
      aplicar(`Editou mudança: ${texto}`, [c]);
    } else aplicar(`Registrou ${texto}`, [criar('mudancas', campos)]);
    fecharFolhas();
    if (R.mesDe(data) !== mes) trocar(`mudancas/${R.mesDe(data)}`);
    aviso(id ? 'Mudança atualizada' : `Anotado: ${texto}`, { botao: 'Desfazer', acao: () => acoes.desfazer() });
  });
  if (!id) f0(d);
}

// ---------- ENVIAR ----------
let envio = { chave: '', tudo: null, arquivo: null, textoPDF: '' };
const itensEnvio = tipo => R.doMes(estado[tipo], mes);
function documentoAtual(tipo) {
  if (tipo === 'gas') return { doc: R.documentoGas(estado.gas, mes, nomeCondominio()), itens: [] };
  const todos = itensEnvio(tipo), novos = todos.filter(x => R.precisaEnviar(tipo, x));
  const ativos = todos.filter(x => !x.cancelada || R.situacao(tipo, x) === 'cancelado');
  const mistura = novos.length > 0 && novos.length < ativos.length;
  const soNovos = mistura && !envio.tudo, itens = soNovos ? novos : ativos;
  return { doc: (tipo === 'reservas' ? R.documentoReservas : R.documentoMudancas)(itens, mes, nomeCondominio(), soNovos), itens, novos, ativos, mistura };
}
const previa = doc => `<article class="papel"><h2>${esc(doc.titulo)}</h2><p>${esc(doc.nome)}${doc.info ? `<br>${esc(doc.info)}` : ''}</p>
  <div class="rolar"><table class="${doc.tipo}"><thead><tr>${(doc.tipo === 'gas' ? ['Apto', 'Leitura atual'] : doc.colunas).map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${doc.linhas.map(l => doc.tipo === 'gas'
    ? `<tr><td>${l[0]}</td><td><b>${l[2] === '-' ? 'não lido' : esc(l[2])}</b> <small>${esc(R.textoAnterior(doc, l))}</small></td></tr>`
    : `<tr>${l.map((c, i) => `<td class="${doc.colunas[i] === 'Apto' ? 'apto' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  ${doc.notas.map(n => `<p>${esc(n)}</p>`).join('')}</article>`;

// Mês vazio: mostra em quais meses há o que enviar
function semNada(tipo) {
  const nomes = { gas: 'Nenhuma leitura', reservas: 'Nenhuma reserva', mudancas: 'Nenhuma mudança' };
  const conta = {};
  if (tipo !== 'gas') for (const x of Object.values(estado[tipo])) if (!x.cancelada) conta[R.mesDe(x.data)] = (conta[R.mesDe(x.data)] || 0) + 1;
  const meses = Object.keys(conta).sort().reverse().slice(0, 6);
  return `<p class="estado">${nomes[tipo]} em ${R.mesExtenso(mes)}, então não há o que enviar.</p>
    ${meses.length ? `<h2 class="grupo">Meses com registro</h2><div class="acoes">${meses.map(m => `<a class="secundario" href="#enviar/${tipo}/${m}">${maiuscula(R.mesBarra(m))} (${conta[m]})</a>`).join('')}</div>` : ''}`;
}
function telaEnviar() {
  const { tipo } = rota, chave = tipo + mes;
  if (envio.chave !== chave) envio = { chave, tudo: true, arquivo: null, textoPDF: '' };
  const volta = { gas: 'gas', reservas: 'saloes', mudancas: 'mudancas' }[tipo];
  const { doc, novos, ativos, mistura } = documentoAtual(tipo);
  const vazio = tipo === 'gas' ? R.faltando(estado.gas, mes).length === UNIDADES.length : !ativos.length;
  const falta = tipo === 'gas' ? R.faltando(estado.gas, mes) : [];
  if (!vazio) prepararPDF(doc);
  return `<header class="topo"><a class="icone" href="#${volta}/${mes}" aria-label="Voltar">${I.esq}</a><h1>Enviar para a Euro</h1></header>
    <main class="enviar">${vazio ? semNada(tipo) : `
    ${falta.length ? `<a class="faixa" href="#gas/${mes}/${falta[0]}">${falta.length === 1 ? 'Falta ler' : 'Faltam'} ${falta.length > 8 ? `${falta.length} apartamentos` : falta.join(', ')}. <b>Completar</b></a>` : ''}
    ${mistura ? `<fieldset class="escolha"><legend>O que enviar</legend><label><input type="radio" name="escopo" data-m="escopo" value="" ${envio.tudo ? '' : 'checked'}><span>Só o que falta (${novos.length})</span></label><label><input type="radio" name="escopo" data-m="escopo" value="1" ${envio.tudo ? 'checked' : ''}><span>Mês inteiro (${ativos.length})</span></label></fieldset>` : ''}
    ${previa(doc)}
    <div class="acoes presa"><button class="principal" data-a="enviarPDF">${toque() ? 'Enviar PDF' : 'Baixar PDF'}</button><button class="secundario" data-a="enviarMensagem">Enviar mensagem</button>
    <div class="extras"><button class="simples" data-a="copiarTexto">Copiar texto</button>${toque() ? '<button class="simples" data-a="baixarPDF">Baixar PDF</button>' : ''}<button class="simples" data-a="marcarEnviado">Já enviei</button></div></div>`}</main>`;
}
const toque = () => matchMedia('(pointer:coarse)').matches && !!navigator.canShare;
// O iPhone só abre o compartilhamento se o arquivo já estiver pronto no toque
function prepararPDF(doc) {
  if (envio.arquivo && envio.textoPDF === doc.texto) return;
  envio.textoPDF = doc.texto; envio.arquivo = null;
  carregarPDF().then(() => { if (envio.textoPDF === doc.texto) envio.arquivo = gerarPDF(doc); })
    .catch(e => aviso(e.message, { erro: true }));
}
function baixar(arquivo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo); a.download = arquivo.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// Devolve true se compartilhou ou baixou, false se a pessoa desistiu
async function compartilhar(arquivo) {
  if (!arquivo) { aviso('O PDF ainda está sendo montado. Toque de novo.'); return false; }
  if (toque() && navigator.canShare({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  baixar(arquivo);
  return true;
}
async function confirmarEnvio(via) {
  const { tipo } = rota, m = mes, { doc, itens } = documentoAtual(tipo);
  if (!await perguntar({
    titulo: 'A Euro já recebeu?', sim: 'Sim, marcar como enviado', nao: 'Ainda não',
    texto: via === 'PDF' && !toque() ? 'O PDF foi baixado. Anexe na conversa da Euro e depois confirme aqui.' : `${R.NOME_TIPO[tipo]} de ${R.mesBarra(m)}. Isso guarda uma cópia no histórico de envios.`,
  })) return;
  const em = Date.now(), marcar = (col, id, x) => mudar(col, id, { enviado: { em, chave: R.chaveDe(tipo, x) } });
  const alvo = tipo === 'gas' ? [marcar('gas', m, estado.gas[m])] : itens.map(x => marcar(tipo, x.id, x));
  aplicar(`Enviou para a Euro: ${R.NOME_TIPO[tipo].toLowerCase()} de ${R.mesBarra(m)}`,
    [...alvo, criar('envios', { tipo, mes: m, em, via, documento: JSON.stringify(doc) })], { envio: true });
  ir(`${{ gas: 'gas', reservas: 'saloes', mudancas: 'mudancas' }[tipo]}/${m}`);
  aviso('Marcado como enviado', { botao: 'Desfazer', acao: () => acoes.desfazer() });
}
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); aviso('Mensagem copiada'); return true; }
  catch { aviso('Não consegui copiar neste navegador.', { erro: true }); return false; }
}

// ---------- HISTÓRICO ----------
let abaHistorico = 'envios';
const abertos = new Set();
function telaHistorico() {
  const envios = Object.entries(estado.envios).sort((a, b) => b[1].em - a[1].em);
  const listaEnvios = envios.length ? `<ul class="lista">${envios.map(([id, e]) => `<li><button data-a="verEnvio" data-id="${id}"><span class="corpo"><b class="texto">${R.NOME_TIPO[e.tipo]}, ${R.mesBarra(e.mes)}</b><small>${R.quando(e.em)}, por ${esc(e.via)}</small></span>${I.dir}</button></li>`).join('')}</ul>`
    : '<p class="estado">Os envios para a Euro ficam guardados aqui, com uma cópia do que foi mandado.</p>';
  const regs = Object.entries(estado.historico).sort((a, b) => b[1].em - a[1].em);
  const linha = ([id, h]) => {
    const desfeito = D.foiDesfeito(id), da = h.mudancas !== '[]' && !h.desfaz && !h.refaz;
    return `<li class="reg ${desfeito ? 'cancelada' : ''}"><span class="corpo"><span>${esc(h.descricao)}</span><small>${R.quando(h.em).slice(-5)}</small></span>${da ? (desfeito ? '<span class="et">Desfeito</span>' : `<button class="simples" data-a="desfazerItem" data-id="${id}">Desfazer</button>`) : ''}</li>`;
  };
  // Junta as leituras de gás seguidas, para não encher a tela
  let dia = '', html = '';
  for (let i = 0; i < regs.length;) {
    const [id, h] = regs[i], d = R.isoDe(new Date(h.em)), g = h.descricao.match(/^Gás (\S+): apto/)?.[1];
    if (d !== dia) { html += `${dia ? '</ul>' : ''}<h2 class="grupo">${d === R.hoje() ? 'Hoje' : R.dataBR(d)}</h2><ul class="lista">`; dia = d; }
    let j = i + 1;
    if (g) while (j < regs.length && regs[j][1].descricao.startsWith(`Gás ${g}: apto`) && R.isoDe(new Date(regs[j][1].em)) === d) j++;
    if (j - i > 3) {
      const k = regs[j - 1][0], aberto = abertos.has(k);
      html += `<li><button data-a="abrirGrupo" data-k="${k}" aria-expanded="${aberto}"><span class="corpo"><span>Gás ${g}: ${j - i} leituras</span><small>${R.quando(regs[j - 1][1].em).slice(-5)} a ${R.quando(h.em).slice(-5)}</small></span><span class="et">${aberto ? 'Fechar' : 'Ver'}</span></button></li>${aberto ? regs.slice(i, j).map(linha).join('') : ''}`;
    } else html += regs.slice(i, j).map(linha).join('');
    i = j;
  }
  const alteracoes = regs.length ? html + `</ul>${D.nuvem && regs.length >= 200 ? '<div class="acoes"><button class="secundario" data-a="maisHistorico">Ver mais antigas</button></div>' : ''}` : '<p class="estado">Tudo que for anotado, mudado ou desfeito aparece aqui.</p>';
  return `${topoTitulo('Histórico')}<main class="estreito"><fieldset class="escolha"><legend class="so-leitor">Mostrar</legend>
    ${[['envios', 'Envios para a Euro'], ['alteracoes', 'Alterações']].map(([v, n]) => `<label><input type="radio" name="aba" data-m="abaHistorico" value="${v}" ${abaHistorico === v ? 'checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>
    ${abaHistorico === 'envios' ? listaEnvios : alteracoes}</main>${barra()}`;
}

// ---------- AJUSTES ----------
function estadoPlanilha() {
  if (!Planilha.ligada()) return 'Copia gás, reservas e mudanças para as duas planilhas. Veja a etapa 5 do passo a passo.';
  if (Planilha.erro) return `A última atualização falhou: ${esc(Planilha.erro)}`;
  const n = Planilha.pendentes().length;
  return n ? `Falta atualizar ${plural(n, 'mês', 'meses')}. Acontece sozinho em alguns segundos.` : 'As duas planilhas estão em dia.';
}
function telaAjustes() {
  const c = config();
  return `${topoTitulo('Ajustes')}<main class="estreito"><form id="ajustes" novalidate>
    <section class="bloco"><label>Nome do condomínio<input name="nome" autocomplete="off" value="${esc(c.nome || '')}" placeholder="Aparece no PDF e na mensagem"></label>
    <label>WhatsApp da Euro, com DDD (opcional)<input name="telefone" inputmode="tel" autocomplete="off" value="${esc(c.telefone || '')}" placeholder="Vazio: você escolhe a conversa na hora"></label></section>
    <details class="bloco" ${c.planilhaUrl ? 'open' : ''}><summary>Planilhas do Google</summary><p>${estadoPlanilha()}</p>
    <label>Endereço do script<input name="planilhaUrl" inputmode="url" autocomplete="off" autocapitalize="off" value="${esc(c.planilhaUrl || '')}" placeholder="https://script.google.com/…/exec"></label>
    <label>Senha do script<input name="planilhaSenha" autocomplete="off" autocapitalize="off" value="${esc(c.planilhaSenha || '')}"></label>
    ${Planilha.ligada() ? '<div class="acoes"><button type="button" class="secundario" data-a="testarPlanilha">Testar ligação</button><button type="button" class="secundario" data-a="atualizarPlanilha">Atualizar agora</button></div>' : ''}</details>
    <div class="acoes"><button class="principal">Salvar ajustes</button></div></form>
    <section class="bloco"><h2>Cópia de segurança</h2><p>Um arquivo com tudo que está no aplicativo. Guarde um de vez em quando no Google Drive ou no computador.</p>
    <div class="acoes"><button class="secundario" data-a="baixarCopia">Baixar cópia</button><button class="secundario" data-a="escolherArquivo">Importar arquivo</button></div><input type="file" id="arquivo" accept=".json,application/json" data-m="importar" hidden></section></main>${barra()}`;
}
async function salvarAjustes(f) {
  const url = f.planilhaUrl.value.trim();
  if (url && !/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) return aviso('O endereço do script precisa começar com https://script.google.com e terminar com /exec.', { erro: true });
  const id = aplicar('Mudou os ajustes', [mudar('config', 'geral', { nome: f.nome.value.trim(), telefone: f.telefone.value.trim(), planilhaUrl: url, planilhaSenha: f.planilhaSenha.value.trim() })]);
  aviso(id ? 'Ajustes salvos' : 'Nada mudou');
}
async function importarArquivo(entrada) {
  const arq = entrada.files[0];
  entrada.value = '';
  if (!arq) return;
  try {
    const { novos, diferentes, historico } = D.analisarCopia(JSON.parse(await arq.text()));
    if (!novos.length && !diferentes.length) return aviso('Tudo desse arquivo já está no aplicativo.');
    const r = await perguntar({
      titulo: 'Importar este arquivo?',
      texto: `${plural(novos.length, 'registro novo', 'registros novos')}.${diferentes.length ? ` Outros ${diferentes.length} já existem aqui com conteúdo diferente.` : ''} Nada será apagado.`,
      sim: diferentes.length ? 'Só trazer os novos' : 'Importar', outro: diferentes.length ? 'Trazer novos e substituir os diferentes' : '',
    });
    if (!r) return;
    D.importar(r === 'outro' ? [...novos, ...diferentes] : novos, historico);
    aviso('Importação feita');
  } catch (e) { aviso(e instanceof SyntaxError ? 'Não consegui ler esse arquivo. Escolha o arquivo .json.' : e.message, { erro: true }); }
}

// ---------- ações dos botões ----------
function mostrarAlvo(id) {
  // Depois de desfazer uma leitura, volta para o apartamento dela
  const m = JSON.parse(estado.historico[id].mudancas).find(x => x.col === 'gas' && !x.inteiro);
  const u = m && Object.keys(m.depois).find(c => c.startsWith('leituras.'))?.slice(9);
  if (medidor) medidor.tocado = false;
  if (u && rota.tela === 'ler') trocar(`gas/${m.id}/${u}`);
}
const acoes = {
  fecharFolha: el => el.closest('dialog').close(),
  mes: el => trocar(`${rota.tela}/${R.somarMes(mes, +el.dataset.n)}`),
  hoje: () => trocar(`saloes/${HOJE_MES()}`),
  escolherMes() {
    const col = { gas: 'gas', saloes: 'reservas', mudancas: 'mudancas' }[rota.tela];
    const tem = new Set(col === 'gas' ? Object.keys(estado.gas) : Object.values(estado[col]).filter(x => !x.cancelada).map(x => R.mesDe(x.data)));
    let ano = +mes.slice(0, 4);
    const d = folha('');
    const pintar = () => {
      $('.miolo', d).innerHTML = `<div class="ano"><button class="icone" data-n="-1" aria-label="Ano anterior">${I.esq}</button><h2>${ano}</h2><button class="icone" data-n="1" aria-label="Próximo ano">${I.dir}</button></div>
        <div class="meses">${R.MESES.map((n, i) => { const m = `${ano}-${String(i + 1).padStart(2, '0')}`; return `<button data-mes="${m}" class="${m === mes ? 'atual' : ''} ${tem.has(m) ? 'tem' : ''}">${maiuscula(n.slice(0, 3))}</button>`; }).join('')}</div><p class="legenda"><span><i class="ponto"></i>Tem registro</span></p>`;
    };
    pintar();
    d.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b?.dataset.n) { ano += +b.dataset.n; pintar(); }
      if (b?.dataset.mes) { d.close(); trocar(`${rota.tela}/${b.dataset.mes}`); }
    });
  },
  desfazer() {
    const id = D.podeDesfazer();
    if (!id) return;
    const t = D.desfazer(id);
    mostrarAlvo(id);
    aviso(`Desfeito: ${t}`, { botao: 'Refazer', acao: () => acoes.refazer() });
  },
  refazer() {
    const id = D.podeRefazer();
    if (!id) return;
    const t = D.refazer(id);
    mostrarAlvo(id);
    aviso(`Refeito: ${t}`, { botao: 'Desfazer', acao: () => acoes.desfazer() });
  },
  async desfazerItem(el) {
    const { id } = el.dataset, h = estado.historico[id];
    const mudou = D.mudouDepois(id);
    if (!await perguntar({ titulo: 'Desfazer isto?', texto: h.descricao + (mudou ? '. Atenção: este dado foi mudado de novo depois. Desfazer volta para como estava antes desta alteração.' : ''), sim: 'Desfazer', perigo: mudou })) return;
    D.desfazer(id);
    aviso('Desfeito', { botao: 'Refazer', acao: () => acoes.refazer() });
  },
  abrirGrupo(el) { const { k } = el.dataset; abertos.has(k) ? abertos.delete(k) : abertos.add(k); mostrar(); },
  maisHistorico: () => D.maisHistorico(),

  girar(el) {
    const n = +el.dataset.n, novo = medidor.valor + n;
    if (novo < 0 || novo > 99999) return;
    medidor.valor = novo; medidor.tocado = true;
    pintarMedidor(n);
  },
  digitar(_, inicio = '') {
    const d = folha(`<form novalidate><h2>Apto ${medidor.u}</h2><label>Número do relógio<input name="n" class="grande" inputmode="numeric" autocomplete="off" maxlength="5" value="${esc(inicio)}" placeholder="${medidor.valor}"></label>
      <p class="erro-form" role="alert"></p><div class="botoes"><button class="principal">Usar este número</button><button type="button" class="simples" data-a="fecharFolha">Voltar</button></div></form>`, { formulario: true });
    const f = $('form', d);
    f.n.focus();
    f.addEventListener('submit', e => {
      e.preventDefault();
      if (!/^\d{1,5}$/.test(f.n.value.trim())) { $('.erro-form', f).textContent = 'Digite só os números, sem vírgula.'; return; }
      medidor.valor = +f.n.value; medidor.tocado = true;
      d.close(); mostrar();
    });
  },
  salvarLeitura: () => salvarLeitura(),
  async irApto(el) { const { u } = el.dataset; if (u && await podeSair()) trocar(`gas/${mes}/${u}`); },
  async pular() {
    const u = medidor.u;
    if (!await podeSair()) return;
    const f = R.faltando(estado.gas, mes).filter(x => +x > +u);
    const prox = f[0] || vizinho(u, 1);
    trocar(prox ? `gas/${mes}/${prox}` : `gas/${mes}`);
  },
  async sairLeitura() { if (await podeSair()) trocar(`gas/${mes}`); },
  escolherApto() {
    const d = folha(`<h2>Escolha o apartamento</h2><div class="predio">${[...Array(R.ANDARES).keys()].map(a => `<div class="andar">${UNIDADES.filter(u => Math.floor(u / 100) === a + 1).map(u => `<button class="cel ${R.leitura(estado.gas, mes, u) === null ? 'falta' : 'lido'} ${u === medidor.u ? 'aqui' : ''}" data-ap="${u}"><b>${u}</b></button>`).join('')}</div>`).join('')}</div>`);
    d.addEventListener('click', async e => {
      const u = e.target.closest('[data-ap]')?.dataset.ap;
      if (u) { d.close(); if (await podeSair()) trocar(`gas/${mes}/${u}`); }
    });
  },
  anotar() {
    const { u } = medidor, atual = estado.gas[mes]?.obs?.[u] || '';
    const d = folha(`<form novalidate><h2>Observação do apto ${u}</h2><label>Sai no PDF deste mês<input name="t" autocomplete="off" maxlength="120" value="${esc(atual)}" placeholder="Ex.: relógio trocado"></label><div class="botoes"><button class="principal">Salvar</button><button type="button" class="simples" data-a="fecharFolha">Voltar</button></div></form>`, { formulario: true });
    const f = $('form', d);
    f.t.focus();
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (f.t.value.trim() !== atual) {
        if (!await confirmarMesFechado()) return;
        aplicar(`Gás ${R.mesBarra(mes)}: observação do ${u}`, [mudar('gas', mes, { [`obs.${u}`]: f.t.value.trim() })]);
      }
      d.close(); mostrar();
    });
  },
  verApto() {
    const l = R.ultimasLeituras(estado.gas, mes, medidor.u);
    folha(`<h2>Apto ${medidor.u}</h2>${l.length ? `<div class="rolar"><table class="numeros"><thead><tr><th>Mês</th><th>Leitura</th><th>Subiu</th></tr></thead><tbody>${l.slice(0, 12).map((x, i) => `<tr><td>${maiuscula(R.mesBarra(x.mes))}</td><td>${x.valor}</td><td>${l[i + 1] ? x.valor - l[i + 1].valor : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p>Sem leituras guardadas.</p>'}<div class="botoes"><button class="simples" data-a="fecharFolha">Fechar</button></div>`);
  },

  abrirDia: el => abrirDia(el.dataset.d),
  novaReserva(el) { fecharFolhas(); formularioReserva({ data: el.dataset.d || (mes === HOJE_MES() ? R.hoje() : `${mes}-01`), espaco: el.dataset.e }); },
  editarReserva(el) { fecharFolhas(); formularioReserva({ id: el.dataset.id }); },
  async cancelarReserva(el) {
    const { id } = el.dataset, r = estado.reservas[id];
    if (!await perguntar({ titulo: 'Cancelar esta reserva?', texto: `${ESPACOS[r.espaco]}, apto ${r.unidade}, ${R.dataBR(r.data)}.${r.enviado ? ' Ela já foi enviada, então vai aparecer para avisar a Euro do cancelamento.' : ''}`, sim: 'Cancelar reserva', nao: 'Manter', perigo: true })) return;
    fecharFolhas();
    aplicar(`Cancelou reserva: ${ESPACOS[r.espaco]}, apto ${r.unidade}, ${R.dataBR(r.data)}`, [mudar('reservas', id, { cancelada: Date.now() })]);
    aviso('Reserva cancelada', { botao: 'Desfazer', acao: () => acoes.desfazer() });
  },
  recolocarReserva(el) {
    const { id } = el.dataset, r = estado.reservas[id], o = R.ocupante(estado.reservas, r.data, r.espaco, id);
    if (o) return aviso(`Não dá: agora ${ESPACOS[r.espaco].toLowerCase()} está com o apto ${o.unidade}.`, { erro: true });
    fecharFolhas();
    aplicar(`Recolocou reserva: ${ESPACOS[r.espaco]}, apto ${r.unidade}, ${R.dataBR(r.data)}`, [mudar('reservas', id, { cancelada: null })]);
    aviso('Reserva recolocada', { botao: 'Desfazer', acao: () => acoes.desfazer() });
  },
  novaMudanca: () => formularioMudanca(),
  editarMudanca: el => formularioMudanca(el.dataset.id),
  async cancelarMudanca(el) {
    const { id } = el.dataset, m = estado.mudancas[id];
    if (!await perguntar({ titulo: 'Cancelar esta mudança?', texto: `${TIPOS_MUDANCA[m.tipo]} do apto ${m.unidade} em ${R.dataBR(m.data)}. Dá para recolocar depois.`, sim: 'Cancelar mudança', nao: 'Manter', perigo: true })) return;
    fecharFolhas();
    aplicar(`Cancelou mudança: ${TIPOS_MUDANCA[m.tipo].toLowerCase()} do apto ${m.unidade}, ${R.dataBR(m.data)}`, [mudar('mudancas', id, { cancelada: Date.now() })]);
    aviso('Mudança cancelada', { botao: 'Desfazer', acao: () => acoes.desfazer() });
  },
  recolocarMudanca(el) {
    const { id } = el.dataset, m = estado.mudancas[id];
    fecharFolhas();
    aplicar(`Recolocou mudança: ${TIPOS_MUDANCA[m.tipo].toLowerCase()} do apto ${m.unidade}, ${R.dataBR(m.data)}`, [mudar('mudancas', id, { cancelada: null })]);
    aviso('Mudança recolocada', { botao: 'Desfazer', acao: () => acoes.desfazer() });
  },

  async enviarPDF() { if (await compartilhar(envio.arquivo)) confirmarEnvio('PDF'); },
  enviarMensagem() { open(R.linkWhatsApp(config().telefone, documentoAtual(rota.tipo).doc.texto), '_blank'); confirmarEnvio('mensagem'); },
  copiarTexto: () => copiar(documentoAtual(rota.tipo).doc.texto),
  baixarPDF: () => envio.arquivo ? baixar(envio.arquivo) : aviso('O PDF ainda está sendo montado. Toque de novo.'),
  marcarEnviado: () => confirmarEnvio('outro meio'),
  async verEnvio(el) {
    const e = estado.envios[el.dataset.id], doc = JSON.parse(e.documento);
    let arquivo = null;
    carregarPDF().then(() => { arquivo = gerarPDF(doc); }).catch(() => {});
    const d = folha(`<p class="obs">Enviado em ${R.quando(e.em)}, por ${esc(e.via)}</p>${previa(doc)}<div class="botoes"><button class="principal" data-f="pdf">${toque() ? 'Enviar PDF de novo' : 'Baixar PDF'}</button><button class="secundario" data-f="zap">Mensagem no WhatsApp</button><button class="simples" data-a="fecharFolha">Fechar</button></div>`);
    d.addEventListener('click', ev => {
      const f = ev.target.closest('[data-f]')?.dataset.f;
      if (f === 'pdf') compartilhar(arquivo);
      if (f === 'zap') open(R.linkWhatsApp(config().telefone, doc.texto), '_blank');
    });
  },

  async baixarCopia() {
    try {
      const c = await D.copiaDeSeguranca();
      baixar(new File([JSON.stringify(c)], `condominio-copia-${R.hoje()}.json`, { type: 'application/json' }));
      aviso('Cópia baixada');
    } catch (e) { aviso(`Não consegui fazer a cópia: ${e.message}`, { erro: true }); }
  },
  escolherArquivo: () => $('#arquivo').click(),
  async testarPlanilha() {
    try { const j = await Planilha.testar(); aviso(`Ligação certa com: ${j.planilhas.join(' e ')}`); }
    catch (e) { aviso(`A planilha não respondeu: ${e.message}`, { erro: true }); }
  },
  async atualizarPlanilha() {
    try { aviso('Atualizando as planilhas…'); const n = await Planilha.sincronizar(); aviso(n ? 'Planilhas atualizadas' : 'As planilhas já estavam em dia'); }
    catch (e) { aviso(`A planilha não atualizou: ${e.message}`, { erro: true }); }
    mostrar();
  },
  recarregar: () => location.reload(),
};
// Campos que agem ao mudar
const mudou = {
  async dataGas(el) {
    const v = el.value;
    if (!R.dataValida(v) || !await confirmarMesFechado()) return mostrar();
    aplicar(`Gás ${R.mesBarra(mes)}: data da leitura ${R.dataBR(v)}`, [mudar('gas', mes, { data: v })]);
  },
  escopo(el) { envio.tudo = !!el.value; mostrar(); },
  abaHistorico(el) { abaHistorico = el.value; mostrar(); },
  importar: importarArquivo,
};
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el && !el.disabled) acoes[el.dataset.a]?.(el); });
document.addEventListener('change', e => mudou[e.target.dataset?.m]?.(e.target));
document.addEventListener('submit', e => {
  if (e.target.id === 'ajustes') { e.preventDefault(); salvarAjustes(e.target); }
});
// Teclado do computador na tela de leitura
document.addEventListener('keydown', e => {
  if (rota.tela !== 'ler' || $('dialog') || e.ctrlKey || e.metaKey) return;
  if (/^\d$/.test(e.key)) { e.preventDefault(); acoes.digitar(null, e.key); }
  else if (e.key === 'Enter' && e.target === document.body) salvarLeitura();
});

// ---------- arrastar o calendário ----------
let arraste = null;
document.addEventListener('touchstart', e => {
  const t = e.target.closest?.('.janela') && $('.trilho');
  arraste = t && e.touches.length === 1 ? { t, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, lado: null, w: t.parentElement.clientWidth } : null;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!arraste) return;
  const dx = e.touches[0].clientX - arraste.x, dy = e.touches[0].clientY - arraste.y;
  if (arraste.lado === null && Math.hypot(dx, dy) > 8) arraste.lado = Math.abs(dx) > Math.abs(dy);
  if (!arraste.lado) return;
  arraste.dx = dx;
  arraste.t.style.transition = 'none';
  arraste.t.style.transform = `translateX(calc(-100% / 3 + ${dx}px))`;
}, { passive: true });
function soltar() {
  const a = arraste;
  arraste = null;
  if (!a?.lado) return;
  const n = Math.abs(a.dx) > a.w * 0.18 ? -Math.sign(a.dx) : 0;
  a.t.style.transition = 'transform .2s ease-out';
  a.t.style.transform = `translateX(calc(-100% / 3 * ${1 + n}))`;
  setTimeout(() => { if (n) trocar(`saloes/${R.somarMes(mes, n)}`); else mostrar(); }, 200);
}
document.addEventListener('touchend', soltar);
document.addEventListener('touchcancel', soltar);

// ---------- desenhar ----------
const telas = { gas: telaGas, ler: telaLer, saloes: telaSaloes, mudancas: telaMudancas, enviar: telaEnviar, historico: telaHistorico, ajustes: telaAjustes };
function mostrar() {
  if (arraste?.lado) return;
  if (estado.erro === 'sem-permissao') { app.innerHTML = `<main class="entrar"><h1>Sem permissão</h1><p>A nuvem recusou o acesso. Confira se as regras do Firestore foram coladas e publicadas, na etapa 1 do passo a passo.</p><button class="principal" data-a="recarregar">Tentar de novo</button></main>`; return; }
  if (!estado.pronto) { app.innerHTML = '<p class="carregando">Buscando os dados… Na primeira vez precisa de internet.</p>'; return; }
  // Não apaga o que está sendo escrito nos ajustes quando chega dado novo
  if (rota.tela === 'ajustes' && $('#ajustes') && document.activeElement?.closest?.('#ajustes') && document.activeElement.matches('input')) return;
  if (rota.tela !== 'ler') medidor = null;
  document.body.dataset.tela = rota.tela;
  app.innerHTML = telas[rota.tela]();
  if (rota.tela === 'ler') pintarMedidor();
}
let marcado = false;
const agendarPlanilha = () => Planilha.agendar(D.mexeuAqui() ? 5000 : 25000, mostrar);
const depois = () => { if (!marcado) { marcado = true; queueMicrotask(() => { marcado = false; mostrar(); if (estado.pronto) agendarPlanilha(); }); } };

lerRota();
D.iniciar(depois, t => aviso(t, { erro: true })).catch(e => {
  console.error(e);
  app.innerHTML = '<main class="entrar"><h1>Não abriu</h1><p>Confira os dados colados em firebase-config.js e a conexão com a internet.</p><button class="principal" data-a="recarregar">Tentar de novo</button></main>';
});
addEventListener('online', agendarPlanilha);
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
