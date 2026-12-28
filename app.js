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
  inicio: '<path d="m4 11 8-7 8 7M6 9.500V19.500h12V9.500M10 19.500v-5h4v5"/>',
  compartilhar: '<path d="M12 15V3.500M7.500 8 12 3.500 16.500 8M6 12H5v8.500h14V12h-1"/>',
  copiar: '<rect x="8.500" y="8.500" width="11.500" height="11.500" rx="2.500"/><path d="M15.500 8.500V6A2 2 0 0 0 13.500 4H6a2 2 0 0 0-2 2v7.500a2 2 0 0 0 2 2h2.500"/>',
  certo: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  fechar: '<path d="m6 6 12 12M18 6 6 18"/>', mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
  grade: '<path d="m7 10 5 5 5-5"/>',
}).map(([k, v]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true">${v}</svg>`]));

// Desenhos coloridos da tela inicial e das escolhas
const FIG = Object.fromEntries(Object.entries({
  churrasqueira: '<path d="M22 9c-3 3 3 5 0 9M32 6c-3 3 3 6 0 11M42 9c-3 3 3 5 0 9" fill="none" stroke="#FFB48A" stroke-width="3" stroke-linecap="round"/><path d="m24 44-7 15M40 44l7 15" stroke="#2A2E57" stroke-width="4" stroke-linecap="round"/><path d="M9 27h46a23 21 0 0 1-46 0Z" fill="#D9480F"/><path d="M13 36h38" stroke="#F98B58" stroke-width="3" stroke-linecap="round"/><rect x="6" y="22" width="52" height="6" rx="3" fill="#2A2E57"/>',
  gourmet: '<path d="M8 10h20l-2 16a8 8 0 0 1-16 0Z" fill="#CDBBFF"/><path d="M9.300 20h17.400L26 26a8 8 0 0 1-16 0Z" fill="#6741D9"/><path d="M18 34v18M11 54h14" stroke="#2A2E57" stroke-width="4" stroke-linecap="round"/><path d="M39 10v12a5 5 0 0 0 10 0V10M44 10v44" fill="none" stroke="#2A2E57" stroke-width="4" stroke-linecap="round"/><path d="M57 34V10c-3 4-4 12-3 20" fill="none" stroke="#6741D9" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
  saloes: '<rect x="7" y="12" width="50" height="45" rx="9" fill="#FFF"/><path d="M7 25v-4a9 9 0 0 1 9-9h32a9 9 0 0 1 9 9v4Z" fill="#2A2E57"/><path d="M20 7v9M44 7v9" stroke="#FFC533" stroke-width="5" stroke-linecap="round"/><rect x="14" y="31" width="10" height="9" rx="3" fill="#E3E5F3"/><rect x="27" y="31" width="10" height="9" rx="3" fill="#D9480F"/><rect x="40" y="31" width="10" height="9" rx="3" fill="#E3E5F3"/><rect x="14" y="43" width="10" height="9" rx="3" fill="#6741D9"/><rect x="27" y="43" width="10" height="9" rx="3" fill="#E3E5F3"/><rect x="40" y="43" width="10" height="9" rx="3" fill="#FFC533"/>',
  gas: '<path d="M34 4c3 11 17 18 17 35a19 19 0 0 1-38 0c0-8 4-13 8-17 1 5 3 7 6 8-1-11 1-19 7-26Z" fill="#2F7DE1"/><path d="M33 28c1 6 9 9 9 18a10 10 0 0 1-20 0c0-4 2-7 4-9 1 2 2 3 4 4-1-5 0-9 3-13Z" fill="#A9D3FF"/>',
  mudancas: '<rect x="3" y="14" width="36" height="32" rx="5" fill="#0E8F9E"/><path d="M39 23h9.500a4 4 0 0 1 3.300 1.700L60 36v10H39Z" fill="#2A2E57"/><path d="M44 28h4l4.500 7H44Z" fill="#BDEBF0"/><rect x="13" y="22" width="16" height="15" rx="2" fill="#FFC533"/><path d="M21 22v6" stroke="#C98F00" stroke-width="3"/><circle cx="16" cy="48" r="7" fill="#14162B"/><circle cx="16" cy="48" r="2.800" fill="#FFF"/><circle cx="48" cy="48" r="7" fill="#14162B"/><circle cx="48" cy="48" r="2.800" fill="#FFF"/>',
  saida: '<path d="M10 8h24v48H10Z" fill="#CFEFF2"/><path d="M34 8H12a4 4 0 0 0-4 4v40a4 4 0 0 0 4 4h22" fill="none" stroke="#2A2E57" stroke-width="4" stroke-linecap="round"/><path d="M26 32h30M46 21l11 11-11 11" fill="none" stroke="#D9480F" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
  entrada: '<path d="M30 8h24v48H30Z" fill="#CFEFF2"/><path d="M30 8h22a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H30" fill="none" stroke="#2A2E57" stroke-width="4" stroke-linecap="round"/><path d="M8 32h30M28 21l11 11-11 11" fill="none" stroke="#0E8F9E" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
}).map(([k, v]) => [k, `<svg class="fig" viewBox="0 0 64 64" aria-hidden="true">${v}</svg>`]));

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
let rota = { tela: 'inicio' };
function lerRota() {
  const [tela, a, b] = location.hash.slice(1).split('/');
  const mesOk = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');
  if (['gas', 'saloes', 'mudancas'].includes(tela)) {
    mes = mesOk(a) ? a : HOJE_MES(); // sem mês no endereço, abre no de hoje
    rota = { tela: tela === 'gas' && UNIDADES.includes(b) ? 'ler' : tela, u: b };
  } else if (tela === 'enviar' && R.NOME_TIPO[a] && mesOk(b)) { mes = b; rota = { tela, tipo: a }; }
  else if (['historico', 'ajustes'].includes(tela)) rota = { tela };
  else { mes = HOJE_MES(); rota = { tela: 'inicio' }; }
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
// [classe, texto curto, texto completo]
function situacaoNuvem() {
  if (!D.nuvem) return ['teste', 'Modo teste', 'Modo teste: os dados ficam só neste aparelho'];
  if (!estado.online) return ['fora', 'Sem internet', estado.pendente ? 'Sem internet. Está salvo no aparelho e sobe quando a conexão voltar' : 'Sem internet. Pode usar normalmente'];
  if (estado.pendente) return ['subindo', 'Salvando…', 'Salvando na nuvem…'];
  return ['ok', 'Tudo salvo', 'Tudo salvo na nuvem'];
}
const linhaNuvem = completa => { const [c, curto, longo] = situacaoNuvem(); return `<p class="nuvem ${c}">${completa ? longo : curto}</p>`; };
const faixaPlanilha = () => Planilha.ligada() && Planilha.erro ? '<a class="faixa" href="#ajustes">A planilha do Google não atualizou. <b>Ver ajustes</b></a>' : '';
// Igual em Salões, Gás e Mudanças: enviar no canto esquerdo, mês embaixo
const topoMes = tipo => `<header class="topo"><a class="euro" href="#enviar/${tipo}/${mes}">${I.compartilhar}Enviar para a Euro</a>${linhaNuvem()}</header>
  <div class="mes"><button class="icone" data-a="mes" data-n="-1" aria-label="Mês anterior">${I.esq}</button>
  <h1><button data-a="escolherMes">${maiuscula(R.nomeDoMes(mes))} <span>${mes.slice(0, 4)}</span></button></h1>
  <button class="icone" data-a="mes" data-n="1" aria-label="Próximo mês">${I.dir}</button></div>${faixaPlanilha()}`;
const topoTitulo = t => `<header class="topo"><a class="icone" href="#inicio" aria-label="Voltar para o início">${I.esq}</a><h1>${t}</h1>${linhaNuvem()}</header>`;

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
  const itens = [['inicio', 'Início'], ['saloes', 'Salões', 'reservas'], ['gas', 'Gás', 'gas'], ['mudancas', 'Mudanças', 'mudancas'], ['historico', 'Histórico']];
  return `<nav class="barra">${itens.map(([t, n, tipo]) => `<a href="#${t}" ${rota.tela === t ? 'aria-current="page"' : ''}>${I[t]}<span>${n}</span>${tipo && mesesPendentes(tipo).length ? '<i aria-label="há pendências"></i>' : ''}</a>`).join('')}</nav>`;
};
function etiqueta(tipo, x) {
  const s = R.situacao(tipo, x);
  return { novo: '<span class="et aberto">Não enviado</span>', enviado: '<span class="et ok">Enviado</span>', corrigido: '<span class="et alerta">Mudou, reenviar</span>', cancelado: '<span class="et alerta">Avisar cancelamento</span>', nada: '<span class="et">Cancelada</span>' }[s];
}

// ---------- INÍCIO ----------
function telaInicio() {
  const hoje = R.hoje(), fer = R.feriado(hoje), nomeMes = R.nomeDoMes(mes);
  const prox = Object.values(estado.reservas).filter(r => !r.cancelada && r.data >= hoje).sort((a, b) => a.data.localeCompare(b.data))[0];
  const lidas = UNIDADES.length - R.faltando(estado.gas, mes).length;
  const mud = R.doMes(estado.mudancas, mes).filter(m => !m.cancelada).length;
  const cartoes = [
    ['saloes', 'Reservas de salão', prox ? `Próxima: ${R.dataCurta(prox.data)}, apto ${prox.unidade}` : 'Nenhuma reserva marcada', 'reservas'],
    ['gas', 'Medição de gás', !lidas ? `Falta medir ${nomeMes}` : lidas < UNIDADES.length ? `${maiuscula(nomeMes)}: ${lidas} de ${UNIDADES.length} lidos` : `${maiuscula(nomeMes)} está completo`, 'gas'],
    ['mudancas', 'Mudanças', mud ? `${plural(mud, 'mudança', 'mudanças')} em ${nomeMes}` : `Nenhuma em ${nomeMes}`, 'mudancas'],
  ];
  return `<main class="inicio"><header><h1>${R.saudacao()}, ${R.NOME}!</h1><p>${R.dataLonga(hoje)}${fer ? `. Feriado: ${fer}` : ''}</p></header>${faixaPlanilha()}
    <div class="cartoes">${cartoes.map(([t, n, sub, tipo]) => {
      const p = mesesPendentes(tipo);
      return `<a class="cartao ${t}" href="#${t}">${FIG[t]}<span><b>${n}</b><small>${sub}</small>${p.length ? `<small class="falta-enviar">Falta enviar ${p.map(R.nomeDoMes).join(', ')}</small>` : ''}</span>${I.dir}</a>`;
    }).join('')}</div>
    <div class="menores"><a href="#historico">${I.historico}Histórico</a><a href="#ajustes">${I.ajustes}Ajustes</a></div>${linhaNuvem(true)}</main>`;
}

// ---------- GÁS: lista ----------
function telaGas() {
  const g = estado.gas[mes], falta = R.faltando(estado.gas, mes), lidas = UNIDADES.length - falta.length;
  const vazio = !Object.keys(estado.gas).length;
  const avisos = `${vazio ? '<a class="faixa" href="#ajustes">Para ter a leitura do mês passado, importe o histórico das planilhas. <b>Abrir ajustes</b></a>' : ''}${faixaPendentes('gas', 'gas')}`;
  // Mês ainda não começado: só a pergunta, sem a lista de apartamentos
  if (!lidas) {
    const cedo = mes > R.somarMes(HOJE_MES(), 1);
    return `${topoMes('gas')}<main>${avisos}<div class="comecar">${cedo
      ? `<div class="circulo cedo">${FIG.gas}<b>${maiuscula(R.nomeDoMes(mes))} ainda não chegou</b></div>`
      : `<a class="circulo" href="#gas/${mes}/101">${FIG.gas}<b>Iniciar medição de ${R.nomeDoMes(mes)}?</b></a>`}</div></main>${barra()}`;
  }
  const s = R.situacao('gas', g);
  const linha = falta.length ? `${lidas} de ${UNIDADES.length} apartamentos. ${falta.length === 1 ? 'Falta' : 'Faltam'} ${falta.length}.`
    : s === 'enviado' ? (g.enviado.em ? `Enviado para a Euro em ${R.quando(g.enviado.em)}.` : 'Completo. Veio da planilha antiga.')
    : s === 'corrigido' ? 'Uma leitura mudou depois do envio. Envie de novo para a Euro.' : 'Medição completa, pronta para enviar.';
  const linhas = [];
  for (let a = 1; a <= R.ANDARES; a++) {
    linhas.push(`<div class="andar">${UNIDADES.filter(u => Math.floor(u / 100) === a).map(u => {
      const v = R.leitura(estado.gas, mes, u), ant = R.leituraAnterior(estado.gas, mes, u);
      const olho = v !== null && R.avaliarLeitura(estado.gas, mes, u, v);
      return `<a class="cel ${v === null ? 'falta' : olho ? 'olhar' : 'lido'}" href="#gas/${mes}/${u}" aria-label="Apartamento ${u}, ${v === null ? 'falta ler' : 'leitura ' + v}"><small>${u}</small><b>${v ?? ant?.valor ?? '–'}</b></a>`;
    }).join('')}</div>`);
  }
  return `${topoMes('gas')}<main class="duas"><section>${avisos}
    ${falta.length ? `<a class="principal novo" href="#gas/${mes}/${falta[0]}">Continuar no ${falta[0]}</a>
    <div class="progresso" role="img" aria-label="${lidas} de ${UNIDADES.length} lidos"><i style="width:${lidas / UNIDADES.length * 100}%"></i></div>` : ''}
    <p class="estado">${linha}</p>
    ${g.importado ? '' : `<label class="linha-campo">Data da leitura <input type="date" data-m="dataGas" value="${g.data || ''}"></label>`}
    </section><section class="predio">${linhas.join('')}
    <p class="legenda">${falta.length ? '<span><i class="falta"></i>Falta ler (mostra a última leitura)</span>' : ''}<span><i class="lido"></i>Lido</span><span><i class="olhar"></i>Conferir</span></p></section></main>${barra()}`;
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
  return `<div class="ler"><header class="topo"><button class="icone" data-a="sairLeitura" aria-label="Fechar">${I.fechar}</button>
    <p class="titulo-ler">${maiuscula(R.mesBarra(mes))}<small role="status">${esc(recado) || (falta ? `${UNIDADES.length - falta} de ${UNIDADES.length} lidos` : 'todos lidos')}</small></p>
    </header>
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
    <div class="rodape-ler"><div class="extras"><button class="simples" data-a="digitar">Digitar o número</button><button class="simples" data-a="verApto">Meses anteriores</button></div>
      <button class="principal" data-a="salvarLeitura"><span id="rotulo-salvar"></span><small id="destino"></small></button>
      <button class="simples" data-a="pular">Pular sem registrar</button></div></div>`;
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
      [mudar('gas', mes, { [`leituras.${u}`]: valor, ...(estado.gas[mes]?.data || R.distanciaMeses(mes, HOJE_MES()) > 1 ? {} : { data: R.hoje() }) })]);
  }
  const recadoSalvo = () => { if (feito !== valor) aviso(`Apto ${u}: ${valor} salvo`); };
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
const primeiroNome = n => (n || '').trim().split(/\s+/)[0];
const reservasDoDia = d => Object.entries(estado.reservas).map(([id, r]) => ({ id, ...r })).filter(r => r.data === d);
function painelMes(m) {
  const porDia = {};
  for (const [id, r] of Object.entries(estado.reservas)) if (!r.cancelada && R.mesDe(r.data) === m) (porDia[r.data] ??= []).push({ id, ...r });
  return `<div class="painel">${R.diasDoCalendario(m).map(d => {
    if (!d) return '<span class="dia fora"></span>';
    const rs = (porDia[d] || []).sort((a, b) => a.espaco.localeCompare(b.espaco)), fer = R.feriado(d);
    // Dia com reserva fica todo pintado; com as duas, metade de cada cor
    return `<button class="dia ${d === R.hoje() ? 'hoje' : d < R.hoje() ? 'passou' : ''} ${rs.length ? 'tem' : ''} ${fer ? 'feriado' : ''}" data-a="abrirDia" data-d="${d}" aria-label="${R.dataLonga(d)}${fer ? `, feriado, ${fer}` : ''}${rs.length ? ': ' + rs.map(r => `${ESPACOS[r.espaco]}, apto ${r.unidade} ${esc(r.nome || '')}`).join('; ') : ', livre'}"><span class="num">${+d.slice(8)}</span>${rs.map(r => `<span class="marca ${r.espaco}"><b>${r.unidade}</b>${r.nome ? `<small>${esc(primeiroNome(r.nome))}</small>` : ''}</span>`).join('')}</button>`;
  }).join('')}</div>`;
}
const SEMANA = `<div class="semana">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(d => `<span>${d}</span>`).join('')}</div>`;
function telaSaloes() {
  const lista = R.doMes(estado.reservas, mes), pend = lista.filter(r => R.precisaEnviar('reservas', r)).length;
  const ativas = lista.filter(r => !r.cancelada), feriados = R.diasDoCalendario(mes).filter(d => d && R.feriado(d));
  return `${topoMes('reservas')}<main class="duas"><section>${faixaPendentes('reservas', 'saloes')}
    <button class="principal novo" data-a="novaReserva"><span class="com">${I.mais}Nova reserva</span></button>
    <div class="calendario">${SEMANA}
    <div class="janela"><div class="trilho">${[-1, 0, 1].map(n => painelMes(R.somarMes(mes, n))).join('')}</div></div></div>
    <p class="legenda"><span><i class="churrasqueira"></i>Churrasqueira</span><span><i class="gourmet"></i>Salão gourmet</span>${feriados.map(d => `<span class="fer">Feriado dia ${+d.slice(8)}: ${R.feriado(d)}</span>`).join('')}</p></section>
    <section><p class="estado">${ativas.length ? `${plural(ativas.length, 'reserva', 'reservas')} em ${R.nomeDoMes(mes)}${pend ? `, ${pend} para enviar` : ', tudo enviado'}.` : 'Nenhuma reserva neste mês. Toque em um dia para reservar.'}</p>
    <ul class="lista">${lista.map(r => itemReserva(r)).join('')}</ul></section></main>${barra()}`;
}
const itemReserva = r => `<li><button ${r.cancelada ? `data-a="abrirDia" data-d="${r.data}"` : `data-a="editarReserva" data-id="${r.id}"`} class="${r.cancelada ? 'cancelada' : ''}"><span class="data"><b>${r.data.slice(8)}</b>${R.diaSemana(r.data).slice(0, 3)}</span>
  <span class="corpo"><b>${r.unidade}</b> ${esc(r.nome || '')}<small class="${r.espaco}">${ESPACOS[r.espaco]}</small></span>${etiqueta('reservas', r)}</button></li>`;

// Dia vazio já começa a reserva. Com reserva, mostra o que tem.
function abrirDia(d) {
  const todas = reservasDoDia(d), fer = R.feriado(d);
  if (!todas.length) return assistente('reservas', { data: d, locais: [] });
  const linhas = Object.keys(ESPACOS).map(e => {
    const r = todas.find(x => x.espaco === e && !x.cancelada);
    return `<div class="espaco ${e}"><h3>${ESPACOS[e]}</h3>${r ? `<p><b>${r.unidade}</b> ${esc(r.nome || '')} ${etiqueta('reservas', r)}</p>
      <div class="lado"><button class="secundario" data-a="editarReserva" data-id="${r.id}">Editar</button><button class="secundario tinta-perigo" data-a="cancelarReserva" data-id="${r.id}">Cancelar reserva</button></div>`
      : `<p class="livre">Livre</p><button class="principal" data-a="novaReserva" data-d="${d}" data-e="${e}">Reservar</button>`}</div>`;
  }).join('');
  const canc = todas.filter(r => r.cancelada);
  folha(`<h2>${R.dataLonga(d)}</h2>${fer ? `<p>Feriado: ${fer}</p>` : ''}${linhas}
    ${canc.length ? `<h3>Canceladas</h3>${canc.map(r => `<p class="canc"><span>${r.unidade} ${esc(r.nome || '')}, ${ESPACOS[r.espaco].toLowerCase()}</span><button class="simples" data-a="recolocarReserva" data-id="${r.id}">Recolocar</button></p>`).join('')}` : ''}
    <div class="botoes"><button class="simples" data-a="fecharFolha">Fechar</button></div>`);
}

// ---------- MORADORES ----------
const moradorDe = u => R.moradorDe(config().moradores, estado.reservas, estado.mudancas, u);
// O último nome escrito fica guardado para a próxima vez
function guardarMorador(u, nome, entrada) {
  if (!entrada && (!nome || (config().moradores?.[u]?.nome === nome && moradorDe(u) === nome))) return;
  D.gravarSemHistorico([mudar('config', 'geral', { [`moradores.${u}`]: { nome, desde: entrada || R.hoje(), ...(entrada ? { entrada: true } : {}) } })]);
}

// ---------- CADASTRO EM ETAPAS (reserva e mudança) ----------
const ORDEM = { reservas: ['data', 'local', 'unidade', 'nome'], mudancas: ['tipo', 'data', 'unidade', 'nome'] };
const editar = (col, id) => {
  const x = estado[col][id];
  assistente(col, { data: x.data, unidade: x.unidade, nome: x.nome || '', ...(col === 'reservas' ? { locais: [x.espaco] } : { tipo: x.tipo }) }, id);
};
function assistente(col, s, id) {
  const reserva = col === 'reservas', original = id && estado[col][id], ordem = ORDEM[col];
  const d = folha('', { classe: 'passos', formulario: true }), miolo = $('.miolo', d);
  let passo, mesDia = R.mesDe(s.data || (mes === HOJE_MES() ? R.hoje() : `${mes}-01`)), sugerido = s.nome || '';
  const ocupado = e => s.data ? R.ocupante(estado.reservas, s.data, e, id) : null;
  const nomeLocais = () => s.locais.map(e => ESPACOS[e]).join(' e ');
  const texto = {
    data: () => s.data && R.dataLonga(s.data), local: () => s.locais?.length ? nomeLocais() : '',
    tipo: () => TIPOS_MUDANCA[s.tipo], unidade: () => s.unidade && `Apto ${s.unidade}`, nome: () => s.nome,
  };
  const seguir = () => abrir(ordem.find(p => p !== 'nome' && !texto[p]()) || (id ? 'resumo' : 'nome'));
  const erro = t => { $('.erro-form', d).textContent = t; };

  const desenho = {
    data: () => ['Qual é o dia?', `<div class="mes"><button class="icone" data-mover="-1" aria-label="Mês anterior">${I.esq}</button><h3>${maiuscula(R.nomeDoMes(mesDia))} ${mesDia.slice(0, 4)}</h3><button class="icone" data-mover="1" aria-label="Próximo mês">${I.dir}</button></div>
      ${SEMANA}<div class="painel escolher">${R.diasDoCalendario(mesDia).map(x => {
        if (!x) return '<span></span>';
        const rs = reserva ? reservasDoDia(x).filter(r => !r.cancelada && r.id !== id) : [], fer = R.feriado(x);
        return `<button data-dia="${x}" class="${x === s.data ? 'atual' : x === R.hoje() ? 'hoje' : x < R.hoje() ? 'passou' : ''} ${fer ? 'feriado' : ''}" ${rs.length > 1 ? 'disabled' : ''} aria-label="${R.dataLonga(x)}${fer ? `, feriado, ${fer}` : ''}${rs.length ? ', ' + rs.map(r => ESPACOS[r.espaco]).join(' e ') + ' com reserva' : ''}">${+x.slice(8)}<span>${rs.map(r => `<i class="${r.espaco}"></i>`).join('')}</span></button>`;
      }).join('')}</div>${reserva ? '<p class="legenda"><span><i class="churrasqueira"></i>Churrasqueira ocupada</span><span><i class="gourmet"></i>Gourmet ocupado</span></p>' : ''}`],
    local: () => ['Qual espaço?', `<div class="opcoes">${Object.entries(ESPACOS).map(([e, n]) => { const o = ocupado(e); return `<button data-local="${e}" class="opcao" ${o ? 'disabled' : ''}>${FIG[e]}<span><b>${n}</b>${o ? `<small>Já reservado para o ${o.unidade}</small>` : ''}</span></button>`; }).join('')}
      ${!id && !Object.keys(ESPACOS).some(ocupado) ? '<button class="secundario" data-local="churrasqueira,gourmet">Os dois espaços</button>' : ''}</div>`],
    tipo: () => ['É saída ou entrada?', `<div class="opcoes">${Object.entries(TIPOS_MUDANCA).map(([e, n]) => `<button data-tipo="${e}" class="opcao">${FIG[e]}<span><b>${n}</b><small>${e === 'saida' ? 'O morador vai embora' : 'Morador novo chegando'}</small></span></button>`).join('')}</div>`],
    unidade: () => ['Qual apartamento?', `<form novalidate><input class="grande" name="unidade" aria-label="Número do apartamento" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="501" value="${esc(s.unidade || '')}"><p class="erro-form" role="alert"></p><button class="principal">Continuar</button></form>`],
    nome: () => ['Quem é o morador?', `<form novalidate><input class="medio" name="nome" aria-label="Nome do morador" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="Nome" value="${esc(s.nome || '')}"><p class="dica">${s.nome && s.nome === sugerido && !id ? `Nome já guardado do ${s.unidade}. Se mudou, é só trocar.` : 'Pode deixar em branco.'}</p><p class="erro-form" role="alert"></p><button class="principal">${id ? 'Continuar' : reserva ? 'Reservar' : 'Registrar'}</button></form>`],
    resumo: () => [reserva ? 'Editar reserva' : 'Editar mudança', `${original.cancelada ? '<p class="dica">Esta mudança está cancelada.</p>' : ''}
      <ul class="resumo">${ordem.map(p => `<li><button data-passo="${p}"><small>${{ data: 'Dia', local: 'Espaço', tipo: 'Tipo', unidade: 'Apartamento', nome: 'Morador' }[p]}</small><b>${esc(texto[p]() || 'Sem nome')}</b>${I.dir}</button></li>`).join('')}</ul>
      <p class="erro-form" role="alert"></p><div class="botoes"><button class="principal" data-salvar>Salvar</button>
      ${original.cancelada ? `<button class="secundario" data-a="recolocarMudanca" data-id="${id}">Recolocar</button>`
        : `<button class="secundario tinta-perigo" data-a="${reserva ? 'cancelarReserva' : 'cancelarMudanca'}" data-id="${id}">${reserva ? 'Cancelar esta reserva' : 'Cancelar esta mudança'}</button>`}</div>`],
  };
  // O campo recebe o foco no mesmo toque: é assim que o iPhone abre o teclado
  function abrir(p) {
    passo = p;
    const [titulo, html] = desenho[p](), n = ordem.indexOf(p) + 1;
    const feitos = id ? [] : ordem.filter(x => x !== p && texto[x]());
    miolo.innerHTML = `<header class="topo"><button class="icone" data-voltar aria-label="Voltar">${I.esq}</button>${id ? '<span></span>' : `<p>${n} de ${ordem.length}</p>`}<button class="icone" data-a="fecharFolha" aria-label="Fechar">${I.fechar}</button></header>
      ${id ? '' : `<div class="progresso"><i style="width:${n / ordem.length * 100}%"></i></div>`}
      ${feitos.length ? `<div class="feitos">${feitos.map(x => `<button data-passo="${x}">${esc(texto[x]())}</button>`).join('')}</div>` : ''}
      <h2>${titulo}</h2>${html}`;
    d.scrollTop = 0;
    const campo = $('input', miolo);
    if (campo && (p === 'unidade' || !s.nome || id)) { campo.focus(); if (campo.value) campo.select(); } else miolo.focus();
  }
  const voltar = () => {
    if (id) return passo === 'resumo' ? d.close() : abrir('resumo');
    const i = ordem.indexOf(passo);
    i ? abrir(ordem[i - 1]) : d.close();
  };
  function usarUnidade(u) {
    if (u !== s.unidade) {
      const conhecido = s.tipo === 'entrada' ? '' : moradorDe(u);
      if (id ? conhecido : !s.nome || s.nome === sugerido) sugerido = s.nome = conhecido;
      s.unidade = u;
    }
    seguir();
  }
  const naoExiste = u => `O apto ${u} não existe. Vai do 101 ao 1604, com final de 1 a 4.`;

  async function salvar() {
    const { data, unidade } = s, nome = (s.nome || '').trim(), quando = R.dataBR(data);
    const nova = !id && data < R.hoje();
    if (reserva) {
      for (const e of s.locais) {
        const o = ocupado(e);
        if (o) return erro(`${ESPACOS[e]} já está com o apto ${o.unidade}${o.nome ? ` (${o.nome})` : ''} em ${quando}.`);
      }
      if (nova && !await perguntar({ titulo: 'Essa data já passou', texto: `Registrar a reserva em ${quando} mesmo assim?`, sim: 'Registrar' })) return;
      if (id) {
        const m = mudar(col, id, { data, unidade, nome, espaco: s.locais[0] });
        if (original.enviado && ['data', 'unidade', 'espaco'].some(c => c in m.depois) && !await perguntar({ titulo: 'Esta reserva já foi enviada', texto: 'Se mudar, ela volta a aparecer para enviar, marcada como correção.', sim: 'Mudar mesmo assim' })) return;
        aplicar(`Editou reserva: ${nomeLocais()}, apto ${unidade}, ${quando}`, [m]);
      } else aplicar(`Reservou ${nomeLocais()}: apto ${unidade}, ${quando}`, s.locais.map(e => criar(col, { data, unidade, nome, espaco: e })));
    } else {
      const { tipo } = s, frase = `${TIPOS_MUDANCA[tipo].toLowerCase()} do apto ${unidade} em ${quando}`;
      if (Object.entries(estado.mudancas).some(([i, x]) => i !== id && !x.cancelada && x.tipo === tipo && x.unidade === unidade && x.data === data)) return erro(`Já existe uma ${frase}.`);
      if (id) {
        const m = mudar(col, id, { tipo, unidade, data, nome });
        if (original.enviado && ['data', 'unidade', 'tipo'].some(c => c in m.depois) && !await perguntar({ titulo: 'Esta mudança já foi enviada', texto: 'Se alterar, ela volta a aparecer para enviar, marcada como correção.', sim: 'Alterar mesmo assim' })) return;
        aplicar(`Editou mudança: ${frase}`, [m]);
      } else aplicar(`Registrou ${frase}`, [criar(col, { tipo, unidade, data, nome })]);
    }
    const trocou = !id || nome !== (original.nome || '') || unidade !== original.unidade;
    // Quem já saiu não fica guardado como morador
    if (trocou && !original?.cancelada && !(s.tipo === 'saida' && data < R.hoje())) guardarMorador(unidade, nome, s.tipo === 'entrada' ? data : '');
    fecharFolhas();
    if (R.mesDe(data) !== mes) trocar(`${reserva ? 'saloes' : 'mudancas'}/${R.mesDe(data)}`);
    aviso(id ? 'Alteração salva' : reserva ? `Reservado para o ${unidade} em ${R.diaMes(data)}` : `Registrado: apto ${unidade}, ${R.diaMes(data)}`, { botao: 'Desfazer', acao: () => acoes.desfazer() });
  }

  d.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const v = b.dataset;
    if ('voltar' in v) voltar();
    else if (v.passo) abrir(v.passo);
    else if (v.mover) { mesDia = R.somarMes(mesDia, +v.mover); abrir('data'); }
    else if (v.dia) { s.data = v.dia; if (s.locais?.some(ocupado)) s.locais = []; seguir(); }
    else if (v.local) { s.locais = v.local.split(','); seguir(); }
    else if (v.tipo) { s.tipo = v.tipo; seguir(); }
    else if ('salvar' in v) salvar();
  });
  d.addEventListener('input', e => {
    if (e.target.name === 'nome') { s.nome = e.target.value; return; }
    const u = e.target.value.trim();
    erro('');
    // Completou um número que existe: passa sozinho para a próxima etapa
    if (UNIDADES.includes(u)) usarUnidade(u);
    else if (u.length === 4 || (u && !UNIDADES.some(x => x.startsWith(u)))) erro(naoExiste(u));
  });
  d.addEventListener('submit', e => {
    e.preventDefault();
    if (passo === 'nome') { s.nome = e.target.nome.value; return id ? abrir('resumo') : salvar(); }
    const u = e.target.unidade.value.trim();
    if (UNIDADES.includes(u)) usarUnidade(u); else erro(u ? naoExiste(u) : 'Escreva o número do apartamento.');
  });
  id ? abrir('resumo') : seguir();
}

