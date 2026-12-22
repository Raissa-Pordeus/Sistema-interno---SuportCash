import { useEffect, useState, type FormEvent } from "react";
import "./Agendamentos.css";

const API_URL = "http://localhost:8000";

type Situacao = "agendado" | "confirmado" | "realizado" | "cancelado";

type Agendamento = {
  id: number;
  cliente_nome: string;
  cliente_telefone: string;
  cliente_cpf: string | null;
  data_hora: string;
  observacoes: string | null;
  status: Situacao;
  agendado_por_id: number;
  agendado_por_nome: string;
  criado_em: string;
};

type FormAgenda = {
  cliente_nome: string;
  cliente_telefone: string;
  cliente_cpf: string;
  data_hora: string;
  observacoes: string;
};

const formularioVazio: FormAgenda = {
  cliente_nome: "",
  cliente_telefone: "",
  cliente_cpf: "",
  data_hora: "",
  observacoes: "",
};

const situacoes: Record<Situacao, string> = {
  agendado: "Agendado",
  confirmado: "Confirmado",
  realizado: "Realizado",
  cancelado: "Cancelado",
};

function formatarDataHora(valor: string) {
  // Datas agendadas são horários locais, sem conversão de fuso.
  const [data, hora = ""] = valor.split("T");
  const partes = data.split("-");
  if (partes.length !== 3) return valor;
  return `${partes[2]}/${partes[1]}/${partes[0]} às ${hora.slice(0, 5)}`;
}

function formatarTelefone(valor: string) {
  const nums = valor.replace(/\D/g, "");
  if (nums.length === 11) return `(${nums.slice(0, 2)}) ${nums.slice(2, 7)}-${nums.slice(7)}`;
  if (nums.length === 10) return `(${nums.slice(0, 2)}) ${nums.slice(2, 6)}-${nums.slice(6)}`;
  return valor;
}

function erroDaResposta(erro: unknown, alternativa: string) {
  if (erro && typeof erro === "object" && "detail" in erro) {
    const detalhe = (erro as { detail?: unknown }).detail;
    if (typeof detalhe === "string") return detalhe;
  }
  return alternativa;
}

type Props = {
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  podeAgendar: boolean;
};

