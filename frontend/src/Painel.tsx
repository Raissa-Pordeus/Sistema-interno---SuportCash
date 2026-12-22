import { useCallback, useEffect, useState } from "react";
import "./Painel.css";

type Solicitacao = {
  id: number; tipo: "simulacao" | "novo_contrato"; status: string;
  cliente_nome: string | null; solicitante_nome: string | null; criado_em: string;
};
type Resumo = {
  clientes: number; documentos_gerados: number; documentos_assinados: number;
  solicitacoes: { recebida: number; em_andamento: number; pendente: number; respondida: number; total: number };
  recentes: Solicitacao[];
};
type Props = {
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>; apiUrl: string;
};
const vazio: Resumo = { clientes: 0, documentos_gerados: 0, documentos_assinados: 0, solicitacoes: { recebida: 0, em_andamento: 0, pendente: 0, respondida: 0, total: 0 }, recentes: [] };
const statusNome: Record<string, string> = { recebida: "Recebida", em_andamento: "Em andamento", pendente: "Com pendência", respondida: "Concluída" };
const dataHora = (valor: string) => new Date(valor).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

export default function Painel({ apiFetch, apiUrl }: Props) {
  const [resumo, setResumo] = useState<Resumo>(vazio);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const carregar = useCallback(async () => {
    setCarregando(true); setErro("");
    try {
      const resposta = await apiFetch(`${apiUrl}/digitacao/resumo-geral`);
      const dados = await resposta.json();
      if (!resposta.ok) throw new Error(dados.detail || "Não foi possível carregar o painel.");
      setResumo(dados);
    } catch (e) { setErro(e instanceof Error ? e.message : "Falha ao carregar o painel."); }
    finally { setCarregando(false); }
  }, [apiFetch, apiUrl]);
  useEffect(() => { void carregar(); }, [carregar]);
  const pendentes = resumo.solicitacoes.recebida + resumo.solicitacoes.em_andamento + resumo.solicitacoes.pendente;
  return <section className="painel-page">
    <div className="painel-boas-vindas"><div><span className="painel-kicker">VISÃO GERAL</span><h3>Resumo da operação</h3><p>Indicadores e atividades recentes da equipe.</p></div><button onClick={() => void carregar()} disabled={carregando}>{carregando ? "Atualizando..." : "Atualizar painel"}</button></div>
    {erro && <div className="painel-erro" role="alert">{erro}</div>}
    <div className="painel-kpis">
      <article><span>Clientes cadastrados</span><strong>{carregando ? "—" : resumo.clientes}</strong><small>Base de clientes</small></article>
      <article><span>Em andamento</span><strong>{carregando ? "—" : resumo.solicitacoes.em_andamento}</strong><small>Em processamento</small></article>
      <article><span>Com pendências</span><strong>{carregando ? "—" : resumo.solicitacoes.pendente}</strong><small>Precisam de atenção</small></article>
      <article><span>Documentos assinados</span><strong>{carregando ? "—" : resumo.documentos_assinados}</strong><small>Arquivos anexados</small></article>
    </div>
    <div className="painel-bottom-grid">
      <section className="painel-card"><div className="painel-card-heading"><div><h3>Últimas solicitações</h3><p>Atividades recentes de digitação</p></div></div>
        {carregando ? <p className="painel-vazio">Carregando...</p> : resumo.recentes.length === 0 ? <p className="painel-vazio">Ainda não há solicitações registradas.</p> : <ul className="painel-recentes">{resumo.recentes.map(item => <li key={item.id}><div><b>#{item.id} · {item.tipo === "simulacao" ? "Simulação" : "Novo contrato"}</b><span>{item.cliente_nome || "Cliente não informado"} · {item.solicitante_nome || "Usuário"}</span></div><div className="painel-recente-meta"><span className={`painel-pill ${item.status}`}>{statusNome[item.status] || item.status}</span><small>{dataHora(item.criado_em)}</small></div></li>)}</ul>}
      </section>
      <section className="painel-card painel-alertas"><div className="painel-card-heading"><div><h3>Atenção da equipe</h3><p>Itens que ainda exigem acompanhamento</p></div><span className="painel-alerta-total">{carregando ? "—" : pendentes}</span></div>
        <div className="painel-alerta-linha"><span>Solicitações aguardando ou em processamento</span><b>{carregando ? "—" : pendentes}</b></div>
        <div className="painel-alerta-linha"><span>Documentos assinados anexados</span><b>{carregando ? "—" : resumo.documentos_assinados}</b></div>
      </section>
    </div>
    <p className="painel-nota">Os indicadores refletem os dados cadastrados no SuportCash. Valores financeiros e vendas ainda não são calculados porque não há módulo financeiro integrado.</p>
  </section>;
}
