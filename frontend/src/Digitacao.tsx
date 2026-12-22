import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import "./Digitacao.css";

type Status = "recebida" | "em_andamento" | "pendente" | "respondida";
type Tipo = "simulacao" | "novo_contrato";
type Cliente = { id: number; nome: string; cpf: string; beneficio_inss?: string | null };
type Solicitacao = {
  id: number; tipo: Tipo; status: Status; cliente_id: number | null; cliente_nome: string | null;
  cliente_cpf: string | null; convenio: string | null; operacao: string | null;
  valor_parcela: string | null; valor_liberado: string | null; dados_adicionais?: Record<string, unknown> | null;
  solicitante_id: number; solicitante_nome: string | null; responsavel_id: number | null;
  responsavel_nome: string | null; resposta: string | null; observacoes: string | null;
  criado_em: string; atualizado_em: string; respondido_em: string | null;
};
type Props = { apiFetch: (url: string, init?: RequestInit) => Promise<Response>; apiUrl: string; podeGerenciar: boolean };
const statusLabel: Record<Status, string> = { recebida: "Recebida", em_andamento: "Em andamento", pendente: "Com pendência", respondida: "Concluída" };
const dataHora = (v: string) => new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const dinheiro = (v: string | null) => v == null || v === "" ? "—" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function Digitacao({ apiFetch, apiUrl, podeGerenciar }: Props) {
  const [itens, setItens] = useState<Solicitacao[]>([]);
  const [contagens, setContagens] = useState({ recebida: 0, em_andamento: 0, pendente: 0, respondida: 0, total: 0 });
  const [carregando, setCarregando] = useState(true); const [erro, setErro] = useState("");
  const [filtro, setFiltro] = useState<"todas" | Status>("todas"); const [tipoFiltro, setTipoFiltro] = useState<"todos" | Tipo>("todos"); const [busca, setBusca] = useState("");
  const [modal, setModal] = useState<Tipo | null>(null); const [buscaCliente, setBuscaCliente] = useState("");
  const [cliente, setCliente] = useState<Cliente | null>(null); const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [convenio, setConvenio] = useState(""); const [operacao, setOperacao] = useState("");
  const [valorParcela, setValorParcela] = useState(""); const [valorLiberado, setValorLiberado] = useState("");
  const [observacoes, setObservacoes] = useState(""); const [dadosNovoContrato, setDadosNovoContrato] = useState("");
  const [enviando, setEnviando] = useState(false); const [respostas, setRespostas] = useState<Record<number, string>>({});
  const [notas, setNotas] = useState<Record<number, string>>({}); const [atualizando, setAtualizando] = useState<number | null>(null);

  const carregar = useCallback(async () => {
    setErro("");
    try {
      const [rd, rl] = await Promise.all([apiFetch(`${apiUrl}/digitacao/dashboard`), apiFetch(`${apiUrl}/digitacao/solicitacoes`)]);
      if (!rd.ok || !rl.ok) throw new Error("Não foi possível carregar as solicitações.");
      const [d, lista] = await Promise.all([rd.json(), rl.json()]); setContagens(d); setItens(lista);
    } catch (e) { setErro(e instanceof Error ? e.message : "Erro ao carregar o módulo."); }
    finally { setCarregando(false); }
  }, [apiFetch, apiUrl]);
  useEffect(() => { void carregar(); }, []);
  const itensFiltrados = useMemo(() => itens.filter(i => (filtro === "todas" || i.status === filtro) && (tipoFiltro === "todos" || i.tipo === tipoFiltro) && (!busca.trim() || `${i.id} ${i.cliente_nome || ""} ${i.cliente_cpf || ""} ${i.convenio || ""}`.toLowerCase().includes(busca.toLowerCase()))), [itens, filtro, tipoFiltro, busca]);

  async function pesquisarCliente() {
    if (!buscaCliente.trim()) return; setBuscandoCliente(true); setCliente(null); setErro("");
    try {
      const r = await apiFetch(`${apiUrl}/digitacao/clientes/buscar?termo=${encodeURIComponent(buscaCliente.trim())}`); const b = await r.json();
      if (!r.ok) throw new Error(b.detail || "Cliente não encontrado."); setCliente(b);
    } catch (e) { setErro(e instanceof Error ? e.message : "Falha na pesquisa do cliente."); }
    finally { setBuscandoCliente(false); }
  }
  function abrirModal(tipo: Tipo) {
    setModal(tipo); setBuscaCliente(""); setCliente(null); setConvenio(""); setOperacao(""); setValorParcela(""); setValorLiberado(""); setObservacoes(""); setDadosNovoContrato(""); setErro("");
  }
  async function criarSolicitacao(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setEnviando(true); setErro("");
    try {
      const payload: Record<string, unknown> = { tipo: modal, cliente_id: cliente?.id ?? null, observacoes: observacoes.trim() || null };
      if (modal === "simulacao") {
        payload.convenio = convenio.trim(); payload.operacao = operacao.trim();
        payload.valor_parcela = valorParcela.trim() ? Number(valorParcela.replace(",", ".")) : null;
        payload.valor_liberado = valorLiberado.trim() ? Number(valorLiberado.replace(",", ".")) : null;
      } else if (dadosNovoContrato.trim()) payload.dados_adicionais = { descricao: dadosNovoContrato.trim() };
      const r = await apiFetch(`${apiUrl}/digitacao/solicitacoes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const b = await r.json(); if (!r.ok) throw new Error(b.detail || "Não foi possível registrar a solicitação.");
      setModal(null); await carregar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Erro ao enviar solicitação."); }
    finally { setEnviando(false); }
  }
  async function atualizar(item: Solicitacao, status: Status) {
    setAtualizando(item.id); setErro("");
    try {
      const payload: Record<string, string> = { status };
      if (respostas[item.id] !== undefined) payload.resposta = respostas[item.id]; if (notas[item.id] !== undefined) payload.observacoes = notas[item.id];
      const r = await apiFetch(`${apiUrl}/digitacao/solicitacoes/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const b = await r.json(); if (!r.ok) throw new Error(b.detail || "Não foi possível atualizar a solicitação."); await carregar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Erro ao atualizar solicitação."); }
    finally { setAtualizando(null); }
  }

  return <section className="digitacao-page">
    <div className="digitacao-intro"><div><span className="digitacao-kicker">MÓDULO OPERACIONAL</span><h3>Central de digitação</h3><p>Registre simulações e novos contratos e acompanhe cada solicitação em um só lugar.</p></div>
      <div className="digitacao-actions"><button className="digitacao-button secondary" onClick={() => void carregar()}>Atualizar fila</button><button className="digitacao-button" onClick={() => abrirModal("novo_contrato")}>+ Adicionar novo contrato</button><button className="digitacao-button" onClick={() => abrirModal("simulacao")}>+ Simular contrato</button></div></div>
    {erro && <div className="digitacao-alert">{erro}</div>}
    <div className="digitacao-stats">{(["recebida", "em_andamento", "pendente", "respondida"] as Status[]).map(s => <button key={s} className={`digitacao-stat ${filtro === s ? "selected" : ""}`} onClick={() => setFiltro(filtro === s ? "todas" : s)}><span>{statusLabel[s]}</span><strong>{contagens[s]}</strong></button>)}
      <button className={`digitacao-stat total ${filtro === "todas" ? "selected" : ""}`} onClick={() => setFiltro("todas")}><span>Total de solicitações</span><strong>{contagens.total}</strong></button></div>
    <div className="digitacao-list-header"><div><h3>Fila e histórico de solicitações</h3><p>Consulte solicitações recebidas, em processamento, com pendências e concluídas.</p></div><select value={tipoFiltro} onChange={e => setTipoFiltro(e.target.value as "todos" | Tipo)}><option value="todos">Todos os tipos</option><option value="simulacao">Simulação</option><option value="novo_contrato">Novo contrato</option></select></div>
    <input className="digitacao-busca-fila" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por cliente, CPF ou número da solicitação..." />
    {carregando ? <div className="digitacao-empty">Carregando solicitações...</div> : itensFiltrados.length === 0 ? <div className="digitacao-empty">Nenhuma solicitação encontrada neste filtro.</div> :
      <div className="digitacao-cards">{itensFiltrados.map(item => <article className="digitacao-card" key={item.id}>
        <div className="digitacao-card-top"><div><span className="digitacao-id">SOLICITAÇÃO #{item.id}</span><h4>{item.tipo === "simulacao" ? "Simulação de contrato" : "Novo contrato"}</h4></div><span className={`digitacao-status ${item.status}`}>{statusLabel[item.status]}</span></div>
        <div className="digitacao-details"><div><small>Cliente</small><strong>{item.cliente_nome || "Não informado"}</strong><span>{item.cliente_cpf || "—"}</span></div>
          {item.convenio && <div><small>Convênio</small><strong>{item.convenio}</strong></div>}{item.operacao && <div><small>Operação</small><strong>{item.operacao}</strong></div>}
          {item.valor_parcela && <div><small>Parcela</small><strong>{dinheiro(item.valor_parcela)}</strong></div>}{item.valor_liberado && <div><small>Valor liberado</small><strong>{dinheiro(item.valor_liberado)}</strong></div>}
          <div><small>Solicitante</small><strong>{item.solicitante_nome || "—"}</strong></div><div><small>Responsável</small><strong>{item.responsavel_nome || "Aguardando atribuição"}</strong></div><div><small>Recebida em</small><strong>{dataHora(item.criado_em)}</strong></div></div>
        {typeof item.dados_adicionais?.descricao === "string" && <p className="digitacao-note"><b>Detalhes:</b> {item.dados_adicionais.descricao}</p>}{item.observacoes && <p className="digitacao-note"><b>Observações:</b> {item.observacoes}</p>}{item.resposta && <p className="digitacao-response"><b>Resposta:</b> {item.resposta}</p>}
        {podeGerenciar && item.status !== "respondida" && <div className="digitacao-manage"><label>Resposta para o solicitante<textarea value={respostas[item.id] ?? item.resposta ?? ""} onChange={e => setRespostas(old => ({ ...old, [item.id]: e.target.value }))} placeholder="Digite o retorno da equipe..." /></label>
          <label>Observações internas<textarea value={notas[item.id] ?? item.observacoes ?? ""} onChange={e => setNotas(old => ({ ...old, [item.id]: e.target.value }))} placeholder="Anotações adicionais..." /></label>
          <div className="digitacao-card-actions">{(item.status === "recebida" || item.status === "pendente") && <button className="digitacao-button secondary" disabled={atualizando === item.id} onClick={() => void atualizar(item, "em_andamento")}>{item.status === "pendente" ? "Retomar atendimento" : "Assumir solicitação"}</button>}
            {item.status !== "pendente" && <button className="digitacao-button secondary" disabled={atualizando === item.id} onClick={() => void atualizar(item, "pendente")}>Marcar pendência</button>}
            <button className="digitacao-button" disabled={atualizando === item.id || !(respostas[item.id] ?? item.resposta ?? "").trim()} onClick={() => void atualizar(item, "respondida")}>{atualizando === item.id ? "Salvando..." : "Enviar resposta e concluir"}</button></div></div>}
      </article>)}</div>}
    {modal && <div className="digitacao-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null); }}><form className="digitacao-modal" onSubmit={criarSolicitacao}>
      <div className="digitacao-modal-heading"><div><span className="digitacao-kicker">NOVA SOLICITAÇÃO</span><h3>{modal === "simulacao" ? "Simular contrato" : "Adicionar novo contrato"}</h3></div><button type="button" className="digitacao-close" onClick={() => setModal(null)}>×</button></div>
      <div className="digitacao-form-grid"><label className="wide">Pesquisar cliente por cadastro ou CPF<div className="digitacao-search"><input value={buscaCliente} onChange={e => setBuscaCliente(e.target.value)} placeholder="Digite o número do cadastro ou CPF"/><button type="button" className="digitacao-button secondary" disabled={buscandoCliente || !buscaCliente.trim()} onClick={() => void pesquisarCliente()}>{buscandoCliente ? "Buscando..." : "Pesquisar"}</button></div></label>
        {cliente && <div className="digitacao-client-found wide"><b>{cliente.nome}</b><span>CPF: {cliente.cpf} · Cadastro: {cliente.id}</span></div>}
        {modal === "simulacao" && <><label>Convênio<input required value={convenio} onChange={e => setConvenio(e.target.value)} placeholder="Informe o convênio"/></label><label>Operação<input required value={operacao} onChange={e => setOperacao(e.target.value)} placeholder="Informe a operação"/></label>
          <label>Valor da parcela (R$)<input inputMode="decimal" value={valorParcela} onChange={e => setValorParcela(e.target.value)} placeholder="0,00"/></label><label>Valor liberado (R$)<input inputMode="decimal" value={valorLiberado} onChange={e => setValorLiberado(e.target.value)} placeholder="0,00"/></label><p className="digitacao-hint wide">Informe o valor da parcela, o valor liberado ou ambos.</p></>}
        {modal === "novo_contrato" && <label className="wide">Informações iniciais do contrato<textarea value={dadosNovoContrato} onChange={e => setDadosNovoContrato(e.target.value)} placeholder="Descreva os dados disponíveis para a equipe de digitação..."/></label>}
        <label className="wide">Observações<textarea value={observacoes} onChange={e => setObservacoes(e.target.value)} placeholder="Informações adicionais para a equipe..."/></label></div>
      <div className="digitacao-modal-actions"><button type="button" className="digitacao-button secondary" onClick={() => setModal(null)}>Cancelar</button><button className="digitacao-button" disabled={enviando || (modal === "simulacao" && (!cliente || (!valorParcela.trim() && !valorLiberado.trim())))}>{enviando ? "Enviando..." : "Enviar solicitação"}</button></div>
    </form></div>}
  </section>;
}
