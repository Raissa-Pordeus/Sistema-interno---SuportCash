import { useEffect, useState } from "react";
import "./App.css";

type Cliente = {
  id: number;
  nome: string;
  cpf: string;
  rg?: string | null;
  data_nascimento?: string | null;
  beneficio_inss?: string | null;
  telefone?: string | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
};

type FormCliente = {
  nome: string;
  cpf: string;
  rg: string;
  data_nascimento: string;
  beneficio_inss: string;
  telefone: string;
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: string;
};

type Tela = "inicio" | "clientes" | "documentos";

type DocumentoId =
  | "contrato"
  | "recibo"
  | "portabilidade"
  | "acompanhamento";

type DadosPortabilidade = {
  banco_anterior: string;
  contrato_anterior: string;
  parcela_anterior: string;
  total_parcelas_anterior: string;
  parcelas_pagas: string;
  saldo_devedor: string;
  banco_novo: string;
  contrato_novo: string;
  total_parcelas_novo: string;
  parcela_nova: string;
  valor_liberado: string;
  data_prevista: string;
};

type DadosContrato = {
  servicos: string[];
  outros_servicos: string;
  valor_remuneracao: string;
  data_contrato: string;
};

const API_URL = "http://127.0.0.1:8000";

const formularioVazio: FormCliente = {
  nome: "",
  cpf: "",
  rg: "",
  data_nascimento: "",
  beneficio_inss: "",
  telefone: "",
  cep: "",
  logradouro: "",
  numero: "",
  bairro: "",
  cidade: "",
  uf: "",
};

const dadosPortabilidadeVazios: DadosPortabilidade = {
  banco_anterior: "",
  contrato_anterior: "",
  parcela_anterior: "",
  total_parcelas_anterior: "",
  parcelas_pagas: "",
  saldo_devedor: "",
  banco_novo: "",
  contrato_novo: "",
  total_parcelas_novo: "",
  parcela_nova: "",
  valor_liberado: "",
  data_prevista: "",
};

const dadosContratoVazios: DadosContrato = {
  servicos: [],
  outros_servicos: "",
  valor_remuneracao: "",
  data_contrato: new Date().toISOString().slice(0, 10),
};

const servicosContrato = [
  {
    id: "diagnostico_financeiro",
    label: "Diagnóstico financeiro",
  },
  {
    id: "organizacao_financeira",
    label: "Organização financeira",
  },
  {
    id: "analise_emprestimos",
    label: "Análise de empréstimos existentes",
  },
  {
    id: "analise_descontos",
    label: "Análise de descontos e parcelas",
  },
  {
    id: "nova_obrigacao",
    label: "Análise de nova obrigação financeira",
  },
  {
    id: "comparacao_propostas",
    label: "Análise comparativa de propostas",
  },
  {
    id: "orientacao_negociacao",
    label: "Orientação sobre negociação financeira",
  },
  {
    id: "compreensao_banco",
    label: "Auxílio na compreensão de informações fornecidas pelo banco",
  },
  {
    id: "esclarecimentos",
    label: "Solicitação de esclarecimentos",
  },
  {
    id: "cancelamento_servico",
    label: "Cancelamento administrativo de seguro/serviço não reconhecido",
  },
  {
    id: "saldo_devedor",
    label: "Solicitação de saldo devedor",
  },
  {
    id: "boleto_quitacao",
    label: "Solicitação de boleto de quitação",
  },
  {
    id: "boleto_amortizacao",
    label: "Solicitação de boleto de amortização",
  },
  {
    id: "planejamento_amortizacao",
    label: "Planejamento de amortização",
  },
  {
    id: "acompanhamento_amortizacao",
    label: "Acompanhamento de amortização",
  },
  {
    id: "planejamento_quitacao",
    label: "Planejamento de quitação",
  },
  {
    id: "orientacao_portabilidade",
    label: "Orientação sobre portabilidade",
  },
  {
    id: "orientacao_refinanciamento",
    label: "Orientação sobre refinanciamento",
  },
  {
    id: "analise_novas_propostas",
    label: "Análise de novas propostas",
  },
  {
    id: "acompanhamento_contrato",
    label: "Acompanhamento financeiro do contrato",
  },
  {
    id: "acompanhamento_presencial",
    label: "Acompanhamento presencial",
  },
];

