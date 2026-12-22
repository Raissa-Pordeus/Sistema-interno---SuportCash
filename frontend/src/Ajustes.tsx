import { useEffect, useState, type FormEvent } from "react";
import "./Ajustes.css";

type DadosEmpresa = {
  nome_fantasia: string;
  razao_social: string;
  cnpj: string;
  telefone: string;
  email: string;
  cep: string;
  endereco: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: string;
  horario_atendimento: string;
  observacoes_internas: string;
};

type RespostaEmpresa = DadosEmpresa & {
  atualizado_em: string | null;
  atualizado_por: string | null;
};

type Props = {
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
};

const API_URL = "http://localhost:8000";

const vazio: DadosEmpresa = {
  nome_fantasia: "SuportCash",
  razao_social: "",
  cnpj: "",
  telefone: "",
  email: "",
  cep: "",
  endereco: "",
  numero: "",
  bairro: "",
  cidade: "",
  uf: "",
  horario_atendimento: "",
  observacoes_internas: "",
};

function apenasDigitos(valor: string, limite: number) {
  return valor.replace(/\D/g, "").slice(0, limite);
}

function formatarCnpj(valor: string) {
  const n = apenasDigitos(valor, 14);
  if (n.length <= 2) return n;
  if (n.length <= 5) return `${n.slice(0, 2)}.${n.slice(2)}`;
  if (n.length <= 8) return `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5)}`;
  if (n.length <= 12) return `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5, 8)}/${n.slice(8)}`;
  return `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5, 8)}/${n.slice(8, 12)}-${n.slice(12)}`;
}

function formatarTelefone(valor: string) {
  const n = apenasDigitos(valor, 11);
  if (!n) return "";
  if (n.length <= 2) return `(${n}`;
  const fixo = n.length <= 10;
  if (n.length <= (fixo ? 6 : 7)) return `(${n.slice(0, 2)}) ${n.slice(2)}`;
  const corte = fixo ? 6 : 7;
  return `(${n.slice(0, 2)}) ${n.slice(2, corte)}-${n.slice(corte)}`;
}

function formatarCep(valor: string) {
  const n = apenasDigitos(valor, 8);
  return n.length > 5 ? `${n.slice(0, 5)}-${n.slice(5)}` : n;
}

function mensagemErro(dados: unknown, fallback: string) {
  if (dados && typeof dados === "object" && "detail" in dados) {
    const detalhe = (dados as { detail?: unknown }).detail;
    if (typeof detalhe === "string") return detalhe;
    if (Array.isArray(detalhe) && detalhe.length > 0) {
      const primeiro = detalhe[0] as { msg?: string };
      if (typeof primeiro.msg === "string") return primeiro.msg.replace("Value error, ", "");
    }
  }
  return fallback;
}

function dataHoraBr(valor: string | null) {
  if (!valor) return "Ainda não atualizado";
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? valor : data.toLocaleString("pt-BR");
}