// ---------- MUDANÇAS ----------
function telaMudancas() {
  const lista = R.doMes(estado.mudancas, mes);
  const grupo = t => {
    const g = lista.filter(m => m.tipo === t);
    return `<section><h2 class="grupo">${TIPOS_MUDANCA[t]}</h2>${g.length ? `<ul class="lista">${g.map(m => `<li><button data-a="editarMudanca" data-id="${m.id}" class="${m.cancelada ? 'cancelada' : ''}"><span class="data"><b>${m.data.slice(8)}</b>${R.diaSemana(m.data).slice(0, 3)}</span><span class="corpo"><b>${m.unidade}</b> ${esc(m.nome || '')}</span>${etiqueta('mudancas', m)}</button></li>`).join('')}</ul>` : `<p class="estado">Nenhuma ${t === 'saida' ? 'saída' : 'entrada'} em ${R.nomeDoMes(mes)}.</p>`}</section>`;
  };
  return `${topoMes('mudancas')}<main>${faixaPendentes('mudancas', 'mudancas')}
    <button class="principal novo" data-a="novaMudanca"><span class="com">${I.mais}Registrar mudança</span></button>
    <div class="duas">${grupo('saida')}${grupo('entrada')}</div></main>${barra()}`;
}

// ---------- ENVIAR ----------
let envio = { chave: '', tudo: true, arquivo: null, textoPDF: '', via: '' };
const itensEnvio = tipo => R.doMes(estado[tipo], mes);
function documentoAtual(tipo) {
  if (tipo === 'gas') return { doc: R.documentoGas(estado.gas, mes, nomeCondominio()), itens: [] };
  const todos = itensEnvio(tipo), novos = todos.filter(x => R.precisaEnviar(tipo, x));
  const ativos = todos.filter(x => !x.cancelada || R.situacao(tipo, x) === 'cancelado');
  const mistura = novos.length > 0 && novos.length < ativos.length;
  const soNovos = mistura && !envio.tudo, itens = soNovos ? novos : ativos;
  return { doc: (tipo === 'reservas' ? R.documentoReservas : R.documentoMudancas)(itens, mes, nomeCondominio(), soNovos), itens, novos, ativos, mistura };
}
// A mensagem como vai aparecer no WhatsApp
const previa = doc => `<article class="mensagem" aria-label="Mensagem">${esc(doc.texto).replace(/\*([^*\n]+)\*/g, '<b>$1</b>')}</article>`;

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
  if (envio.chave !== chave) envio = { chave, tudo: true, arquivo: null, textoPDF: '', via: '' };
  const volta = { gas: 'gas', reservas: 'saloes', mudancas: 'mudancas' }[tipo];
  const { doc, novos, ativos, mistura } = documentoAtual(tipo);
  const falta = tipo === 'gas' ? R.faltando(estado.gas, mes) : [];
  const vazio = tipo === 'gas' ? falta.length === UNIDADES.length : !ativos.length;
  const enviado = !vazio && (tipo === 'gas' ? R.situacao('gas', estado.gas[mes]) === 'enviado' : !novos.length);
  if (!vazio) prepararPDF(doc);
  return `<header class="topo"><a class="icone" href="#${volta}/${mes}" aria-label="Voltar">${I.esq}</a><h1>Enviar para a Euro</h1></header>
    <main class="enviar">${vazio ? semNada(tipo) : `
    <p class="estado">${esc(doc.titulo)}</p>
    ${falta.length ? `<a class="faixa" href="#gas/${mes}/${falta[0]}">${falta.length === 1 ? 'Falta ler' : 'Faltam'} ${falta.length > 8 ? `${falta.length} apartamentos` : falta.join(', ')}. <b>Completar</b></a>` : ''}
    ${mistura ? `<fieldset class="escolha"><legend>O que enviar</legend><label><input type="radio" name="escopo" data-m="escopo" value="1" ${envio.tudo ? 'checked' : ''}><span>Mês inteiro (${ativos.length})</span></label><label><input type="radio" name="escopo" data-m="escopo" value="" ${envio.tudo ? '' : 'checked'}><span>Só o que falta (${novos.length})</span></label></fieldset>` : ''}
    <button class="principal verde" data-a="copiarTexto">${envio.via === 'mensagem copiada' ? `<span class="com">${I.certo}Mensagem copiada</span><small>agora é só colar na conversa da Euro</small>` : `<span class="com">${I.copiar}Copiar mensagem</span>`}</button>
    <div class="lado"><button class="secundario" data-a="enviarMensagem">${toque() ? 'Enviar mensagem' : 'Abrir WhatsApp'}</button><button class="secundario" data-a="enviarPDF">${toque() ? 'Enviar PDF' : 'Baixar PDF'}</button></div>
    <div class="marcar ${envio.via && !enviado ? 'agora' : ''}">${enviado ? `<p>${I.certo}Já está marcado como enviado.</p>` : '<p>A Euro já recebeu?</p><button class="secundario" data-a="marcarEnviado">Marcar como enviado</button>'}</div>
    ${previa(doc)}`}</main>`;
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
function marcarEnviado() {
  const { tipo } = rota, m = mes, { doc, itens } = documentoAtual(tipo), via = envio.via || 'outro meio';
  const em = Date.now(), marcar = (col, id, x) => mudar(col, id, { enviado: { em, chave: R.chaveDe(tipo, x) } });
  const alvo = tipo === 'gas' ? [marcar('gas', m, estado.gas[m])] : itens.map(x => marcar(tipo, x.id, x));
  aplicar(`Enviou para a Euro: ${R.NOME_TIPO[tipo].toLowerCase()} de ${R.mesBarra(m)}`,
    [...alvo, criar('envios', { tipo, mes: m, em, via, documento: JSON.stringify(doc) })], { envio: true });
  envio.chave = '';
  ir(`${{ gas: 'gas', reservas: 'saloes', mudancas: 'mudancas' }[tipo]}/${m}`);
  aviso('Marcado como enviado', { botao: 'Desfazer', acao: () => acoes.desfazer() });
}
// Lembra por onde foi e destaca o botão de marcar como enviado
const foiPor = via => { envio.via = via; if (rota.tela === 'enviar') mostrar(); };
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* tenta do jeito antigo */ }
  const t = document.createElement('textarea');
  t.value = texto; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;opacity:0';
  ($('dialog[open]') || document.body).append(t);
  t.select(); t.setSelectionRange(0, texto.length);
  const foi = document.execCommand('copy');
  t.remove();
  if (!foi) aviso('Não consegui copiar neste navegador.', { erro: true });
  return foi;
}
// No celular abre a folha de compartilhar do próprio aparelho, sem sair do
// aplicativo. Com o número da Euro nos ajustes, abre direto a conversa dela.
async function mandarTexto(texto) {
  const tel = config().telefone;
  if (toque() && !tel) {
    try { await navigator.share({ text: texto }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  if (toque()) location.href = R.linkWhatsApp(tel, texto, true);
  else open(R.linkWhatsApp(tel, texto), '_blank');
  return true;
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
    return `<li class="reg ${desfeito ? 'cancelada' : ''}"><span class="corpo"><span>${esc(h.descricao)}</span><small>${R.quando(h.em).slice(-5)}</small></span>${da ? (`<button class="simples" data-a="${desfeito ? 'refazerItem' : 'desfazerItem'}" data-id="${id}">${desfeito ? 'Refazer' : 'Desfazer'}</button>`) : ''}</li>`;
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
    <label>WhatsApp da Euro, com DDD (opcional)<input name="telefone" inputmode="tel" autocomplete="off" value="${esc(c.telefone || '')}" placeholder="Vazio: escolhe a conversa na hora"></label></section>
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
  async refazerItem(el) {
    const { id } = el.dataset;
    if (!await perguntar({ titulo: 'Refazer isto?', texto: estado.historico[id].descricao, sim: 'Refazer' })) return;
    D.refazer(id);
    aviso('Refeito');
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
  verApto() {
    const l = R.ultimasLeituras(estado.gas, mes, medidor.u);
    folha(`<h2>Apto ${medidor.u}</h2>${l.length ? `<div class="rolar"><table class="numeros"><thead><tr><th>Mês</th><th>Leitura</th><th>Subiu</th></tr></thead><tbody>${l.slice(0, 12).map((x, i) => `<tr><td>${maiuscula(R.mesBarra(x.mes))}</td><td>${x.valor}</td><td>${l[i + 1] ? x.valor - l[i + 1].valor : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p>Sem leituras guardadas.</p>'}<div class="botoes"><button class="simples" data-a="fecharFolha">Fechar</button></div>`);
  },

  abrirDia: el => abrirDia(el.dataset.d),
  novaReserva(el) { fecharFolhas(); assistente('reservas', { data: el.dataset.d || '', locais: el.dataset.e ? [el.dataset.e] : [] }); },
  editarReserva(el) { const { id } = el.dataset; fecharFolhas(); editar('reservas', id); },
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
  novaMudanca: () => assistente('mudancas', { data: '' }),
  editarMudanca: el => editar('mudancas', el.dataset.id),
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

  async enviarPDF() { if (await compartilhar(envio.arquivo)) foiPor('PDF'); },
  async enviarMensagem() { if (await mandarTexto(documentoAtual(rota.tipo).doc.texto)) foiPor('mensagem'); },
  async copiarTexto() { if (await copiar(documentoAtual(rota.tipo).doc.texto)) foiPor('mensagem copiada'); },
  marcarEnviado,
  async verEnvio(el) {
    const e = estado.envios[el.dataset.id], doc = JSON.parse(e.documento);
    let arquivo = null;
    carregarPDF().then(() => { arquivo = gerarPDF(doc); }).catch(() => {});
    const d = folha(`<h2>${esc(doc.titulo)}</h2><p>Enviado em ${R.quando(e.em)}, por ${esc(e.via)}</p>
      <div class="botoes"><button class="principal verde" data-f="copiar"><span class="com">${I.copiar}Copiar mensagem</span></button>
      <div class="lado"><button class="secundario" data-f="zap">${toque() ? 'Enviar mensagem' : 'Abrir WhatsApp'}</button><button class="secundario" data-f="pdf">${toque() ? 'Enviar PDF' : 'Baixar PDF'}</button></div></div>
      ${previa(doc)}<div class="botoes"><button class="simples" data-a="fecharFolha">Fechar</button></div>`);
    d.addEventListener('click', async ev => {
      const f = ev.target.closest('[data-f]')?.dataset.f;
      if (f === 'copiar' && await copiar(doc.texto)) aviso('Mensagem copiada');
      if (f === 'zap') mandarTexto(doc.texto);
      if (f === 'pdf') compartilhar(arquivo);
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
const telas = { inicio: telaInicio, gas: telaGas, ler: telaLer, saloes: telaSaloes, mudancas: telaMudancas, enviar: telaEnviar, historico: telaHistorico, ajustes: telaAjustes };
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

// Sempre abre na tela inicial
history.replaceState(null, '', location.pathname);
lerRota();
// Voltou depois de um tempo: começa de novo pela tela inicial, a não ser no
// meio de uma medição ou de um cadastro
let saiuEm = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { saiuEm = Date.now(); return; }
  if (Date.now() - saiuEm > 15 * 60000 && rota.tela !== 'ler' && !$('dialog')) trocar('inicio');
  else if (rota.tela === 'inicio') mostrar();
});
D.iniciar(depois, t => aviso(t, { erro: true })).catch(e => {
  console.error(e);
  app.innerHTML = '<main class="entrar"><h1>Não abriu</h1><p>Confira os dados colados em firebase-config.js e a conexão com a internet.</p><button class="principal" data-a="recarregar">Tentar de novo</button></main>';
});
addEventListener('online', agendarPlanilha);
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