function App() {
  const [tela, setTela] = useState<Tela>("inicio");

  const [cpf, setCpf] = useState("");
  const [cliente, setCliente] = useState<Cliente | null>(null);

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [buscaLista, setBuscaLista] = useState("");

  const [mensagem, setMensagem] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [carregandoClientes, setCarregandoClientes] = useState(false);
  const [gerandoDocumentos, setGerandoDocumentos] = useState(false);

  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [modoEdicao, setModoEdicao] = useState(false);

  const [formCliente, setFormCliente] =
    useState<FormCliente>(formularioVazio);

  const [documentosSelecionados, setDocumentosSelecionados] =
    useState<DocumentoId[]>([]);

  const [dadosPortabilidade, setDadosPortabilidade] =
    useState<DadosPortabilidade>(dadosPortabilidadeVazios);

  const [dadosContrato, setDadosContrato] =
    useState<DadosContrato>(dadosContratoVazios);

  function somenteNumeros(valor: string) {
    return valor.replace(/\D/g, "");
  }

  function formatarCpf(valor: string) {
    const numeros = somenteNumeros(valor).slice(0, 11);

    return numeros
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  }

  function formatarTelefone(valor: string) {
    const numeros = somenteNumeros(valor).slice(0, 11);

    if (numeros.length <= 10) {
      return numeros
        .replace(/^(\d{2})(\d)/, "($1) $2")
        .replace(/(\d{4})(\d)/, "$1-$2");
    }

    return numeros
      .replace(/^(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{5})(\d)/, "$1-$2");
  }

  function formatarCep(valor: string) {
    const numeros = somenteNumeros(valor).slice(0, 8);
    return numeros.replace(/(\d{5})(\d)/, "$1-$2");
  }

  function formatarBeneficio(valor: string) {
    return somenteNumeros(valor).slice(0, 10);
  }

  function formatarRg(valor: string) {
    return valor
      .replace(/[^0-9a-zA-Z]/g, "")
      .toUpperCase()
      .slice(0, 14);
  }

  function formatarNome(valor: string) {
    return valor
      .replace(/[^a-zA-ZÀ-ÿ\s'-]/g, "")
      .slice(0, 120);
  }

  function formatarUf(valor: string) {
    return valor
      .replace(/[^a-zA-Z]/g, "")
      .toUpperCase()
      .slice(0, 2);
  }

  function formatarMoeda(valor: string) {
    const numeros = somenteNumeros(valor);

    if (!numeros) return "";

    const numero = Number(numeros) / 100;

    return numero.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function cpfValido(valor: string) {
    const cpfLimpo = somenteNumeros(valor);

    if (cpfLimpo.length !== 11) return false;
    if (/^(\d)\1{10}$/.test(cpfLimpo)) return false;

    let soma = 0;

    for (let i = 0; i < 9; i++) {
      soma += Number(cpfLimpo[i]) * (10 - i);
    }

    let digito1 = (soma * 10) % 11;

    if (digito1 === 10) digito1 = 0;

    if (digito1 !== Number(cpfLimpo[9])) return false;

    soma = 0;

    for (let i = 0; i < 10; i++) {
      soma += Number(cpfLimpo[i]) * (11 - i);
    }

    let digito2 = (soma * 10) % 11;

    if (digito2 === 10) digito2 = 0;

    return digito2 === Number(cpfLimpo[10]);
  }

  async function carregarClientes() {
    setCarregandoClientes(true);

    try {
      const resposta = await fetch(`${API_URL}/clientes`);

      if (!resposta.ok) {
        setMensagem("Não foi possível carregar a lista de clientes.");
        return;
      }

      const dados: Cliente[] = await resposta.json();
      setClientes(dados);
    } catch {
      setMensagem("Não foi possível conectar ao servidor.");
    } finally {
      setCarregandoClientes(false);
    }
  }

  useEffect(() => {
    if (tela === "clientes") {
      carregarClientes();
    }
  }, [tela]);

  function abrirTelaInicio() {
    setTela("inicio");
    setMensagem("");
  }

  function abrirTelaClientes() {
    setTela("clientes");
    setMensagem("");
  }

  function abrirTelaDocumentos() {
    if (!cliente) {
      setMensagem(
        "Primeiro selecione um cliente pela busca ou pela tela Clientes."
      );
      setTela("inicio");
      return;
    }

    setMensagem("");
    setTela("documentos");
  }

  function secaoEmDesenvolvimento(nome: string) {
    setMensagem(`A seção "${nome}" será implementada nas próximas versões.`);
  }

  function abrirNovoCliente() {
    setModoEdicao(false);
    setMensagem("");
    setFormCliente(formularioVazio);
    setMostrarFormulario(true);
  }

  function abrirEdicaoCliente() {
    if (!cliente) return;

    setModoEdicao(true);
    setMensagem("");

    setFormCliente({
      nome: cliente.nome || "",
      cpf: formatarCpf(cliente.cpf || ""),
      rg: cliente.rg || "",
      data_nascimento: cliente.data_nascimento || "",
      beneficio_inss: cliente.beneficio_inss || "",
      telefone: formatarTelefone(cliente.telefone || ""),
      cep: formatarCep(cliente.cep || ""),
      logradouro: cliente.logradouro || "",
      numero: cliente.numero || "",
      bairro: cliente.bairro || "",
      cidade: cliente.cidade || "",
      uf: cliente.uf || "",
    });

    setMostrarFormulario(true);
  }

  function fecharFormulario() {
    setMostrarFormulario(false);
    setModoEdicao(false);
    setMensagem("");
    setFormCliente(formularioVazio);
  }

  async function buscarCliente() {
    const cpfLimpo = somenteNumeros(cpf);

    if (cpfLimpo.length !== 11) {
      setMensagem("O CPF precisa possuir 11 números.");
      setCliente(null);
      return;
    }

    setCarregando(true);
    setMensagem("");
    setCliente(null);

    try {
      const resposta = await fetch(
        `${API_URL}/clientes/cpf/${cpfLimpo}`
      );

      if (resposta.status === 404) {
        setMensagem("Cliente não encontrado.");
        return;
      }

      if (!resposta.ok) {
        setMensagem("Ocorreu um erro ao buscar o cliente.");
        return;
      }

      const dados: Cliente = await resposta.json();
      setCliente(dados);
    } catch {
      setMensagem(
        "Não foi possível conectar ao servidor. Verifique se o backend está ligado."
      );
    } finally {
      setCarregando(false);
    }
  }

  function abrirFicha(item: Cliente) {
    setCliente(item);
    setCpf(formatarCpf(item.cpf));
    setMensagem("");
    setTela("inicio");
  }

  async function salvarCliente() {
    if (!formCliente.nome.trim()) {
      setMensagem("Informe o nome completo do cliente.");
      return;
    }

    const cpfLimpo = somenteNumeros(formCliente.cpf);

    if (cpfLimpo.length !== 11) {
      setMensagem("O CPF precisa possuir exatamente 11 números.");
      return;
    }

    if (!cpfValido(cpfLimpo)) {
      setMensagem("Informe um CPF válido.");
      return;
    }

    const telefoneLimpo = somenteNumeros(formCliente.telefone);

    if (
      telefoneLimpo.length !== 10 &&
      telefoneLimpo.length !== 11
    ) {
      setMensagem(
        "O telefone precisa possuir DDD e 8 ou 9 números."
      );
      return;
    }

    const cepLimpo = somenteNumeros(formCliente.cep);

    if (cepLimpo && cepLimpo.length !== 8) {
      setMensagem("O CEP precisa possuir exatamente 8 números.");
      return;
    }

    if (formCliente.uf.length !== 2) {
      setMensagem("A UF precisa possuir exatamente 2 letras.");
      return;
    }

    const corpo = {
      ...formCliente,
      cpf: cpfLimpo,
      telefone: telefoneLimpo,
      cep: cepLimpo,
      beneficio_inss: somenteNumeros(formCliente.beneficio_inss),
      data_nascimento:
        formCliente.data_nascimento === ""
          ? null
          : formCliente.data_nascimento,
    };

    try {
      let resposta: Response;

      if (modoEdicao && cliente) {
        resposta = await fetch(`${API_URL}/clientes/${cliente.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(corpo),
        });
      } else {
        resposta = await fetch(`${API_URL}/clientes`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(corpo),
        });
      }

      const dados = await resposta.json();

      if (resposta.status === 400 || resposta.status === 422) {
        setMensagem(
          Array.isArray(dados.detail)
            ? "Existem dados inválidos no formulário."
            : dados.detail || "Não foi possível salvar o cliente."
        );
        return;
      }

      if (!resposta.ok) {
        setMensagem(
          modoEdicao
            ? "Não foi possível atualizar o cliente."
            : "Não foi possível cadastrar o cliente."
        );
        return;
      }

      setCliente(dados);
      setCpf(formatarCpf(dados.cpf));

      setMostrarFormulario(false);
      setModoEdicao(false);
      setMensagem("");
      setFormCliente(formularioVazio);

      if (tela === "clientes") {
        await carregarClientes();
      }
    } catch {
      setMensagem("Erro ao conectar com o servidor.");
    }
  }

  function alternarDocumento(documento: DocumentoId) {
    setDocumentosSelecionados((atuais) => {
      if (atuais.includes(documento)) {
        return atuais.filter((item) => item !== documento);
      }

      return [...atuais, documento];
    });
  }

  function alternarServicoContrato(servicoId: string) {
    setDadosContrato((atual) => {
      if (atual.servicos.includes(servicoId)) {
        return {
          ...atual,
          servicos: atual.servicos.filter(
            (item) => item !== servicoId
          ),
        };
      }

      return {
        ...atual,
        servicos: [...atual.servicos, servicoId],
      };
    });
  }

  function selecionarTodosServicosContrato() {
    setDadosContrato((atual) => ({
      ...atual,
      servicos: servicosContrato.map((item) => item.id),
    }));
  }

  function limparServicosContrato() {
    setDadosContrato((atual) => ({
      ...atual,
      servicos: [],
    }));
  }

  async function abrirPdfDaResposta(resposta: Response) {
    const pdfBlob = await resposta.blob();
    const pdfUrl = URL.createObjectURL(pdfBlob);

    window.open(pdfUrl, "_blank");

    setTimeout(() => {
      URL.revokeObjectURL(pdfUrl);
    }, 60000);
  }

  async function gerarContrato() {
    if (!cliente) return false;

    if (!dadosContrato.valor_remuneracao.trim()) {
      setMensagem("Informe o valor da remuneração do contrato.");
      return false;
    }

    if (
      dadosContrato.servicos.length === 0 &&
      !dadosContrato.outros_servicos.trim()
    ) {
      setMensagem(
        "Selecione pelo menos um serviço ou informe um serviço em 'Outros'."
      );
      return false;
    }

    const resposta = await fetch(
      `${API_URL}/documentos/contrato/${cliente.id}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(dadosContrato),
      }
    );

    if (!resposta.ok) {
      let mensagemErro = "Não foi possível gerar o contrato.";

      try {
        const erro = await resposta.json();
        mensagemErro = erro.detail || mensagemErro;
      } catch {
        // resposta sem JSON
      }

      setMensagem(mensagemErro);
      return false;
    }

    await abrirPdfDaResposta(resposta);
    return true;
  }

  async function gerarPortabilidade() {
    if (!cliente) return false;

    const resposta = await fetch(
      `${API_URL}/documentos/portabilidade/${cliente.id}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(dadosPortabilidade),
      }
    );

    if (!resposta.ok) {
      let mensagemErro =
        "Não foi possível gerar o Termo de Portabilidade.";

      try {
        const erro = await resposta.json();
        mensagemErro = erro.detail || mensagemErro;
      } catch {
        // resposta sem JSON
      }

      setMensagem(mensagemErro);
      return false;
    }

    await abrirPdfDaResposta(resposta);
    return true;
  }

  async function continuarGeracao() {
    if (!cliente) {
      setMensagem("Nenhum cliente selecionado.");
      return;
    }

    if (documentosSelecionados.length === 0) {
      setMensagem("Selecione pelo menos um documento.");
      return;
    }

    setGerandoDocumentos(true);
    setMensagem("");

    try {
      let contratoGerado = false;
      let portabilidadeGerada = false;

      if (documentosSelecionados.includes("contrato")) {
        contratoGerado = await gerarContrato();

        if (!contratoGerado) {
          return;
        }
      }

      if (documentosSelecionados.includes("portabilidade")) {
        portabilidadeGerada = await gerarPortabilidade();

        if (!portabilidadeGerada) {
          return;
        }
      }

      const naoImplementados = documentosSelecionados.filter(
        (documento) =>
          documento === "recibo" ||
          documento === "acompanhamento"
      );

      if (naoImplementados.length > 0) {
        const nomes: Record<string, string> = {
          recibo: "Recibo",
          acompanhamento: "Acompanhamento Presencial",
        };

        setMensagem(
          `Os documentos já implementados foram gerados. Ainda falta implementar: ${naoImplementados
            .map((item) => nomes[item])
            .join(", ")}.`
        );
      } else if (contratoGerado || portabilidadeGerada) {
        setMensagem("Documento(s) gerado(s) com sucesso.");
      }
    } catch {
      setMensagem(
        "Não foi possível conectar ao servidor para gerar os documentos."
      );
    } finally {
      setGerandoDocumentos(false);
    }
  }

  const clientesFiltrados = clientes.filter((item) => {
    const busca = buscaLista.trim().toLowerCase();

    if (!busca) return true;

    const nome = item.nome.toLowerCase();
    const cpfCliente = somenteNumeros(item.cpf);
    const buscaNumerica = somenteNumeros(busca);

    return (
      nome.includes(busca) ||
      (buscaNumerica !== "" &&
        cpfCliente.includes(buscaNumerica))
    );
  });

  const titulosTela: Record<Tela, string> = {
    inicio: "Painel de atendimento",
    clientes: "Cadastro de clientes",
    documentos: "Geração de documentos",
  };

  const subtitulosTela: Record<Tela, string> = {
    inicio:
      "Busque clientes, atualize cadastros e gere documentos com agilidade.",
    clientes:
      "Consulte, acompanhe e gerencie a base de clientes da operação.",
    documentos:
      "Selecione os documentos e preencha os dados específicos da operação.",
  };

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="brand-block">
          <div className="brand-logo-shell">
            <img
              src="/logo-suportcash.jpeg"
              alt="Logo SuportCash"
              className="brand-logo"
            />
          </div>

          <div className="brand-texts">
            <h1>SuportCash</h1>
            <span>soluções financeiras & consultoria</span>
          </div>
        </div>

        <nav className="menu">
          <button
            className={`menu-item ${
              tela === "inicio" ? "active" : ""
            }`}
            onClick={abrirTelaInicio}
          >
            Painel
          </button>

          <button
            className={`menu-item ${
              tela === "clientes" ? "active" : ""
            }`}
            onClick={abrirTelaClientes}
          >
            Clientes
          </button>

          <button
            className={`menu-item ${
              tela === "documentos" ? "active" : ""
            }`}
            onClick={abrirTelaDocumentos}
          >
            Documentos
          </button>

          <button
            className="menu-item"
            onClick={() =>
              secaoEmDesenvolvimento("Histórico")
            }
          >
            Histórico
          </button>

          <button
            className="menu-item"
            onClick={() =>
              secaoEmDesenvolvimento("Equipe")
            }
          >
            Equipe
          </button>

          <button
            className="menu-item"
            onClick={() =>
              secaoEmDesenvolvimento("Ajustes")
            }
          >
            Ajustes
          </button>
        </nav>
      </aside>

      <main className="content">
        <header className="topbar">
          <div>
            <span className="topbar-tag">
              SuportCash Interno
            </span>

            <h2>{titulosTela[tela]}</h2>
            <p>{subtitulosTela[tela]}</p>
          </div>

          <div className="user-area">
            <span>Operação ativa</span>
          </div>
        </header>

        {tela === "inicio" && (
          <section className="dashboard">
            <div className="hero-panel">
              <div className="hero-panel-content">
                <span className="hero-kicker">
                  Painel operacional
                </span>

                <h3>
                  Gestão rápida de clientes e documentos
                </h3>

                <p>
                  Centralize buscas, mantenha os cadastros
                  organizados e gere os principais documentos
                  da operação com mais agilidade e padronização.
                </p>
              </div>

              <div className="hero-info-grid">
                <div className="hero-info-card">
                  <span>Cliente em foco</span>

                  <strong>
                    {cliente
                      ? cliente.nome
                      : "Nenhum selecionado"}
                  </strong>

                  <small>
                    {cliente
                      ? formatarCpf(cliente.cpf)
                      : "Busque um cliente para visualizar os dados"}
                  </small>
                </div>

                <div className="hero-info-card">
                  <span>Documentos disponíveis</span>
                  <strong>4 modelos</strong>

                  <small>
                    Contrato, Recibo, Portabilidade e
                    Acompanhamento
                  </small>
                </div>

                <div className="hero-info-card">
                  <span>Status do sistema</span>
                  <strong>Operacional</strong>

                  <small>
                    Frontend e backend prontos para uso interno
                  </small>
                </div>
              </div>
            </div>

            <div className="overview-grid">
              <div className="overview-card overview-card-highlight">
                <span>Cliente selecionado</span>

                <strong>
                  {cliente
                    ? cliente.nome
                    : "Nenhum cliente"}
                </strong>

                <small>
                  {cliente
                    ? formatarCpf(cliente.cpf)
                    : "Busque um CPF para continuar"}
                </small>
              </div>

              <div className="overview-card">
                <span>Clientes em memória</span>
                <strong>{clientes.length}</strong>
                <small>Atualizados ao abrir a tela Clientes</small>
              </div>

              <div className="overview-card">
                <span>Documentos marcados</span>
                <strong>{documentosSelecionados.length}</strong>
                <small>Seleção atual para geração</small>
              </div>
            </div>

            <div className="welcome">
              <div>
                <h3>Busca rápida de clientes</h3>

                <p>
                  Localize um cliente pelo CPF ou inicie um novo cadastro.
                </p>
              </div>

              <button
                className="primary-button"
                onClick={abrirNovoCliente}
              >
                + Novo cliente
              </button>
            </div>

            <div className="search-card">
              <label htmlFor="cpf">
                Buscar cliente por CPF
              </label>

              <div className="search-row">
                <input
                  id="cpf"
                  type="text"
                  inputMode="numeric"
                  value={cpf}
                  placeholder="000.000.000-00"
                  maxLength={14}
                  onChange={(e) =>
                    setCpf(formatarCpf(e.target.value))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      buscarCliente();
                    }
                  }}
                />

                <button
                  className="search-button"
                  onClick={buscarCliente}
                  disabled={carregando}
                >
                  {carregando
                    ? "Buscando..."
                    : "Buscar"}
                </button>
              </div>

              {mensagem && (
                <div className="message">
                  {mensagem}
                </div>
              )}
            </div>

            <div className="clients-card">
              <div className="card-title-row">
                <div>
                  <h3>Ficha rápida do cliente</h3>

                  <p>
                    Resumo dos principais dados para atendimento imediato.
                  </p>
                </div>
              </div>

              {!cliente && !mensagem && (
                <div className="empty-state">
                  Nenhum cliente carregado ainda.
                </div>
              )}

              {cliente && (
                <div className="client-result">
                  <div className="client-main">
                    <div>
                      <span className="client-label">
                        Nome
                      </span>

                      <strong>{cliente.nome}</strong>
                    </div>

                    <div>
                      <span className="client-label">
                        CPF
                      </span>

                      <strong>
                        {formatarCpf(cliente.cpf)}
                      </strong>
                    </div>
                  </div>

                  <div className="client-grid">
                    <div>
                      <span>RG / CIN</span>
                      <strong>{cliente.rg || "-"}</strong>
                    </div>

                    <div>
                      <span>Benefício INSS</span>

                      <strong>
                        {cliente.beneficio_inss || "-"}
                      </strong>
                    </div>

                    <div>
                      <span>Telefone</span>

                      <strong>
                        {cliente.telefone
                          ? formatarTelefone(
                              cliente.telefone
                            )
                          : "-"}
                      </strong>
                    </div>

                    <div>
                      <span>Cidade</span>

                      <strong>
                        {cliente.cidade
                          ? `${cliente.cidade}${
                              cliente.uf
                                ? ` - ${cliente.uf}`
                                : ""
                            }`
                          : "-"}
                      </strong>
                    </div>
                  </div>

                  <div className="client-actions">
                    <button
                      className="secondary-button"
                      onClick={abrirEdicaoCliente}
                    >
                      Editar cliente
                    </button>

                    <button
                      className="primary-button"
                      onClick={abrirTelaDocumentos}
                    >
                      Gerar documentos
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {tela === "clientes" && (
          <section className="dashboard">
            <div className="welcome">
              <div>
                <h3>Base de clientes</h3>

                <p>
                  Consulte, filtre e acesse rapidamente o cadastro desejado.
                </p>
              </div>

              <button
                className="primary-button"
                onClick={abrirNovoCliente}
              >
                + Novo cliente
              </button>
            </div>

            <div className="search-card">
              <label>
                Buscar por nome ou CPF
              </label>

              <div className="search-row">
                <input
                  type="text"
                  placeholder="Digite o nome ou CPF..."
                  value={buscaLista}
                  onChange={(e) =>
                    setBuscaLista(e.target.value)
                  }
                />
              </div>

              {mensagem && (
                <div className="message">
                  {mensagem}
                </div>
              )}
            </div>

            <div className="clients-card">
              <div className="clients-list-header">
                <div>
                  <h3>Clientes cadastrados</h3>

                  <span>
                    {clientesFiltrados.length} cliente
                    {clientesFiltrados.length !== 1
                      ? "s"
                      : ""}
                  </span>
                </div>

                <button
                  className="secondary-button"
                  onClick={carregarClientes}
                >
                  Atualizar
                </button>
              </div>

              {carregandoClientes ? (
                <div className="empty-state">
                  Carregando clientes...
                </div>
              ) : clientesFiltrados.length === 0 ? (
                <div className="empty-state">
                  Nenhum cliente encontrado.
                </div>
              ) : (
                <div className="table-wrapper">
                  <table className="clients-table">
                    <thead>
                      <tr>
                        <th>Nome</th>
                        <th>CPF</th>
                        <th>Telefone</th>
                        <th>Cidade</th>
                        <th></th>
                      </tr>
                    </thead>

                    <tbody>
                      {clientesFiltrados.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.nome}</strong>
                          </td>

                          <td>
                            {formatarCpf(item.cpf)}
                          </td>

                          <td>
                            {item.telefone
                              ? formatarTelefone(
                                  item.telefone
                                )
                              : "-"}
                          </td>

                          <td>
                            {item.cidade
                              ? `${item.cidade}${
                                  item.uf
                                    ? ` - ${item.uf}`
                                    : ""
                                }`
                              : "-"}
                          </td>

                          <td className="table-action">
                            <button
                              className="small-button"
                              onClick={() =>
                                abrirFicha(item)
                              }
                            >
                              Abrir ficha
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {tela === "documentos" && cliente && (
          <section className="dashboard">
            <div className="documents-header">
              <button
                className="back-button"
                onClick={abrirTelaInicio}
              >
                ← Voltar ao painel
              </button>

              <h3>Geração de documentos</h3>

              <p>
                Selecione um ou mais documentos e preencha
                os dados específicos da operação.
              </p>
            </div>

            <div className="selected-client-card">
              <div>
                <span>Cliente selecionado</span>
                <strong>{cliente.nome}</strong>
              </div>

              <div>
                <span>CPF</span>
                <strong>
                  {formatarCpf(cliente.cpf)}
                </strong>
              </div>

              <button
                className="secondary-button"
                onClick={abrirTelaClientes}
              >
                Trocar cliente
              </button>
            </div>

            <div className="documents-section">
              <h3>Documentos disponíveis</h3>

              <div className="document-grid">
                <button
                  className={`document-card ${
                    documentosSelecionados.includes(
                      "contrato"
                    )
                      ? "selected"
                      : ""
                  }`}
                  onClick={() =>
                    alternarDocumento("contrato")
                  }
                >
                  <div className="document-check">
                    {documentosSelecionados.includes(
                      "contrato"
                    )
                      ? "✓"
                      : ""}
                  </div>

                  <h4>
                    Contrato de Prestação de Serviços
                  </h4>

                  <p>
                    Contrato de consultoria administrativa
                    e financeira.
                  </p>
                </button>

                <button
                  className={`document-card ${
                    documentosSelecionados.includes(
                      "recibo"
                    )
                      ? "selected"
                      : ""
                  }`}
                  onClick={() =>
                    alternarDocumento("recibo")
                  }
                >
                  <div className="document-check">
                    {documentosSelecionados.includes(
                      "recibo"
                    )
                      ? "✓"
                      : ""}
                  </div>

                  <h4>Recibo</h4>

                  <p>
                    Recibo de prestação de serviços de consultoria financeira.
                  </p>
                </button>

                <button
                  className={`document-card ${
                    documentosSelecionados.includes(
                      "portabilidade"
                    )
                      ? "selected"
                      : ""
                  }`}
                  onClick={() =>
                    alternarDocumento(
                      "portabilidade"
                    )
                  }
                >
                  <div className="document-check">
                    {documentosSelecionados.includes(
                      "portabilidade"
                    )
                      ? "✓"
                      : ""}
                  </div>

                  <h4>
                    Termo de Portabilidade
                  </h4>

                  <p>
                    Termo de ciência de portabilidade com refinanciamento.
                  </p>
                </button>

                <button
                  className={`document-card ${
                    documentosSelecionados.includes(
                      "acompanhamento"
                    )
                      ? "selected"
                      : ""
                  }`}
                  onClick={() =>
                    alternarDocumento(
                      "acompanhamento"
                    )
                  }
                >
                  <div className="document-check">
                    {documentosSelecionados.includes(
                      "acompanhamento"
                    )
                      ? "✓"
                      : ""}
                  </div>

                  <h4>
                    Acompanhamento Presencial
                  </h4>

                  <p>
                    Termo de autorização para acompanhamento por preposto.
                  </p>
                </button>
              </div>
            </div>

            {documentosSelecionados.includes(
              "contrato"
            ) && (
              <div className="operation-card">
                <div className="operation-title">
                  <h3>
                    Dados do Contrato de Prestação de Serviços
                  </h3>

                  <p>
                    Selecione os serviços contratados e informe
                    os dados financeiros do contrato.
                  </p>
                </div>

                <h4 className="form-section-title">
                  Serviços contratados
                </h4>

                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                    marginBottom: "18px",
                  }}
                >
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={
                      selecionarTodosServicosContrato
                    }
                  >
                    Selecionar todos
                  </button>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={limparServicosContrato}
                  >
                    Limpar seleção
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(2, minmax(0, 1fr))",
                    gap: "10px 18px",
                  }}
                >
                  {servicosContrato.map(
                    (servico) => (
                      <label
                        key={servico.id}
                        style={{
                          display: "flex",
                          gap: "9px",
                          alignItems: "flex-start",
                          padding: "10px 12px",
                          border:
                            "1px solid rgba(197, 168, 90, 0.20)",
                          borderRadius: "10px",
                          background:
                            dadosContrato.servicos.includes(
                              servico.id
                            )
                              ? "rgba(197, 168, 90, 0.09)"
                              : "#fff",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={dadosContrato.servicos.includes(
                            servico.id
                          )}
                          onChange={() =>
                            alternarServicoContrato(
                              servico.id
                            )
                          }
                        />

                        <span>
                          {servico.label}
                        </span>
                      </label>
                    )
                  )}
                </div>

                <h4 className="form-section-title">
                  Informações adicionais
                </h4>

                <div className="form-grid">
                  <div className="form-group full">
                    <label>
                      Outros serviços
                    </label>

                    <input
                      placeholder="Opcional"
                      value={
                        dadosContrato.outros_servicos
                      }
                      onChange={(e) =>
                        setDadosContrato({
                          ...dadosContrato,
                          outros_servicos:
                            e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Valor da remuneração
                    </label>

                    <input
                      placeholder="R$ 0,00"
                      value={
                        dadosContrato.valor_remuneracao
                      }
                      onChange={(e) =>
                        setDadosContrato({
                          ...dadosContrato,
                          valor_remuneracao:
                            formatarMoeda(
                              e.target.value
                            ),
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Data do contrato
                    </label>

                    <input
                      type="date"
                      value={
                        dadosContrato.data_contrato
                      }
                      onChange={(e) =>
                        setDadosContrato({
                          ...dadosContrato,
                          data_contrato:
                            e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {documentosSelecionados.includes(
              "portabilidade"
            ) && (
              <div className="operation-card">
                <div className="operation-title">
                  <h3>
                    Dados da Portabilidade
                  </h3>

                  <p>
                    Preencha as informações específicas da operação.
                  </p>
                </div>

                <h4 className="form-section-title">
                  Contrato anterior
                </h4>

                <div className="form-grid">
                  <div className="form-group">
                    <label>Banco anterior</label>

                    <input
                      value={
                        dadosPortabilidade.banco_anterior
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          banco_anterior:
                            e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Número do contrato anterior
                    </label>

                    <input
                      value={
                        dadosPortabilidade.contrato_anterior
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          contrato_anterior:
                            e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Valor da parcela
                    </label>

                    <input
                      placeholder="R$ 0,00"
                      value={
                        dadosPortabilidade.parcela_anterior
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          parcela_anterior:
                            formatarMoeda(
                              e.target.value
                            ),
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Total de parcelas
                    </label>

                    <input
                      inputMode="numeric"
                      value={
                        dadosPortabilidade.total_parcelas_anterior
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          total_parcelas_anterior:
                            somenteNumeros(
                              e.target.value
                            ).slice(0, 3),
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Parcelas já pagas
                    </label>

                    <input
                      inputMode="numeric"
                      value={
                        dadosPortabilidade.parcelas_pagas
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          parcelas_pagas:
                            somenteNumeros(
                              e.target.value
                            ).slice(0, 3),
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Saldo devedor
                    </label>

                    <input
                      placeholder="R$ 0,00"
                      value={
                        dadosPortabilidade.saldo_devedor
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          saldo_devedor:
                            formatarMoeda(
                              e.target.value
                            ),
                        })
                      }
                    />
                  </div>
                </div>

                <h4 className="form-section-title">
                  Novo contrato
                </h4>

                <div className="form-grid">
                  <div className="form-group">
                    <label>
                      Novo banco / instituição
                    </label>

                    <input
                      value={
                        dadosPortabilidade.banco_novo
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          banco_novo:
                            e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Número do novo contrato
                    </label>

                    <input
                      value={
                        dadosPortabilidade.contrato_novo
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          contrato_novo:
                            e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Total de parcelas
                    </label>

                    <input
                      inputMode="numeric"
                      value={
                        dadosPortabilidade.total_parcelas_novo
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          total_parcelas_novo:
                            somenteNumeros(
                              e.target.value
                            ).slice(0, 3),
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Nova parcela
                    </label>

                    <input
                      placeholder="R$ 0,00"
                      value={
                        dadosPortabilidade.parcela_nova
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          parcela_nova:
                            formatarMoeda(
                              e.target.value
                            ),
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Valor liberado
                    </label>

                    <input
                      placeholder="R$ 0,00"
                      value={
                        dadosPortabilidade.valor_liberado
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          valor_liberado:
                            formatarMoeda(
                              e.target.value
                            ),
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Data estimada de finalização
                    </label>

                    <input
                      type="date"
                      value={
                        dadosPortabilidade.data_prevista
                      }
                      onChange={(e) =>
                        setDadosPortabilidade({
                          ...dadosPortabilidade,
                          data_prevista:
                            e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {mensagem && (
              <div className="message document-message">
                {mensagem}
              </div>
            )}

            <div className="generation-actions">
              <button
                className="secondary-button"
                onClick={abrirTelaInicio}
                disabled={gerandoDocumentos}
              >
                Cancelar
              </button>

              <button
                className="primary-button"
                onClick={continuarGeracao}
                disabled={gerandoDocumentos}
              >
                {gerandoDocumentos
                  ? "Gerando..."
                  : "Gerar documentos"}
              </button>
            </div>
          </section>
        )}
      </main>

      {mostrarFormulario && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <div>
                <h3>
                  {modoEdicao
                    ? "Editar cliente"
                    : "Novo cliente"}
                </h3>

                <p>
                  {modoEdicao
                    ? "Atualize os dados do cliente."
                    : "Preencha os dados abaixo para realizar o cadastro."}
                </p>
              </div>

              <button
                className="close-button"
                onClick={fecharFormulario}
              >
                ×
              </button>
            </div>

            {mensagem && (
              <div className="message modal-message">
                {mensagem}
              </div>
            )}

            <div className="form-grid">
              <div className="form-group full">
                <label>
                  Nome completo
                </label>

                <input
                  value={
                    formCliente.nome
                  }
                  maxLength={120}
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      nome: formatarNome(
                        e.target.value
                      ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>CPF</label>

                <input
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  maxLength={14}
                  value={
                    formCliente.cpf
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      cpf: formatarCpf(
                        e.target.value
                      ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>RG / CIN</label>

                <input
                  maxLength={14}
                  value={
                    formCliente.rg
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      rg: formatarRg(
                        e.target.value
                      ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>
                  Data de nascimento
                </label>

                <input
                  type="date"
                  value={
                    formCliente.data_nascimento
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      data_nascimento:
                        e.target.value,
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>
                  Benefício INSS
                </label>

                <input
                  inputMode="numeric"
                  maxLength={10}
                  value={
                    formCliente.beneficio_inss
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      beneficio_inss:
                        formatarBeneficio(
                          e.target.value
                        ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>
                  Telefone / WhatsApp
                </label>

                <input
                  inputMode="numeric"
                  placeholder="(83) 99999-9999"
                  maxLength={15}
                  value={
                    formCliente.telefone
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      telefone:
                        formatarTelefone(
                          e.target.value
                        ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>CEP</label>

                <input
                  inputMode="numeric"
                  placeholder="00000-000"
                  maxLength={9}
                  value={
                    formCliente.cep
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      cep: formatarCep(
                        e.target.value
                      ),
                    })
                  }
                />
              </div>

              <div className="form-group full">
                <label>
                  Logradouro
                </label>

                <input
                  maxLength={150}
                  value={
                    formCliente.logradouro
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      logradouro:
                        e.target.value.slice(
                          0,
                          150
                        ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>Número</label>

                <input
                  maxLength={10}
                  value={
                    formCliente.numero
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      numero:
                        e.target.value.slice(
                          0,
                          10
                        ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>Bairro</label>

                <input
                  maxLength={80}
                  value={
                    formCliente.bairro
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      bairro:
                        e.target.value.slice(
                          0,
                          80
                        ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>Cidade</label>

                <input
                  maxLength={80}
                  value={
                    formCliente.cidade
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      cidade:
                        e.target.value
                          .replace(
                            /[^a-zA-ZÀ-ÿ\s'-]/g,
                            ""
                          )
                          .slice(
                            0,
                            80
                          ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>UF</label>

                <input
                  placeholder="PB"
                  maxLength={2}
                  value={
                    formCliente.uf
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      uf: formatarUf(
                        e.target.value
                      ),
                    })
                  }
                />
              </div>
            </div>

            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={fecharFormulario}
              >
                Cancelar
              </button>

              <button
                className="primary-button"
                onClick={salvarCliente}
              >
                {modoEdicao
                  ? "Salvar alterações"
                  : "Salvar cliente"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;