export default function Ajustes({ apiFetch }: Props) {
  const [dados, setDados] = useState<DadosEmpresa>({ ...vazio });
  const [ultimoSalvo, setUltimoSalvo] = useState<DadosEmpresa>({ ...vazio });
  const [atualizadoEm, setAtualizadoEm] = useState<string | null>(null);
  const [atualizadoPor, setAtualizadoPor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  async function carregar() {
    setCarregando(true);
    setErro("");
    try {
      const resposta = await apiFetch(`${API_URL}/ajustes`);
      if (!resposta.ok) {
        setErro(mensagemErro(await resposta.json().catch(() => null), "Não foi possível carregar as configurações."));
        return;
      }
      const configuracao: RespostaEmpresa = await resposta.json();
      const valores: DadosEmpresa = {
        nome_fantasia: configuracao.nome_fantasia,
        razao_social: configuracao.razao_social,
        cnpj: formatarCnpj(configuracao.cnpj),
        telefone: formatarTelefone(configuracao.telefone),
        email: configuracao.email,
        cep: formatarCep(configuracao.cep),
        endereco: configuracao.endereco,
        numero: configuracao.numero,
        bairro: configuracao.bairro,
        cidade: configuracao.cidade,
        uf: configuracao.uf,
        horario_atendimento: configuracao.horario_atendimento,
        observacoes_internas: configuracao.observacoes_internas,
      };
      setDados(valores);
      setUltimoSalvo(valores);
      setAtualizadoEm(configuracao.atualizado_em);
      setAtualizadoPor(configuracao.atualizado_por);
    } catch {
      setErro("Não foi possível conectar ao backend para carregar as configurações.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void carregar();
    // A aba é montada novamente ao entrar em Ajustes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function alterar(campo: keyof DadosEmpresa, valor: string) {
    setDados((atual) => ({ ...atual, [campo]: valor }));
    setSucesso("");
  }

  function desfazer() {
    setDados({ ...ultimoSalvo });
    setErro("");
    setSucesso("Alterações não salvas descartadas.");
  }

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    if (dados.nome_fantasia.trim().length < 2) {
      setErro("O nome fantasia precisa ter pelo menos 2 caracteres.");
      return;
    }
    const cnpj = apenasDigitos(dados.cnpj, 14);
    if (cnpj && cnpj.length !== 14) {
      setErro("O CNPJ precisa ter 14 dígitos ou ficar vazio.");
      return;
    }
    const telefone = apenasDigitos(dados.telefone, 11);
    if (telefone && ![10, 11].includes(telefone.length)) {
      setErro("O telefone deve ter DDD e 10 ou 11 dígitos.");
      return;
    }
    const cep = apenasDigitos(dados.cep, 8);
    if (cep && cep.length !== 8) {
      setErro("O CEP precisa ter 8 dígitos ou ficar vazio.");
      return;
    }

    setSalvando(true);
    setErro("");
    setSucesso("");
    try {
      const resposta = await apiFetch(`${API_URL}/ajustes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...dados,
          nome_fantasia: dados.nome_fantasia.trim(),
          cnpj,
          telefone,
          cep,
          uf: dados.uf.toUpperCase(),
        }),
      });
      if (!resposta.ok) {
        setErro(mensagemErro(await resposta.json().catch(() => null), "Não foi possível salvar as configurações."));
        return;
      }
      const configuracao: RespostaEmpresa = await resposta.json();
      const valores: DadosEmpresa = {
        ...dados,
        nome_fantasia: configuracao.nome_fantasia,
        razao_social: configuracao.razao_social,
        cnpj: formatarCnpj(configuracao.cnpj),
        telefone: formatarTelefone(configuracao.telefone),
        email: configuracao.email,
        cep: formatarCep(configuracao.cep),
        endereco: configuracao.endereco,
        numero: configuracao.numero,
        bairro: configuracao.bairro,
        cidade: configuracao.cidade,
        uf: configuracao.uf,
        horario_atendimento: configuracao.horario_atendimento,
        observacoes_internas: configuracao.observacoes_internas,
      };
      setDados(valores);
      setUltimoSalvo(valores);
      setAtualizadoEm(configuracao.atualizado_em);
      setAtualizadoPor(configuracao.atualizado_por);
      setSucesso("Configurações salvas com sucesso!");
    } catch {
      setErro("Não foi possível conectar ao backend para salvar as configurações.");
    } finally {
      setSalvando(false);
    }
  }

  const mudou = JSON.stringify(dados) !== JSON.stringify(ultimoSalvo);

  return (
    <section className="ajustes-page">
      <div className="ajustes-heading">
        <div>
          <span className="ajustes-kicker">ADMINISTRAÇÃO</span>
          <h3>Configurações da SuportCash</h3>
          <p>Gerencie os dados institucionais da empresa e consulte as orientações de segurança.</p>
        </div>
        <span className="ajustes-admin-chip">Acesso de administrador</span>
      </div>

      {erro && <div className="ajustes-alert ajustes-alert-erro" role="alert">{erro}</div>}
      {sucesso && <div className="ajustes-alert ajustes-alert-sucesso" role="status">{sucesso}</div>}

      {carregando ? (
        <div className="ajustes-card ajustes-loading">Carregando configurações...</div>
      ) : (
        <form onSubmit={salvar} className="ajustes-form">
          <div className="ajustes-layout">
            <div className="ajustes-left">
              <section className="ajustes-card">
                <div className="ajustes-section-header">
                  <div className="ajustes-section-symbol">01</div>
                  <div>
                    <h4>Dados da empresa</h4>
                    <p>Identificação e contato institucional.</p>
                  </div>
                </div>
                <div className="ajustes-grid">
                  <label className="ajustes-field ajustes-span-2">
                    Nome fantasia <strong>*</strong>
                    <input required maxLength={120} value={dados.nome_fantasia} onChange={(e) => alterar("nome_fantasia", e.target.value)} placeholder="SuportCash" />
                  </label>
                  <label className="ajustes-field ajustes-span-2">
                    Razão social
                    <input maxLength={160} value={dados.razao_social} onChange={(e) => alterar("razao_social", e.target.value)} placeholder="Razão social da empresa" />
                  </label>
                  <label className="ajustes-field">
                    CNPJ (opcional)
                    <input inputMode="numeric" maxLength={18} value={dados.cnpj} onChange={(e) => alterar("cnpj", formatarCnpj(e.target.value))} placeholder="00.000.000/0000-00" />
                  </label>
                  <label className="ajustes-field">
                    Telefone de contato
                    <input inputMode="tel" maxLength={15} value={dados.telefone} onChange={(e) => alterar("telefone", formatarTelefone(e.target.value))} placeholder="(83) 99999-9999" />
                  </label>
                  <label className="ajustes-field ajustes-span-2">
                    E-mail institucional
                    <input type="email" maxLength={150} value={dados.email} onChange={(e) => alterar("email", e.target.value)} placeholder="contato@empresa.com.br" />
                  </label>
                </div>
              </section>

              <section className="ajustes-card">
                <div className="ajustes-section-header">
                  <div className="ajustes-section-symbol">02</div>
                  <div>
                    <h4>Localização e atendimento</h4>
                    <p>Informações úteis para a rotina da consultoria.</p>
                  </div>
                </div>
                <div className="ajustes-grid">
                  <label className="ajustes-field">
                    CEP
                    <input inputMode="numeric" maxLength={9} value={dados.cep} onChange={(e) => alterar("cep", formatarCep(e.target.value))} placeholder="00000-000" />
                  </label>
                  <label className="ajustes-field ajustes-span-2">
                    Endereço
                    <input maxLength={180} value={dados.endereco} onChange={(e) => alterar("endereco", e.target.value)} placeholder="Rua ou avenida" />
                  </label>
                  <label className="ajustes-field">
                    Número
                    <input maxLength={15} value={dados.numero} onChange={(e) => alterar("numero", e.target.value)} placeholder="Número ou S/N" />
                  </label>
                  <label className="ajustes-field">
                    Bairro
                    <input maxLength={100} value={dados.bairro} onChange={(e) => alterar("bairro", e.target.value)} placeholder="Bairro" />
                  </label>
                  <label className="ajustes-field">
                    Cidade
                    <input maxLength={100} value={dados.cidade} onChange={(e) => alterar("cidade", e.target.value)} placeholder="Cidade" />
                  </label>
                  <label className="ajustes-field">
                    UF
                    <select value={dados.uf} onChange={(e) => alterar("uf", e.target.value)}>
                      <option value="">Selecione</option>
                      {"AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ").map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                    </select>
                  </label>
                  <label className="ajustes-field ajustes-span-2">
                    Horário de atendimento (informativo)
                    <input maxLength={120} value={dados.horario_atendimento} onChange={(e) => alterar("horario_atendimento", e.target.value)} placeholder="Segunda a sexta, das 8h às 18h" />
                  </label>
                  <label className="ajustes-field ajustes-span-2">
                    Orientações internas (opcional)
                    <textarea maxLength={1000} rows={4} value={dados.observacoes_internas} onChange={(e) => alterar("observacoes_internas", e.target.value)} placeholder="Recados e orientações para a administração..." />
                    <small>{dados.observacoes_internas.length}/1000 caracteres</small>
                  </label>
                </div>
              </section>
            </div>

            <aside className="ajustes-right">
              <section className="ajustes-card ajustes-side-card">
                <h4>Visão geral</h4>
                <div className="ajustes-company-name">{dados.nome_fantasia || "SuportCash"}</div>
                <div className="ajustes-overview-line"><span>Última alteração</span><strong>{dataHoraBr(atualizadoEm)}</strong></div>
                <div className="ajustes-overview-line"><span>Alterado por</span><strong>{atualizadoPor || "Não registrado"}</strong></div>
                <div className="ajustes-overview-line"><span>Banco de dados</span><strong>SQLite</strong></div>
              </section>
              <section className="ajustes-card ajustes-side-card">
                <h4>Segurança e acesso</h4>
                <p>Somente administradores podem visualizar ou alterar esta área.</p>
                <ul>
                  <li>Usuários e níveis de acesso: aba <strong>Equipe</strong>.</li>
                  <li>O login é protegido por senha e sessão autenticada.</li>
                  <li>Faça cópias de segurança periódicas do banco e dos arquivos gerados.</li>
                </ul>
              </section>
              <section className="ajustes-note">
                <strong>Importante</strong>
                <p>Estes dados ficam salvos no sistema. Nesta versão, não alteram automaticamente o conteúdo dos PDFs, a logo ou os horários permitidos para agendamento.</p>
              </section>
            </aside>
          </div>

          <div className="ajustes-actions">
            {mudou && <span className="ajustes-unsaved">Você tem alterações não salvas</span>}
            <button type="button" className="ajustes-cancel" disabled={!mudou || salvando} onClick={desfazer}>Desfazer alterações</button>
            <button type="submit" className="ajustes-save" disabled={!mudou || salvando}>
              {salvando ? "Salvando..." : "Salvar alterações"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