export default function Agendamentos({ apiFetch, podeAgendar }: Props) {
  const [registros, setRegistros] = useState<Agendamento[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [alterandoId, setAlterandoId] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [filtroSituacao, setFiltroSituacao] = useState("");
  const [formAberto, setFormAberto] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [form, setForm] = useState<FormAgenda>({ ...formularioVazio });

  async function carregar() {
    setCarregando(true);
    setErro("");
    try {
      const resposta = await apiFetch(`${API_URL}/agendamentos`);
      if (!resposta.ok) {
        setErro(erroDaResposta(await resposta.json().catch(() => null), "Não foi possível carregar os agendamentos."));
        return;
      }
      const dados: Agendamento[] = await resposta.json();
      setRegistros(dados);
    } catch {
      setErro("Não foi possível conectar ao backend para carregar a agenda.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void carregar();
    // A aba é montada novamente ao ser aberta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function abrirNovo() {
    if (!podeAgendar) return;
    setEditandoId(null);
    setForm({ ...formularioVazio });
    setErro("");
    setFormAberto(true);
  }

  function editar(item: Agendamento) {
    if (!podeAgendar) return;
    setEditandoId(item.id);
    setForm({
      cliente_nome: item.cliente_nome,
      cliente_telefone: item.cliente_telefone,
      cliente_cpf: item.cliente_cpf || "",
      data_hora: item.data_hora.slice(0, 16),
      observacoes: item.observacoes || "",
    });
    setErro("");
    setFormAberto(true);
  }

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!podeAgendar || salvando) return;

    const nome = form.cliente_nome.trim();
    const telefone = form.cliente_telefone.replace(/\D/g, "");
    const cpf = form.cliente_cpf.replace(/\D/g, "");
    if (nome.length < 2 || ![10, 11].includes(telefone.length) || !form.data_hora) {
      setErro("Informe o nome, um telefone com DDD e a data e hora do agendamento.");
      return;
    }
    if (cpf.length !== 0 && cpf.length !== 11) {
      setErro("O CPF precisa ter 11 dígitos ou ficar vazio.");
      return;
    }

    setSalvando(true);
    setErro("");
    try {
      const url = editandoId === null
        ? `${API_URL}/agendamentos`
        : `${API_URL}/agendamentos/${editandoId}`;
      const resposta = await apiFetch(url, {
        method: editandoId === null ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente_nome: nome,
          cliente_telefone: telefone,
          cliente_cpf: cpf || null,
          data_hora: form.data_hora,
          observacoes: form.observacoes.trim(),
        }),
      });
      if (!resposta.ok) {
        setErro(erroDaResposta(await resposta.json().catch(() => null), "Não foi possível salvar o agendamento."));
        return;
      }
      setFormAberto(false);
      setEditandoId(null);
      setForm({ ...formularioVazio });
      await carregar();
    } catch {
      setErro("Não foi possível conectar ao servidor para salvar.");
    } finally {
      setSalvando(false);
    }
  }

  async function alterarSituacao(item: Agendamento, situacao: Situacao) {
    if (!podeAgendar || alterandoId !== null) return;
    if (situacao === "cancelado" && !window.confirm(`Cancelar o agendamento de ${item.cliente_nome}?`)) return;
    setAlterandoId(item.id);
    setErro("");
    try {
      const resposta = await apiFetch(`${API_URL}/agendamentos/${item.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: situacao }),
      });
      if (!resposta.ok) {
        setErro(erroDaResposta(await resposta.json().catch(() => null), "Não foi possível alterar a situação."));
        return;
      }
      await carregar();
    } catch {
      setErro("Não foi possível conectar ao servidor para atualizar o agendamento.");
    } finally {
      setAlterandoId(null);
    }
  }

  const pesquisa = busca.trim().toLowerCase();
  const registrosFiltrados = registros.filter((item) => {
    const corresponde = !pesquisa || [
      item.cliente_nome,
      item.cliente_telefone,
      item.cliente_cpf || "",
      item.agendado_por_nome,
    ].some((valor) => valor.toLowerCase().includes(pesquisa));
    return corresponde && (!filtroSituacao || item.status === filtroSituacao);
  });

  const ativos = registros.filter((i) => i.status === "agendado" || i.status === "confirmado").length;
  const realizados = registros.filter((i) => i.status === "realizado").length;

  return (
    <section className="agenda-page">
      <div className="agenda-heading">
        <div>
          <h3>Agenda de atendimentos</h3>
          <p>
            {podeAgendar
              ? "Organize o atendimento dos clientes e acompanhe quem realizou cada agendamento."
              : "Consulte os atendimentos marcados pela equipe de telemarketing."}
          </p>
        </div>
        {podeAgendar && (
          <button type="button" className="agenda-primary" onClick={abrirNovo}>
            + Novo agendamento
          </button>
        )}
      </div>

      <div className="agenda-metrics">
        <div className="agenda-metric"><span>Total de agendamentos</span><strong>{registros.length}</strong></div>
        <div className="agenda-metric"><span>Pendentes / confirmados</span><strong>{ativos}</strong></div>
        <div className="agenda-metric"><span>Realizados</span><strong>{realizados}</strong></div>
      </div>

      <div className="agenda-toolbar">
        <label className="agenda-field">
          Buscar por cliente, telefone ou quem agendou
          <input
            type="search"
            placeholder="Ex.: Maria, (83) 9..., Ana..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </label>
        <label className="agenda-field">
          Situação
          <select value={filtroSituacao} onChange={(e) => setFiltroSituacao(e.target.value)}>
            <option value="">Todas</option>
            {(Object.keys(situacoes) as Situacao[]).map((s) => (
              <option key={s} value={s}>{situacoes[s]}</option>
            ))}
          </select>
        </label>
        <button type="button" className="agenda-secondary" onClick={() => void carregar()} disabled={carregando}>
          Atualizar
        </button>
      </div>

      {erro && <div className="agenda-alert" role="alert">{erro}</div>}

      <div className="agenda-table-container">
        <div className="agenda-table-title">
          <h4>Agendamentos registrados</h4>
          <span>{registrosFiltrados.length} registro(s)</span>
        </div>
        {carregando ? (
          <p className="agenda-empty">Carregando agendamentos...</p>
        ) : registrosFiltrados.length === 0 ? (
          <p className="agenda-empty">Nenhum agendamento encontrado.</p>
        ) : (
          <div className="agenda-table-scroll">
            <table className="agenda-table">
              <thead>
                <tr>
                  <th>Cliente / contato</th>
                  <th>Data e horário</th>
                  <th>Agendado por</th>
                  <th>Situação</th>
                  <th>Observações</th>
                  {podeAgendar && <th>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {registrosFiltrados.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.cliente_nome}</strong>
                      <small>{formatarTelefone(item.cliente_telefone)}</small>
                    </td>
                    <td>{formatarDataHora(item.data_hora)}</td>
                    <td><strong>{item.agendado_por_nome}</strong></td>
                    <td><span className={`agenda-status agenda-status-${item.status}`}>{situacoes[item.status]}</span></td>
                    <td className="agenda-observacoes">{item.observacoes || "—"}</td>
                    {podeAgendar && (
                      <td>
                        <div className="agenda-actions">
                          <button type="button" onClick={() => editar(item)} disabled={alterandoId !== null}>Editar</button>
                          {item.status === "agendado" && (
                            <button type="button" onClick={() => void alterarSituacao(item, "confirmado")} disabled={alterandoId !== null}>Confirmar</button>
                          )}
                          {item.status !== "realizado" && item.status !== "cancelado" && (
                            <button type="button" onClick={() => void alterarSituacao(item, "realizado")} disabled={alterandoId !== null}>Realizado</button>
                          )}
                          {item.status !== "cancelado" && (
                            <button type="button" onClick={() => void alterarSituacao(item, "cancelado")} disabled={alterandoId !== null}>Cancelar</button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formAberto && podeAgendar && (
        <div className="agenda-modal-overlay" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setFormAberto(false); }}>
          <form className="agenda-modal" onSubmit={salvar}>
            <div className="agenda-modal-header">
              <div>
                <h3>{editandoId === null ? "Novo agendamento" : "Editar agendamento"}</h3>
                <p>Os dados serão compartilhados com os consultores da empresa.</p>
              </div>
              <button type="button" aria-label="Fechar" className="agenda-close" onClick={() => setFormAberto(false)}>×</button>
            </div>
            <div className="agenda-form-grid">
              <label className="agenda-field agenda-span-2">
                Nome do cliente *
                <input required maxLength={120} value={form.cliente_nome} onChange={(e) => setForm({ ...form, cliente_nome: e.target.value })} placeholder="Nome completo" />
              </label>
              <label className="agenda-field">
                Telefone com DDD *
                <input required maxLength={25} value={form.cliente_telefone} onChange={(e) => setForm({ ...form, cliente_telefone: e.target.value })} placeholder="(83) 99999-9999" />
              </label>
              <label className="agenda-field">
                CPF (opcional)
                <input maxLength={20} value={form.cliente_cpf} onChange={(e) => setForm({ ...form, cliente_cpf: e.target.value })} placeholder="000.000.000-00" />
              </label>
              <label className="agenda-field agenda-span-2">
                Data e horário *
                <input type="datetime-local" required value={form.data_hora} onChange={(e) => setForm({ ...form, data_hora: e.target.value })} />
              </label>
              <label className="agenda-field agenda-span-2">
                Observações (opcional)
                <textarea rows={3} maxLength={1500} value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} placeholder="Informações úteis para o atendimento..." />
              </label>
            </div>
            <p className="agenda-automatico">O campo <strong>Agendado por</strong> é preenchido automaticamente com o nome do funcionário logado.</p>
            {erro && <div className="agenda-alert" role="alert">{erro}</div>}
            <div className="agenda-modal-actions">
              <button type="button" className="agenda-secondary" onClick={() => setFormAberto(false)} disabled={salvando}>Voltar</button>
              <button type="submit" className="agenda-primary" disabled={salvando}>{salvando ? "Salvando..." : editandoId === null ? "Criar agendamento" : "Salvar alterações"}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
