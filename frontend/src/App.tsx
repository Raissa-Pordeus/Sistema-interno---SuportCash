import { useEffect, useState, type FormEvent } from "react";
import "./App.css";
import Agendamentos from "./Agendamentos";
import ContratosAssinados from "./ContratosAssinados";
import Ajustes from "./Ajustes";
import MinhaConta from "./MinhaConta";
import Digitacao from "./Digitacao";
import Painel from "./Painel";
import GestaoContratos from "./GestaoContratos";
import DocumentosAssinados from "./DocumentosAssinados";
import { API_URL } from "./config";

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
  possui_representante_legal?: boolean;
  representante_nome?: string | null;
  representante_cpf?: string | null;
  representante_telefone?: string | null;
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
  possui_representante_legal: boolean;
  representante_nome: string;
  representante_cpf: string;
  representante_telefone: string;
};

type HistoricoItem = {
  id: number;
  cliente_id: number;
  cliente_nome: string;
  cliente_cpf: string;
  documentos: string;
  tipo_arquivo: string;
  nome_arquivo: string;
  data_geracao: string;
};

type PerfilUsuario = {
  id: number;
  nome: string;
  usuario: string;
  cargo?: string | null;
  nivel_acesso: "administrador" | "consultor" | "telemarketing" | "digitador";
  ativo: boolean;
  troca_obrigatoria: boolean;
};

type LoginResponse = {
  usuario: PerfilUsuario;
  csrf_token: string;
};

type UsuarioEquipe = {
  id: number;
  nome: string;
  usuario: string;
  cargo?: string | null;
  nivel_acesso: "administrador" | "consultor" | "telemarketing" | "digitador";
  ativo: boolean;
  data_criacao: string;
  troca_obrigatoria: boolean;
};

type FormEquipe = {
  nome: string;
  usuario: string;
  senha: string;
  confirmar_senha: string;
  cargo: string;
  nivel_acesso: "administrador" | "consultor" | "telemarketing" | "digitador";
};

type Tela =
  | "inicio"
  | "busca_cliente"
  | "clientes"
  | "documentos"
  | "historico"
  | "equipe"
  | "agendamentos"
  | "digitacao"
  | "contratos"
  | "documentos_assinados"
  | "ajustes"
  | "minha_conta";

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

type DadosRecibo = {
  servicos: string[];
  outros_servicos: string;
  valor_recebido: string;
  valor_extenso: string;
  forma_pagamento: "dinheiro" | "pix" | "";
  data_pagamento: string;
  identificacao_pix: string;
};

type DadosAcompanhamento = {
  nome_preposto: string;
  cpf_preposto: string;
  rg_preposto: string;
  cargo_preposto: string;
  orgao_instituicao: string;
  local: string;
  data_diligencia: string;
  horario: string;
  finalidade: string;
  vigencia: "diligencia" | "12_meses" | "";
  data_documento: string;
};

const hojeIso =
  new Date()
    .toISOString()
    .slice(0, 10);

const formularioEquipeVazio: FormEquipe = {
  nome: "",
  usuario: "",
  senha: "",
  confirmar_senha: "",
  cargo: "",
  nivel_acesso: "consultor",
};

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
  possui_representante_legal: false,
  representante_nome: "",
  representante_cpf: "",
  representante_telefone: "",
};

const dadosPortabilidadeVazios:
  DadosPortabilidade = {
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

const dadosContratoVazios:
  DadosContrato = {
  servicos: [],
  outros_servicos: "",
  valor_remuneracao: "",
  data_contrato:
    hojeIso,
};

const dadosReciboVazios:
  DadosRecibo = {
  servicos: [],
  outros_servicos: "",
  valor_recebido: "",
  valor_extenso: "",
  forma_pagamento: "",
  data_pagamento:
    hojeIso,
  identificacao_pix: "",
};

const dadosAcompanhamentoVazios:
  DadosAcompanhamento = {
  nome_preposto: "",
  cpf_preposto: "",
  rg_preposto: "",
  cargo_preposto: "",
  orgao_instituicao: "",
  local: "",
  data_diligencia: hojeIso,
  horario: "",
  finalidade: "",
  vigencia: "",
  data_documento: hojeIso,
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
    label:
      "Auxílio na compreensão de informações fornecidas pelo banco",
  },
  {
    id: "esclarecimentos",
    label: "Solicitação de esclarecimentos",
  },
  {
    id: "cancelamento_servico",
    label:
      "Cancelamento administrativo de seguro/serviço não reconhecido",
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
  const [tela, setTela] =
    useState<Tela>("inicio");
  const [operacoesAbertas, setOperacoesAbertas] = useState(true);

  const [usuarioLogado, setUsuarioLogado] = useState<PerfilUsuario | null>(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [verificandoSessao, setVerificandoSessao] = useState(true);
  const [loginUsuario, setLoginUsuario] = useState("");
  const [loginSenha, setLoginSenha] = useState("");
  const [loginErro, setLoginErro] = useState("");
  const [entrando, setEntrando] = useState(false);

  const administrador = usuarioLogado?.nivel_acesso === "administrador";
  const podeEditar = administrador || usuarioLogado?.nivel_acesso === "consultor";
  const podeVerAgendamentos = administrador || usuarioLogado?.nivel_acesso === "consultor" ||
    usuarioLogado?.nivel_acesso === "telemarketing";
  const podeVerDigitacao = administrador || usuarioLogado?.nivel_acesso === "consultor" || usuarioLogado?.nivel_acesso === "digitador";
  const podeVerContratos = podeVerDigitacao;
  const podeVerDocumentosAssinados = podeVerDigitacao;
  const podeGerenciarDigitacao = administrador || usuarioLogado?.nivel_acesso === "digitador";
  const podeAgendar = administrador || usuarioLogado?.nivel_acesso === "telemarketing";
  // Consultores atualizam a situação, mas não criam nem editam agendamentos.
  const podeAlterarStatusAgendamento = administrador ||
    usuarioLogado?.nivel_acesso === "telemarketing" ||
    usuarioLogado?.nivel_acesso === "consultor";
  const podeVerHistorico = administrador || usuarioLogado?.nivel_acesso === "consultor";

  useEffect(() => {
    if (["busca_cliente", "digitacao", "contratos", "documentos_assinados", "documentos", "historico"].includes(tela)) {
      setOperacoesAbertas(true);
    }
  }, [tela]);

  const [cpf, setCpf] =
    useState("");

  const [cliente, setCliente] =
    useState<Cliente | null>(
      null
    );

  const [clientes, setClientes] =
    useState<Cliente[]>([]);

  const [
    buscaLista,
    setBuscaLista,
  ] = useState("");

  const [
    mensagem,
    setMensagem,
  ] = useState("");

  const [
    carregando,
    setCarregando,
  ] = useState(false);

  const [
    carregandoClientes,
    setCarregandoClientes,
  ] = useState(false);

  const [
    gerandoDocumentos,
    setGerandoDocumentos,
  ] = useState(false);

  const [
    mostrarFormulario,
    setMostrarFormulario,
  ] = useState(false);

  const [
    modoEdicao,
    setModoEdicao,
  ] = useState(false);

  const [
    formCliente,
    setFormCliente,
  ] = useState<FormCliente>(
    formularioVazio
  );

  const [
    documentosSelecionados,
    setDocumentosSelecionados,
  ] = useState<DocumentoId[]>(
    []
  );

  const [
    dadosPortabilidade,
    setDadosPortabilidade,
  ] =
    useState<DadosPortabilidade>(
      dadosPortabilidadeVazios
    );

  const [
    dadosContrato,
    setDadosContrato,
  ] =
    useState<DadosContrato>(
      dadosContratoVazios
    );

  const [
    dadosRecibo,
    setDadosRecibo,
  ] =
    useState<DadosRecibo>(
      dadosReciboVazios
    );

  const [
    dadosAcompanhamento,
    setDadosAcompanhamento,
  ] =
    useState<DadosAcompanhamento>(
      dadosAcompanhamentoVazios
    );

  const [
    historico,
    setHistorico,
  ] = useState<HistoricoItem[]>([]);

  const [
    buscaHistorico,
    setBuscaHistorico,
  ] = useState("");

  const [
    filtroDocumentoHistorico,
    setFiltroDocumentoHistorico,
  ] = useState("");

  const [
    carregandoHistorico,
    setCarregandoHistorico,
  ] = useState(false);

  const [
    baixandoHistoricoId,
    setBaixandoHistoricoId,
  ] = useState<number | null>(null);

  const [
    equipe,
    setEquipe,
  ] = useState<UsuarioEquipe[]>([]);

  const [
    buscaEquipe,
    setBuscaEquipe,
  ] = useState("");

  const [
    carregandoEquipe,
    setCarregandoEquipe,
  ] = useState(false);

  const [
    mostrarFormularioEquipe,
    setMostrarFormularioEquipe,
  ] = useState(false);

  const [
    modoEdicaoEquipe,
    setModoEdicaoEquipe,
  ] = useState(false);

  const [
    membroEditando,
    setMembroEditando,
  ] = useState<UsuarioEquipe | null>(null);

  const [
    formEquipe,
    setFormEquipe,
  ] = useState<FormEquipe>(
    formularioEquipeVazio
  );

  const [
    salvandoEquipe,
    setSalvandoEquipe,
  ] = useState(false);

  const [
    alterandoStatusEquipeId,
    setAlterandoStatusEquipeId,
  ] = useState<number | null>(null);

  // As credenciais ficam em cookie HttpOnly: JS só mantém o token CSRF.
  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const resposta = await fetch(`${API_URL}/auth/me`, {
          credentials: "include",
        });
        if (!ativo) return;
        if (resposta.ok) {
          const dados: LoginResponse = await resposta.json();
          setUsuarioLogado(dados.usuario);
          setCsrfToken(dados.csrf_token);
        } else {
          setUsuarioLogado(null);
          setCsrfToken("");
        }
      } catch {
        if (ativo) {
          setUsuarioLogado(null);
          setCsrfToken("");
        }
      } finally {
        if (ativo) setVerificandoSessao(false);
      }
    })();
    return () => { ativo = false; };
  }, []);

  async function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    const metodo = (init.method || "GET").toUpperCase();
    if (!["GET", "HEAD", "OPTIONS"].includes(metodo) && csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
    const resposta = await fetch(url, { ...init, headers, credentials: "include" });
    if (resposta.status === 401) {
      setUsuarioLogado(null);
      setCsrfToken("");
      setTela("inicio");
      setMensagem("");
      setLoginErro("Sua sessão terminou. Entre novamente.");
    }
    return resposta;
  }

  async function entrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEntrando(true);
    setLoginErro("");
    try {
      const resposta = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuario: loginUsuario, senha: loginSenha }),
      });
      if (!resposta.ok) {
        const erro = await resposta.json().catch(() => ({}));
        setLoginErro(typeof erro.detail === "string" ? erro.detail : "Não foi possível entrar.");
        return;
      }
      const dados: LoginResponse = await resposta.json();
      setUsuarioLogado(dados.usuario);
      setCsrfToken(dados.csrf_token);
      setLoginSenha("");
      setTela("inicio");
      setMensagem("");
    } catch {
      setLoginErro("Não foi possível conectar ao backend. Verifique se ele está ligado.");
    } finally {
      setEntrando(false);
    }
  }

  async function sair() {
    try {
      const resposta = await apiFetch(`${API_URL}/auth/logout`, { method: "POST" });
      if (!resposta.ok && resposta.status !== 401) {
        setMensagem("Não foi possível encerrar a sessão. Tente novamente.");
        return;
      }
    } catch {
      setMensagem("Não foi possível encerrar a sessão. Confira sua conexão.");
      return;
    }
    setUsuarioLogado(null);
    setCsrfToken("");
    setCliente(null);
    setClientes([]);
    setHistorico([]);
    setEquipe([]);
    setTela("inicio");
    setLoginSenha("");
    setLoginErro("");
    setMensagem("");
  }

  function somenteNumeros(
    valor: string
  ) {
    return valor.replace(
      /\D/g,
      ""
    );
  }

  function formatarCpf(
    valor: string
  ) {
    const numeros =
      somenteNumeros(valor).slice(
        0,
        11
      );

    return numeros
      .replace(
        /(\d{3})(\d)/,
        "$1.$2"
      )
      .replace(
        /(\d{3})(\d)/,
        "$1.$2"
      )
      .replace(
        /(\d{3})(\d{1,2})$/,
        "$1-$2"
      );
  }

  function formatarTelefone(
    valor: string
  ) {
    const numeros =
      somenteNumeros(valor).slice(
        0,
        11
      );

    if (
      numeros.length <= 10
    ) {
      return numeros
        .replace(
          /^(\d{2})(\d)/,
          "($1) $2"
        )
        .replace(
          /(\d{4})(\d)/,
          "$1-$2"
        );
    }

    return numeros
      .replace(
        /^(\d{2})(\d)/,
        "($1) $2"
      )
      .replace(
        /(\d{5})(\d)/,
        "$1-$2"
      );
  }

  function formatarCep(
    valor: string
  ) {
    const numeros =
      somenteNumeros(valor).slice(
        0,
        8
      );

    return numeros.replace(
      /(\d{5})(\d)/,
      "$1-$2"
    );
  }

  function formatarBeneficio(
    valor: string
  ) {
    return somenteNumeros(
      valor
    ).slice(
      0,
      10
    );
  }

  function formatarRg(
    valor: string
  ) {
    return valor
      .replace(
        /[^0-9a-zA-Z]/g,
        ""
      )
      .toUpperCase()
      .slice(
        0,
        14
      );
  }

  function formatarNome(
    valor: string
  ) {
    return valor
      .replace(
        /[^a-zA-ZÀ-ÿ\s'-]/g,
        ""
      )
      .slice(
        0,
        120
      );
  }

  function formatarUf(
    valor: string
  ) {
    return valor
      .replace(
        /[^a-zA-Z]/g,
        ""
      )
      .toUpperCase()
      .slice(
        0,
        2
      );
  }

  function formatarMoeda(
    valor: string
  ) {
    const numeros =
      somenteNumeros(valor);

    if (!numeros) {
      return "";
    }

    const numero =
      Number(numeros) /
      100;

    return numero.toLocaleString(
      "pt-BR",
      {
        style: "currency",
        currency: "BRL",
      }
    );
  }

  function cpfValido(
    valor: string
  ) {
    const cpfLimpo =
      somenteNumeros(valor);

    if (
      cpfLimpo.length !== 11
    ) {
      return false;
    }

    if (
      /^(\d)\1{10}$/.test(
        cpfLimpo
      )
    ) {
      return false;
    }

    let soma = 0;

    for (
      let i = 0;
      i < 9;
      i++
    ) {
      soma +=
        Number(
          cpfLimpo[i]
        ) *
        (10 - i);
    }

    let digito1 =
      (soma * 10) %
      11;

    if (
      digito1 === 10
    ) {
      digito1 = 0;
    }

    if (
      digito1 !==
      Number(
        cpfLimpo[9]
      )
    ) {
      return false;
    }

    soma = 0;

    for (
      let i = 0;
      i < 10;
      i++
    ) {
      soma +=
        Number(
          cpfLimpo[i]
        ) *
        (11 - i);
    }

    let digito2 =
      (soma * 10) %
      11;

    if (
      digito2 === 10
    ) {
      digito2 = 0;
    }

    return (
      digito2 ===
      Number(
        cpfLimpo[10]
      )
    );
  }

  async function carregarClientes() {
    setCarregandoClientes(
      true
    );

    try {
      const resposta =
        await apiFetch(
          `${API_URL}/clientes`
        );

      if (!resposta.ok) {
        setMensagem(
          "Não foi possível carregar a lista de clientes."
        );

        return;
      }

      const dados:
        Cliente[] =
        await resposta.json();

      setClientes(dados);
    } catch {
      setMensagem(
        "Não foi possível conectar ao servidor."
      );
    } finally {
      setCarregandoClientes(
        false
      );
    }
  }

  async function carregarHistorico() {
    setCarregandoHistorico(
      true
    );

    try {
      const resposta =
        await apiFetch(
          `${API_URL}/documentos/historico`
        );

      if (!resposta.ok) {
        setMensagem(
          "Não foi possível carregar o histórico."
        );

        return;
      }

      const dados:
        HistoricoItem[] =
        await resposta.json();

      setHistorico(dados);
      setMensagem("");
    } catch {
      setMensagem(
        "Não foi possível conectar ao servidor para carregar o histórico."
      );
    } finally {
      setCarregandoHistorico(
        false
      );
    }
  }

  function formatarDataHora(
    valor: string
  ) {
    if (!valor) {
      return "-";
    }

    const data =
      new Date(valor);

    if (
      Number.isNaN(
        data.getTime()
      )
    ) {
      return valor;
    }

    return data.toLocaleString(
      "pt-BR",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }
    );
  }

  async function baixarArquivoHistorico(
    item: HistoricoItem
  ) {
    setBaixandoHistoricoId(
      item.id
    );

    setMensagem("");

    try {
      const resposta =
        await apiFetch(
          `${API_URL}/documentos/historico/${item.id}/arquivo`
        );

      if (!resposta.ok) {
        let detalhe =
          "Não foi possível baixar o arquivo.";

        try {
          const erro =
            await resposta.json();

          detalhe =
            erro.detail ||
            detalhe;
        } catch {
          // resposta sem JSON
        }

        setMensagem(
          detalhe
        );

        return;
      }

      const blob =
        await resposta.blob();

      const url =
        URL.createObjectURL(
          blob
        );

      const link =
        document.createElement(
          "a"
        );

      link.href =
        url;

      link.download =
        item.nome_arquivo ||
        `historico_${item.id}`;

      document.body.appendChild(
        link
      );

      link.click();

      document.body.removeChild(
        link
      );

      setTimeout(() => {
        URL.revokeObjectURL(
          url
        );
      }, 60000);
    } catch {
      setMensagem(
        "Não foi possível conectar ao servidor para baixar o arquivo."
      );
    } finally {
      setBaixandoHistoricoId(
        null
      );
    }
  }

  async function carregarEquipe() {
    setCarregandoEquipe(
      true
    );

    try {
      const resposta =
        await apiFetch(
          `${API_URL}/equipe`
        );

      if (!resposta.ok) {
        setMensagem(
          "Não foi possível carregar a equipe."
        );

        return;
      }

      const dados:
        UsuarioEquipe[] =
        await resposta.json();

      setEquipe(dados);
      setMensagem("");
    } catch {
      setMensagem(
        "Não foi possível conectar ao servidor para carregar a equipe."
      );
    } finally {
      setCarregandoEquipe(
        false
      );
    }
  }

  function abrirNovoMembro() {
    if (!administrador) return;
    setModoEdicaoEquipe(
      false
    );

    setMembroEditando(
      null
    );

    setFormEquipe(
      formularioEquipeVazio
    );

    setMensagem("");

    setMostrarFormularioEquipe(
      true
    );
  }

  function abrirEdicaoMembro(
    membro: UsuarioEquipe
  ) {
    if (!administrador) return;
    setModoEdicaoEquipe(
      true
    );

    setMembroEditando(
      membro
    );

    setFormEquipe({
      nome:
        membro.nome,

      usuario:
        membro.usuario,

      senha: "",

      confirmar_senha: "",

      cargo:
        membro.cargo ||
        "",

      nivel_acesso:
        membro.nivel_acesso,
    });

    setMensagem("");

    setMostrarFormularioEquipe(
      true
    );
  }

  function fecharFormularioEquipe() {
    setMostrarFormularioEquipe(
      false
    );

    setModoEdicaoEquipe(
      false
    );

    setMembroEditando(
      null
    );

    setFormEquipe(
      formularioEquipeVazio
    );

    setMensagem("");
  }

  function validarFormularioEquipe() {
    if (
      formEquipe.nome.trim().length <
      2
    ) {
      setMensagem(
        "Informe o nome do membro da equipe."
      );

      return false;
    }

    if (
      formEquipe.usuario.trim().length <
      3
    ) {
      setMensagem(
        "O usuário precisa possuir pelo menos 3 caracteres."
      );

      return false;
    }

    if (
      !modoEdicaoEquipe &&
      formEquipe.senha.length <
        8
    ) {
      setMensagem(
        "A senha precisa possuir pelo menos 8 caracteres."
      );

      return false;
    }

    if (
      modoEdicaoEquipe &&
      formEquipe.senha &&
      formEquipe.senha.length <
        8
    ) {
      setMensagem(
        "A nova senha precisa possuir pelo menos 8 caracteres."
      );

      return false;
    }

    if (
      formEquipe.senha &&
      new TextEncoder().encode(formEquipe.senha).length > 72
    ) {
      setMensagem("A senha temporária deve ter no máximo 72 bytes.");
      return false;
    }

    if (
      formEquipe.senha !==
      formEquipe.confirmar_senha
    ) {
      setMensagem(
        "As senhas informadas não coincidem."
      );

      return false;
    }

    return true;
  }

  async function salvarMembroEquipe() {
    if (
      !validarFormularioEquipe()
    ) {
      return;
    }

    setSalvandoEquipe(
      true
    );

    setMensagem("");

    try {
      const corpo: {
        nome: string;
        usuario: string;
        senha?: string;
        cargo: string;
        nivel_acesso: string;
      } = {
        nome:
          formEquipe.nome.trim(),

        usuario:
          formEquipe.usuario
            .trim()
            .toLowerCase()
            .replace(
              /\s+/g,
              ""
            ),

        cargo:
          formEquipe.cargo.trim(),

        nivel_acesso:
          formEquipe.nivel_acesso,
      };

      if (
        formEquipe.senha
      ) {
        corpo.senha =
          formEquipe.senha;
      }

      const url =
        modoEdicaoEquipe &&
        membroEditando
          ? `${API_URL}/equipe/${membroEditando.id}`
          : `${API_URL}/equipe`;

      const resposta =
        await apiFetch(
          url,
          {
            method:
              modoEdicaoEquipe
                ? "PUT"
                : "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            body:
              JSON.stringify(
                corpo
              ),
          }
        );

      if (!resposta.ok) {
        let detalhe =
          "Não foi possível salvar o membro da equipe.";

        try {
          const erro =
            await resposta.json();

          detalhe =
            erro.detail ||
            detalhe;
        } catch {
          // resposta sem JSON
        }

        setMensagem(
          detalhe
        );

        return;
      }

      await carregarEquipe();

      setMostrarFormularioEquipe(
        false
      );

      setModoEdicaoEquipe(
        false
      );

      setMembroEditando(
        null
      );

      setFormEquipe(
        formularioEquipeVazio
      );

      setMensagem("");
    } catch {
      setMensagem(
        "Não foi possível conectar ao servidor para salvar o membro."
      );
    } finally {
      setSalvandoEquipe(
        false
      );
    }
  }

  async function alterarStatusMembro(
    membro: UsuarioEquipe
  ) {
    setAlterandoStatusEquipeId(
      membro.id
    );

    setMensagem("");

    try {
      const resposta =
        await apiFetch(
          `${API_URL}/equipe/${membro.id}/status`,
          {
            method:
              "PATCH",

            headers: {
              "Content-Type":
                "application/json",
            },

            body:
              JSON.stringify({
                ativo:
                  !membro.ativo,
              }),
          }
        );

      if (!resposta.ok) {
        let detalhe =
          "Não foi possível alterar o status do membro.";

        try {
          const erro =
            await resposta.json();

          detalhe =
            erro.detail ||
            detalhe;
        } catch {
          // resposta sem JSON
        }

        setMensagem(
          detalhe
        );

        return;
      }

      await carregarEquipe();
    } catch {
      setMensagem(
        "Não foi possível conectar ao servidor para alterar o status."
      );
    } finally {
      setAlterandoStatusEquipeId(
        null
      );
    }
  }

  function nomeNivelAcesso(
    nivel:
      UsuarioEquipe["nivel_acesso"]
  ) {
    if (
      nivel ===
      "administrador"
    ) {
      return "Administrador";
    }

    if (nivel === "consultor") return "Consultor";
    if (nivel === "telemarketing") return "Telemarketing";
    if (nivel === "digitador") return "Digitador";
    return "Sem perfil";
  }

  useEffect(() => {
    if (
      tela === "clientes"
    ) {
      carregarClientes();
    }

    if (
      tela === "historico"
    ) {
      carregarHistorico();
    }

    if (
      tela === "equipe"
    ) {
      carregarEquipe();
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

  function abrirTelaHistorico() {
    if (!podeVerHistorico) return;
    setTela("historico");
    setMensagem("");
  }

  function abrirTelaAgendamentos() {
    if (!podeVerAgendamentos) return;
    setTela("agendamentos");
    setMensagem("");
  }

  function abrirTelaEquipe() {
    if (!administrador) return;
    setTela("equipe");
    setMensagem("");
  }

  function abrirTelaAjustes() {
    if (!administrador) return;
    setTela("ajustes");
    setMensagem("");
  }

  function abrirMinhaConta() {
    setTela("minha_conta");
    setMensagem("");
  }

  function atualizarSessaoDepoisDeSenha(dados: LoginResponse) {
    const eraTemporaria = Boolean(usuarioLogado?.troca_obrigatoria);
    setUsuarioLogado(dados.usuario);
    setCsrfToken(dados.csrf_token);
    if (eraTemporaria && !dados.usuario.troca_obrigatoria) {
      setTela("inicio");
      setMensagem("");
    }
  }

  function abrirTelaDocumentos() {
    if (!podeEditar) {
      setMensagem("Seu perfil permite apenas consultar os dados.");
      return;
    }
    if (!cliente) {
      setMensagem(
        "Primeiro selecione um cliente pela busca ou pela tela Clientes."
      );

      setTela(
        "inicio"
      );

      return;
    }

    setMensagem("");

    setTela(
      "documentos"
    );
  }

  function abrirNovoCliente() {
    if (!podeEditar) return;
    setModoEdicao(false);
    setMensagem("");

    setFormCliente(
      formularioVazio
    );

    setMostrarFormulario(
      true
    );
  }

  function abrirEdicaoCliente() {
    if (!podeEditar || !cliente) {
      return;
    }

    setModoEdicao(true);
    setMensagem("");

    setFormCliente({
      nome:
        cliente.nome ||
        "",

      cpf:
        formatarCpf(
          cliente.cpf ||
            ""
        ),

      rg:
        cliente.rg ||
        "",

      data_nascimento:
        cliente.data_nascimento ||
        "",

      beneficio_inss:
        cliente.beneficio_inss ||
        "",

      telefone:
        formatarTelefone(
          cliente.telefone ||
            ""
        ),

      cep:
        formatarCep(
          cliente.cep ||
            ""
        ),

      logradouro:
        cliente.logradouro ||
        "",

      numero:
        cliente.numero ||
        "",

      bairro:
        cliente.bairro ||
        "",

      cidade:
        cliente.cidade ||
        "",

      uf:
        cliente.uf ||
        "",

      possui_representante_legal:
        Boolean(cliente.possui_representante_legal),

      representante_nome:
        cliente.representante_nome || "",

      representante_cpf:
        formatarCpf(cliente.representante_cpf || ""),

      representante_telefone:
        formatarTelefone(cliente.representante_telefone || ""),
    });

    setMostrarFormulario(
      true
    );
  }

  function fecharFormulario() {
    setMostrarFormulario(
      false
    );

    setModoEdicao(
      false
    );

    setMensagem("");

    setFormCliente(
      formularioVazio
    );
  }

  async function buscarCliente() {
    const cpfLimpo =
      somenteNumeros(
        cpf
      );

    if (
      cpfLimpo.length !== 11
    ) {
      setMensagem(
        "O CPF precisa possuir 11 números."
      );

      setCliente(null);

      return;
    }

    setCarregando(true);
    setMensagem("");
    setCliente(null);

    try {
      const resposta =
        await apiFetch(
          `${API_URL}/clientes/cpf/${cpfLimpo}`
        );

      if (
        resposta.status ===
        404
      ) {
        setMensagem(
          "Cliente não encontrado."
        );

        return;
      }

      if (!resposta.ok) {
        setMensagem(
          "Ocorreu um erro ao buscar o cliente."
        );

        return;
      }

      const dados:
        Cliente =
        await resposta.json();

      setCliente(dados);
    } catch {
      setMensagem(
        "Não foi possível conectar ao servidor. Verifique se o backend está ligado."
      );
    } finally {
      setCarregando(
        false
      );
    }
  }

  function abrirFicha(
    item: Cliente
  ) {
    setCliente(item);

    setCpf(
      formatarCpf(
        item.cpf
      )
    );

    setMensagem("");

    setTela(
      "inicio"
    );
  }

  async function salvarCliente() {
    if (
      !formCliente.nome.trim()
    ) {
      setMensagem(
        "Informe o nome completo do cliente."
      );

      return;
    }

    const cpfLimpo =
      somenteNumeros(
        formCliente.cpf
      );

    if (
      cpfLimpo.length !== 11
    ) {
      setMensagem(
        "O CPF precisa possuir exatamente 11 números."
      );

      return;
    }

    if (
      !cpfValido(
        cpfLimpo
      )
    ) {
      setMensagem(
        "Informe um CPF válido."
      );

      return;
    }

    const telefoneLimpo =
      somenteNumeros(
        formCliente.telefone
      );

    if (
      telefoneLimpo.length !==
        10 &&
      telefoneLimpo.length !==
        11
    ) {
      setMensagem(
        "O telefone precisa possuir DDD e 8 ou 9 números."
      );

      return;
    }

    const cepLimpo =
      somenteNumeros(
        formCliente.cep
      );

    if (
      cepLimpo &&
      cepLimpo.length !== 8
    ) {
      setMensagem(
        "O CEP precisa possuir exatamente 8 números."
      );

      return;
    }

    if (
      formCliente.uf.length !==
      2
    ) {
      setMensagem(
        "A UF precisa possuir exatamente 2 letras."
      );

      return;
    }

    // Exigência de representante legal quando a opção Sim está marcada.
    if (formCliente.possui_representante_legal) {
      if (formCliente.representante_nome.trim().length < 2) {
        setMensagem("Informe o nome completo do representante legal.");
        return;
      }

      if (!cpfValido(formCliente.representante_cpf)) {
        setMensagem("Informe um CPF válido para o representante legal.");
        return;
      }

      const telefoneRepresentante = somenteNumeros(formCliente.representante_telefone);
      if (telefoneRepresentante.length !== 10 && telefoneRepresentante.length !== 11) {
        setMensagem("Informe o telefone do representante legal com DDD.");
        return;
      }
    }

    const corpo = {
      ...formCliente,

      possui_representante_legal: formCliente.possui_representante_legal,
      representante_nome: formCliente.possui_representante_legal
        ? formCliente.representante_nome.trim()
        : null,
      representante_cpf: formCliente.possui_representante_legal
        ? somenteNumeros(formCliente.representante_cpf)
        : null,
      representante_telefone: formCliente.possui_representante_legal
        ? somenteNumeros(formCliente.representante_telefone)
        : null,

      cpf:
        cpfLimpo,

      telefone:
        telefoneLimpo,

      cep:
        cepLimpo,

      beneficio_inss:
        somenteNumeros(
          formCliente.beneficio_inss
        ),

      data_nascimento:
        formCliente.data_nascimento ===
        ""
          ? null
          : formCliente.data_nascimento,
    };

    try {
      let resposta:
        Response;

      if (
        modoEdicao &&
        cliente
      ) {
        resposta =
          await apiFetch(
            `${API_URL}/clientes/${cliente.id}`,
            {
              method:
                "PUT",

              headers: {
                "Content-Type":
                  "application/json",
              },

              body:
                JSON.stringify(
                  corpo
                ),
            }
          );
      } else {
        resposta =
          await apiFetch(
            `${API_URL}/clientes`,
            {
              method:
                "POST",

              headers: {
                "Content-Type":
                  "application/json",
              },

              body:
                JSON.stringify(
                  corpo
                ),
            }
          );
      }

      const dados =
        await resposta.json();

      if (
        resposta.status ===
          400 ||
        resposta.status ===
          422
      ) {
        setMensagem(
          Array.isArray(
            dados.detail
          )
            ? "Existem dados inválidos no formulário."
            : dados.detail ||
                "Não foi possível salvar o cliente."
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

      setCpf(
        formatarCpf(
          dados.cpf
        )
      );

      setMostrarFormulario(
        false
      );

      setModoEdicao(
        false
      );

      setMensagem("");

      setFormCliente(
        formularioVazio
      );

      if (
        tela ===
        "clientes"
      ) {
        await carregarClientes();
      }
    } catch {
      setMensagem(
        "Erro ao conectar com o servidor."
      );
    }
  }

  function alternarDocumento(
    documento: DocumentoId
  ) {
    setDocumentosSelecionados(
      (atuais) => {
        if (
          atuais.includes(
            documento
          )
        ) {
          return atuais.filter(
            (item) =>
              item !==
              documento
          );
        }

        return [
          ...atuais,
          documento,
        ];
      }
    );
  }

  function alternarServicoContrato(
    servicoId: string
  ) {
    setDadosContrato(
      (atual) => {
        if (
          atual.servicos.includes(
            servicoId
          )
        ) {
          return {
            ...atual,

            servicos:
              atual.servicos.filter(
                (item) =>
                  item !==
                  servicoId
              ),
          };
        }

        return {
          ...atual,

          servicos: [
            ...atual.servicos,
            servicoId,
          ],
        };
      }
    );
  }

  function selecionarTodosServicosContrato() {
    setDadosContrato(
      (atual) => ({
        ...atual,

        servicos:
          servicosContrato.map(
            (item) =>
              item.id
          ),
      })
    );
  }

  function limparServicosContrato() {
    setDadosContrato(
      (atual) => ({
        ...atual,
        servicos: [],
      })
    );
  }

  function alternarServicoRecibo(
    servicoId: string
  ) {
    setDadosRecibo(
      (atual) => {
        if (
          atual.servicos.includes(
            servicoId
          )
        ) {
          return {
            ...atual,

            servicos:
              atual.servicos.filter(
                (item) =>
                  item !==
                  servicoId
              ),
          };
        }

        return {
          ...atual,

          servicos: [
            ...atual.servicos,
            servicoId,
          ],
        };
      }
    );
  }

  function selecionarTodosServicosRecibo() {
    setDadosRecibo(
      (atual) => ({
        ...atual,

        servicos:
          servicosContrato.map(
            (item) =>
              item.id
          ),
      })
    );
  }

  function limparServicosRecibo() {
    setDadosRecibo(
      (atual) => ({
        ...atual,
        servicos: [],
      })
    );
  }

  async function abrirPdfDaResposta(
    resposta: Response
  ) {
    const pdfBlob =
      await resposta.blob();

    const pdfUrl =
      URL.createObjectURL(
        pdfBlob
      );

    window.open(
      pdfUrl,
      "_blank"
    );

    setTimeout(() => {
      URL.revokeObjectURL(
        pdfUrl
      );
    }, 60000);
  }

  async function baixarZipDaResposta(
    resposta: Response,
    nomeCliente: string
  ) {
    const zipBlob =
      await resposta.blob();

    const zipUrl =
      URL.createObjectURL(
        zipBlob
      );

    const link =
      document.createElement(
        "a"
      );

    link.href =
      zipUrl;

    link.download =
      `Documentos_${nomeCliente
        .trim()
        .replace(
          /\s+/g,
          "_"
        )}.zip`;

    document.body.appendChild(
      link
    );

    link.click();

    document.body.removeChild(
      link
    );

    setTimeout(() => {
      URL.revokeObjectURL(
        zipUrl
      );
    }, 60000);
  }

  function validarContrato() {
    if (
      !dadosContrato.valor_remuneracao.trim()
    ) {
      setMensagem(
        "Informe o valor da remuneração do contrato."
      );

      return false;
    }

    if (
      dadosContrato.servicos
        .length === 0 &&
      !dadosContrato.outros_servicos.trim()
    ) {
      setMensagem(
        "Selecione pelo menos um serviço do contrato ou informe um serviço em 'Outros'."
      );

      return false;
    }

    return true;
  }

  function validarRecibo() {
    if (
      dadosRecibo.servicos.length ===
        0 &&
      !dadosRecibo.outros_servicos.trim()
    ) {
      setMensagem(
        "Selecione pelo menos um serviço no Recibo ou informe um serviço em 'Outros'."
      );

      return false;
    }

    if (
      !dadosRecibo.valor_recebido.trim()
    ) {
      setMensagem(
        "Informe o valor recebido no Recibo."
      );

      return false;
    }

    if (
      !dadosRecibo.valor_extenso.trim()
    ) {
      setMensagem(
        "Informe o valor por extenso do Recibo."
      );

      return false;
    }

    if (
      !dadosRecibo.forma_pagamento
    ) {
      setMensagem(
        "Selecione a forma de pagamento do Recibo."
      );

      return false;
    }

    if (
      !dadosRecibo.data_pagamento
    ) {
      setMensagem(
        "Informe a data do pagamento."
      );

      return false;
    }

    if (
      dadosRecibo.forma_pagamento ===
        "pix" &&
      !dadosRecibo.identificacao_pix.trim()
    ) {
      setMensagem(
        "Informe a identificação do PIX."
      );

      return false;
    }

    return true;
  }

  function validarAcompanhamento() {
    if (
      !dadosAcompanhamento.nome_preposto.trim()
    ) {
      setMensagem(
        "Informe o nome do preposto."
      );

      return false;
    }

    if (
      somenteNumeros(
        dadosAcompanhamento.cpf_preposto
      ).length !== 11
    ) {
      setMensagem(
        "Informe um CPF válido para o preposto."
      );

      return false;
    }

    if (
      !dadosAcompanhamento.orgao_instituicao.trim()
    ) {
      setMensagem(
        "Informe o órgão ou instituição da diligência."
      );

      return false;
    }

    if (
      !dadosAcompanhamento.local.trim()
    ) {
      setMensagem(
        "Informe o local da diligência."
      );

      return false;
    }

    if (
      !dadosAcompanhamento.data_diligencia
    ) {
      setMensagem(
        "Informe a data da diligência."
      );

      return false;
    }

    if (
      !dadosAcompanhamento.horario
    ) {
      setMensagem(
        "Informe o horário da diligência."
      );

      return false;
    }

    if (
      !dadosAcompanhamento.finalidade.trim()
    ) {
      setMensagem(
        "Informe a finalidade da diligência."
      );

      return false;
    }

    if (
      !dadosAcompanhamento.vigencia
    ) {
      setMensagem(
        "Selecione a vigência do Acompanhamento Presencial."
      );

      return false;
    }

    if (
      !dadosAcompanhamento.data_documento
    ) {
      setMensagem(
        "Informe a data do documento."
      );

      return false;
    }

    return true;
  }

  async function gerarContrato() {
    if (!cliente) {
      return false;
    }

    if (
      !validarContrato()
    ) {
      return false;
    }

    const resposta =
      await apiFetch(
        `${API_URL}/documentos/contrato/${cliente.id}`,
        {
          method:
            "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body:
            JSON.stringify(
              dadosContrato
            ),
        }
      );

    if (!resposta.ok) {
      let mensagemErro =
        "Não foi possível gerar o contrato.";

      try {
        const erro =
          await resposta.json();

        mensagemErro =
          erro.detail ||
          mensagemErro;
      } catch {
        // sem JSON
      }

      setMensagem(
        mensagemErro
      );

      return false;
    }

    await abrirPdfDaResposta(
      resposta
    );

    return true;
  }

  async function gerarPortabilidade() {
    if (!cliente) {
      return false;
    }

    const resposta =
      await apiFetch(
        `${API_URL}/documentos/portabilidade/${cliente.id}`,
        {
          method:
            "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body:
            JSON.stringify(
              dadosPortabilidade
            ),
        }
      );

    if (!resposta.ok) {
      let mensagemErro =
        "Não foi possível gerar o Termo de Portabilidade.";

      try {
        const erro =
          await resposta.json();

        mensagemErro =
          erro.detail ||
          mensagemErro;
      } catch {
        // sem JSON
      }

      setMensagem(
        mensagemErro
      );

      return false;
    }

    await abrirPdfDaResposta(
      resposta
    );

    return true;
  }

  async function gerarRecibo() {
    if (!cliente) {
      return false;
    }

    if (
      !validarRecibo()
    ) {
      return false;
    }

    const resposta =
      await apiFetch(
        `${API_URL}/documentos/recibo/${cliente.id}`,
        {
          method:
            "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body:
            JSON.stringify(
              dadosRecibo
            ),
        }
      );

    if (!resposta.ok) {
      let mensagemErro =
        "Não foi possível gerar o Recibo.";

      try {
        const erro =
          await resposta.json();

        mensagemErro =
          erro.detail ||
          mensagemErro;
      } catch {
        // sem JSON
      }

      setMensagem(
        mensagemErro
      );

      return false;
    }

    await abrirPdfDaResposta(
      resposta
    );

    return true;
  }

  async function gerarAcompanhamento() {
    if (!cliente) {
      return false;
    }

    if (
      !validarAcompanhamento()
    ) {
      return false;
    }

    const corpo = {
      ...dadosAcompanhamento,

      cpf_preposto:
        somenteNumeros(
          dadosAcompanhamento.cpf_preposto
        ),
    };

    const resposta =
      await apiFetch(
        `${API_URL}/documentos/acompanhamento/${cliente.id}`,
        {
          method:
            "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body:
            JSON.stringify(
              corpo
            ),
        }
      );

    if (!resposta.ok) {
      let mensagemErro =
        "Não foi possível gerar o Acompanhamento Presencial.";

      try {
        const erro =
          await resposta.json();

        mensagemErro =
          erro.detail ||
          mensagemErro;
      } catch {
        // sem JSON
      }

      setMensagem(
        mensagemErro
      );

      return false;
    }

    await abrirPdfDaResposta(
      resposta
    );

    return true;
  }

  async function gerarMultiplos() {
    if (!cliente) {
      return false;
    }

    const implementados =
      documentosSelecionados.filter(
        (documento) =>
          documento ===
            "contrato" ||
          documento ===
            "portabilidade" ||
          documento ===
            "recibo" ||
          documento ===
            "acompanhamento"
      );

    const corpo: {
      documentos: string[];
      contrato?: DadosContrato;
      portabilidade?: DadosPortabilidade;
      recibo?: DadosRecibo;
      acompanhamento?: {
        nome_preposto: string;
        cpf_preposto: string;
        rg_preposto: string;
        cargo_preposto: string;
        orgao_instituicao: string;
        local: string;
        data_diligencia: string;
        horario: string;
        finalidade: string;
        vigencia: "diligencia" | "12_meses" | "";
        data_documento: string;
      };
    } = {
      documentos:
        implementados,
    };

    if (
      implementados.includes(
        "contrato"
      )
    ) {
      if (
        !validarContrato()
      ) {
        return false;
      }

      corpo.contrato =
        dadosContrato;
    }

    if (
      implementados.includes(
        "portabilidade"
      )
    ) {
      corpo.portabilidade =
        dadosPortabilidade;
    }

    if (
      implementados.includes(
        "recibo"
      )
    ) {
      if (
        !validarRecibo()
      ) {
        return false;
      }

      corpo.recibo =
        dadosRecibo;
    }

    if (
      implementados.includes(
        "acompanhamento"
      )
    ) {
      if (
        !validarAcompanhamento()
      ) {
        return false;
      }

      corpo.acompanhamento = {
        ...dadosAcompanhamento,

        cpf_preposto:
          somenteNumeros(
            dadosAcompanhamento.cpf_preposto
          ),
      };
    }

    const resposta =
      await apiFetch(
        `${API_URL}/documentos/gerar-multiplos/${cliente.id}`,
        {
          method:
            "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body:
            JSON.stringify(
              corpo
            ),
        }
      );

    if (!resposta.ok) {
      let mensagemErro =
        "Não foi possível gerar os documentos.";

      try {
        const erro =
          await resposta.json();

        mensagemErro =
          erro.detail ||
          mensagemErro;
      } catch {
        // sem JSON
      }

      setMensagem(
        mensagemErro
      );

      return false;
    }

    await baixarZipDaResposta(
      resposta,
      cliente.nome
    );

    return true;
  }

  async function continuarGeracao() {
    if (!podeEditar) return;
    if (!cliente) {
      setMensagem(
        "Nenhum cliente selecionado."
      );

      return;
    }

    if (
      documentosSelecionados.length ===
      0
    ) {
      setMensagem(
        "Selecione pelo menos um documento."
      );

      return;
    }

    setGerandoDocumentos(
      true
    );

    setMensagem("");

    try {
      let sucesso =
        false;

      if (
        documentosSelecionados.length >=
        2
      ) {
        sucesso =
          await gerarMultiplos();
      } else if (
        documentosSelecionados[0] ===
        "contrato"
      ) {
        sucesso =
          await gerarContrato();
      } else if (
        documentosSelecionados[0] ===
        "portabilidade"
      ) {
        sucesso =
          await gerarPortabilidade();
      } else if (
        documentosSelecionados[0] ===
        "recibo"
      ) {
        sucesso =
          await gerarRecibo();
      } else if (
        documentosSelecionados[0] ===
        "acompanhamento"
      ) {
        sucesso =
          await gerarAcompanhamento();
      }

      if (!sucesso) {
        return;
      }

      if (
        documentosSelecionados.length >=
        2
      ) {
        setMensagem(
          "Documentos gerados com sucesso. O arquivo ZIP foi baixado."
        );
      } else {
        setMensagem(
          "Documento gerado com sucesso."
        );
      }
    } catch (erro) {
      console.error(
        erro
      );

      setMensagem(
        "Não foi possível conectar ao servidor para gerar os documentos."
      );
    } finally {
      setGerandoDocumentos(
        false
      );
    }
  }

  const clientesFiltrados =
    clientes.filter(
      (item) => {
        const busca =
          buscaLista
            .trim()
            .toLowerCase();

        if (!busca) {
          return true;
        }

        const nome =
          item.nome.toLowerCase();

        const cpfCliente =
          somenteNumeros(
            item.cpf
          );

        const buscaNumerica =
          somenteNumeros(
            busca
          );

        return (
          nome.includes(
            busca
          ) ||
          (
            buscaNumerica !==
              "" &&
            cpfCliente.includes(
              buscaNumerica
            )
          )
        );
      }
    );

  const equipeFiltrada =
    equipe.filter(
      (membro) => {
        const busca =
          buscaEquipe
            .trim()
            .toLowerCase();

        if (!busca) {
          return true;
        }

        return (
          membro.nome
            .toLowerCase()
            .includes(
              busca
            ) ||
          membro.usuario
            .toLowerCase()
            .includes(
              busca
            ) ||
          (
            membro.cargo ||
            ""
          )
            .toLowerCase()
            .includes(
              busca
            ) ||
          nomeNivelAcesso(
            membro.nivel_acesso
          )
            .toLowerCase()
            .includes(
              busca
            )
        );
      }
    );

  const historicoFiltrado =
    historico.filter(
      (item) => {
        const busca =
          buscaHistorico
            .trim()
            .toLowerCase();

        const cpfBusca =
          somenteNumeros(
            buscaHistorico
          );

        const nomeCliente =
          (
            item.cliente_nome ||
            ""
          ).toLowerCase();

        const cpfCliente =
          somenteNumeros(
            item.cliente_cpf ||
            ""
          );

        const documentos =
          (
            item.documentos ||
            ""
          ).toLowerCase();

        const correspondeBusca =
          !busca ||
          nomeCliente.includes(
            busca
          ) ||
          documentos.includes(
            busca
          ) ||
          (
            cpfBusca !==
              "" &&
            cpfCliente.includes(
              cpfBusca
            )
          );

        const correspondeDocumento =
          !filtroDocumentoHistorico ||
          documentos.includes(
            filtroDocumentoHistorico
              .toLowerCase()
          );

        return (
          correspondeBusca &&
          correspondeDocumento
        );
      }
    );

  const titulosTela:
    Record<
      Tela,
      string
    > = {
    inicio:
      "Painel de atendimento",

    busca_cliente:
      "Busca rápida de clientes",

    clientes:
      "Cadastro de clientes",

    documentos:
      "Geração de documentos",

    historico:
      "Histórico de documentos",

    equipe:
      "Gestão da equipe",

    agendamentos:
      "Agendamentos de clientes",

    digitacao:
      "Digitação de contratos",

    contratos:
      "Gestão de contratos",

    documentos_assinados:
      "Documentos assinados",

    ajustes:
      "Ajustes do sistema",

    minha_conta:
      "Minha conta",
  };

  const subtitulosTela:
    Record<
      Tela,
      string
    > = {
    inicio:
      "Indicadores gerais e acompanhamento da operação.",

    busca_cliente:
      "Localize um cliente, consulte sua ficha e gere documentos.",

    clientes:
      "Consulte, acompanhe e gerencie a base de clientes da operação.",

    documentos:
      "Selecione os documentos e preencha os dados específicos da operação.",

    historico:
      "Consulte as gerações realizadas e baixe novamente os arquivos salvos.",

    equipe:
      "Cadastre membros, defina níveis de acesso e gerencie quem pode utilizar o sistema.",

    agendamentos:
      "",

    digitacao:
      "Gerencie simulações, novos contratos, pendências e o histórico da digitação.",

    contratos:
      "Consulte e acompanhe as solicitações de contratos em um único lugar.",

    documentos_assinados:
      "Localize clientes e anexe ou consulte documentos assinados com acesso restrito.",

    ajustes:
      "Informações institucionais e configurações administrativas.",

    minha_conta:
      "Gerencie seus dados de acesso e altere sua senha.",
  };

  if (verificandoSessao) {
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f2f5f1", color: "#174b36", padding: "24px" }}>
        <p>Verificando sessão da SuportCash...</p>
      </main>
    );
  }

  if (!usuarioLogado) {
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "linear-gradient(135deg, #103b2c 0%, #1c5e42 65%, #d0bd88 180%)", padding: "24px" }}>
        <form onSubmit={entrar} style={{ width: "100%", maxWidth: "420px", background: "#fff", borderRadius: "22px", padding: "32px", boxShadow: "0 20px 70px rgba(0,0,0,.24)", display: "grid", gap: "17px" }}>
          <div style={{ display: "grid", justifyItems: "center", gap: "10px" }}>
            <img src="/logo-suportcash.jpeg" alt="SuportCash" style={{ height: "78px", width: "78px", objectFit: "contain", borderRadius: "50%", border: "2px solid #c7ad71" }} />
            <h1 style={{ color: "#174b36", margin: 0, fontSize: "28px" }}>SuportCash</h1>
            <p style={{ color: "#66756c", margin: 0, textAlign: "center" }}>Acesso ao sistema interno</p>
          </div>
          <label style={{ display: "grid", gap: "7px", color: "#244638", fontWeight: 600 }}>
            Usuário
            <input
              autoComplete="username"
              value={loginUsuario}
              onChange={(e) => setLoginUsuario(e.target.value)}
              required
              placeholder="Seu usuário"
              style={{ padding: "12px 14px", border: "1px solid #cfd9d2", borderRadius: "10px", font: "inherit" }}
            />
          </label>
          <label style={{ display: "grid", gap: "7px", color: "#244638", fontWeight: 600 }}>
            Senha
            <input
              type="password"
              autoComplete="current-password"
              value={loginSenha}
              onChange={(e) => setLoginSenha(e.target.value)}
              required
              placeholder="Sua senha"
              style={{ padding: "12px 14px", border: "1px solid #cfd9d2", borderRadius: "10px", font: "inherit" }}
            />
          </label>
          {loginErro && (
            <p role="alert" style={{ color: "#a32d2d", background: "#fff2f2", padding: "10px", borderRadius: "8px", margin: 0 }}>{loginErro}</p>
          )}
          <button type="submit" disabled={entrando} style={{ background: "#18583d", border: "none", borderRadius: "11px", padding: "14px", color: "white", fontWeight: 700, cursor: "pointer" }}>
            {entrando ? "Entrando..." : "Entrar"}
          </button>
          <p style={{ color: "#78817d", textAlign: "center", margin: 0, fontSize: "12px" }}>Acesso restrito aos funcionários autorizados.</p>
        </form>
      </main>
    );
  }

  // Bloqueio visual: o middleware também bloqueia as operações no backend.
  if (usuarioLogado.troca_obrigatoria) {
    return (
      <main style={{ minHeight: "100vh", padding: "32px 18px", background: "#f2f5f1", color: "#173b2b" }}>
        <div style={{ maxWidth: "660px", margin: "0 auto", display: "grid", gap: "18px" }}>
          <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
            <strong style={{ color: "#174b36", fontSize: "22px" }}>SuportCash</strong>
            <button className="secondary-button" onClick={sair}>Sair</button>
          </header>
          <div style={{ padding: "18px 20px", borderLeft: "4px solid #c5aa64", background: "#fff", borderRadius: "12px", lineHeight: 1.5 }}>
            <h2 style={{ margin: "0 0 8px", color: "#174b36" }}>Alteração de senha obrigatória</h2>
            <p style={{ margin: 0 }}>Olá, {usuarioLogado.nome}. Você está utilizando uma senha temporária ou redefinida pelo administrador. Escolha sua senha pessoal antes de acessar as demais funcionalidades.</p>
          </div>
          <MinhaConta
            usuario={usuarioLogado}
            apiFetch={apiFetch}
            onSenhaAlterada={atualizarSessaoDepoisDeSenha}
            obrigatoria
          />
        </div>
      </main>
    );
  }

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
            <h1>
              SuportCash
            </h1>

            <span>
              soluções financeiras
              & consultoria
            </span>
          </div>
        </div>

        <nav className="menu" aria-label="Navegação principal">
          <button className={`menu-item ${tela === "inicio" ? "active" : ""}`} onClick={abrirTelaInicio}>
            <span className="menu-icon">⌂</span><span>Painel</span>
          </button>
          <button className={`menu-item ${tela === "clientes" ? "active" : ""}`} onClick={abrirTelaClientes}>
            <span className="menu-icon">♙</span><span>Clientes</span>
          </button>

          <div className="menu-group">
            <button
              className={`menu-item menu-group-trigger ${["busca_cliente", "digitacao", "contratos", "documentos_assinados", "documentos", "historico"].includes(tela) ? "active" : ""}`}
              onClick={() => setOperacoesAbertas((aberta) => !aberta)}
              aria-expanded={operacoesAbertas}
            >
              <span className="menu-icon">▤</span><span>Operações</span>
              <span className={`menu-chevron ${operacoesAbertas ? "open" : ""}`}>⌄</span>
            </button>
            {operacoesAbertas && <div className="submenu">
              <button className={`submenu-item ${tela === "busca_cliente" ? "active" : ""}`} onClick={() => { setTela("busca_cliente"); setMensagem(""); }}>Busca de cliente</button>
              {podeVerDigitacao && <button className={`submenu-item ${tela === "digitacao" ? "active" : ""}`} onClick={() => { setTela("digitacao"); setMensagem(""); }}>Digitação</button>}
              {podeVerContratos && <button className={`submenu-item ${tela === "contratos" ? "active" : ""}`} onClick={() => { setTela("contratos"); setMensagem(""); }}>Contratos</button>}
              {podeVerDocumentosAssinados && <button className={`submenu-item ${tela === "documentos_assinados" ? "active" : ""}`} onClick={() => { setTela("documentos_assinados"); setMensagem(""); }}>Documentos assinados</button>}
              {podeEditar && <button className={`submenu-item ${tela === "documentos" ? "active" : ""}`} onClick={abrirTelaDocumentos}>Gerar documentos</button>}
              {podeVerHistorico && <button className={`submenu-item ${tela === "historico" ? "active" : ""}`} onClick={abrirTelaHistorico}>Histórico</button>}
            </div>}
          </div>

          {podeVerAgendamentos && <button className={`menu-item ${tela === "agendamentos" ? "active" : ""}`} onClick={abrirTelaAgendamentos}>
            <span className="menu-icon">◷</span><span>Agendamentos</span>
          </button>}
          {administrador && <button className={`menu-item ${tela === "equipe" ? "active" : ""}`} onClick={abrirTelaEquipe}>
            <span className="menu-icon">♧</span><span>Equipe</span>
          </button>}
          {administrador && <button className={`menu-item ${tela === "ajustes" ? "active" : ""}`} onClick={abrirTelaAjustes}>
            <span className="menu-icon">⚙</span><span>Configurações</span>
          </button>}
          <div className="menu-spacer" />
          <button className={`menu-item ${tela === "minha_conta" ? "active" : ""}`} onClick={abrirMinhaConta}>
            <span className="menu-icon">◉</span><span>Minha conta</span>
          </button>
        </nav>
      </aside>

      <main className="content">
        <header className="topbar">
          <div>
            <span className="topbar-tag">
              SuportCash Interno
            </span>

            <h2>
              {
                titulosTela[
                  tela
                ]
              }
            </h2>

            {tela !== "agendamentos" && (
              <p>{subtitulosTela[tela]}</p>
            )}
          </div>

          <div className="user-area" style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <span>
              {usuarioLogado?.nome} · {nomeNivelAcesso(usuarioLogado.nivel_acesso)}
            </span>
            <button className="secondary-button" onClick={sair}>
              Sair
            </button>
          </div>
        </header>

        {tela === "minha_conta" && (
          <MinhaConta
            usuario={usuarioLogado}
            apiFetch={apiFetch}
            onSenhaAlterada={atualizarSessaoDepoisDeSenha}
          />
        )}

        {tela === "ajustes" && administrador && (
          <Ajustes apiFetch={apiFetch} />
        )}

        {tela === "inicio" && (
          <Painel apiFetch={apiFetch} apiUrl={API_URL} />
        )}

        {tela ===
          "busca_cliente" && (
          <section className="dashboard">
            <div className="hero-panel">
              <div className="hero-panel-content">
                <span className="hero-kicker">
                  Painel operacional
                </span>

                <h3>
                  Gestão rápida de
                  clientes e
                  documentos
                </h3>

                <p>
                  Centralize buscas,
                  mantenha os
                  cadastros
                  organizados e gere
                  os principais
                  documentos da
                  operação com mais
                  agilidade e
                  padronização.
                </p>
              </div>

              <div className="hero-info-grid">
                <div className="hero-info-card">
                  <span>
                    Cliente em foco
                  </span>

                  <strong>
                    {cliente
                      ? cliente.nome
                      : "Nenhum selecionado"}
                  </strong>

                  <small>
                    {cliente
                      ? formatarCpf(
                          cliente.cpf
                        )
                      : "Busque um cliente para visualizar os dados"}
                  </small>
                </div>

                <div className="hero-info-card">
                  <span>
                    Documentos
                    disponíveis
                  </span>

                  <strong>
                    4 modelos
                  </strong>

                  <small>
                    Contrato, Recibo,
                    Portabilidade e
                    Acompanhamento
                  </small>
                </div>

                <div className="hero-info-card">
                  <span>
                    Status do sistema
                  </span>

                  <strong>
                    Operacional
                  </strong>

                  <small>
                    Frontend e backend
                    prontos para uso
                    interno
                  </small>
                </div>
              </div>
            </div>

            <div className="overview-grid">
              <div className="overview-card overview-card-highlight">
                <span>
                  Cliente selecionado
                </span>

                <strong>
                  {cliente
                    ? cliente.nome
                    : "Nenhum cliente"}
                </strong>

                <small>
                  {cliente
                    ? formatarCpf(
                        cliente.cpf
                      )
                    : "Busque um CPF para continuar"}
                </small>
              </div>

              <div className="overview-card">
                <span>
                  Clientes em memória
                </span>

                <strong>
                  {clientes.length}
                </strong>

                <small>
                  Atualizados ao abrir
                  a tela Clientes
                </small>
              </div>

              <div className="overview-card">
                <span>
                  Documentos marcados
                </span>

                <strong>
                  {
                    documentosSelecionados.length
                  }
                </strong>

                <small>
                  Seleção atual para
                  geração
                </small>
              </div>
            </div>

            <div className="welcome">
              <div>
                <h3>
                  Busca rápida de
                  clientes
                </h3>

                <p>
                  Localize um cliente
                  pelo CPF ou inicie
                  um novo cadastro.
                </p>
              </div>

{podeEditar && (
              <button
                className="primary-button"
                onClick={
                  abrirNovoCliente
                }
              >
                + Novo cliente
              </button>
              )}
            </div>

            <div className="search-card">
              <label htmlFor="cpf">
                Buscar cliente por
                CPF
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
                    setCpf(
                      formatarCpf(
                        e.target
                          .value
                      )
                    )
                  }
                  onKeyDown={(e) => {
                    if (
                      e.key ===
                      "Enter"
                    ) {
                      buscarCliente();
                    }
                  }}
                />

                <button
                  className="search-button"
                  onClick={
                    buscarCliente
                  }
                  disabled={
                    carregando
                  }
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
                  <h3>
                    Ficha rápida do
                    cliente
                  </h3>

                  <p>
                    Resumo dos
                    principais dados
                    para atendimento
                    imediato.
                  </p>
                </div>
              </div>

              {!cliente &&
                !mensagem && (
                <div className="empty-state">
                  Nenhum cliente
                  carregado ainda.
                </div>
              )}

              {cliente && (
                <div className="client-result">
                  <div className="client-main">
                    <div>
                      <span className="client-label">
                        Nome
                      </span>

                      <strong>
                        {
                          cliente.nome
                        }
                      </strong>
                    </div>

                    <div>
                      <span className="client-label">
                        CPF
                      </span>

                      <strong>
                        {formatarCpf(
                          cliente.cpf
                        )}
                      </strong>
                    </div>
                  </div>

                  <div className="client-grid">
                    <div>
                      <span>
                        RG / CIN
                      </span>

                      <strong>
                        {cliente.rg ||
                          "-"}
                      </strong>
                    </div>

                    <div>
                      <span>
                        Benefício INSS
                      </span>

                      <strong>
                        {cliente.beneficio_inss ||
                          "-"}
                      </strong>
                    </div>

                    <div>
                      <span>
                        Telefone
                      </span>

                      <strong>
                        {cliente.telefone
                          ? formatarTelefone(
                              cliente.telefone
                            )
                          : "-"}
                      </strong>
                    </div>

                    <div>
                      <span>
                        Cidade
                      </span>

                      <strong>
                        {cliente.cidade
                          ? `${
                              cliente.cidade
                            }${
                              cliente.uf
                                ? ` - ${cliente.uf}`
                                : ""
                            }`
                          : "-"}
                      </strong>
                    </div>
                  </div>

                  {cliente.possui_representante_legal && (
                    <div style={{
                      marginTop: "18px",
                      padding: "14px 18px",
                      background: "rgba(192, 158, 74, 0.08)",
                      border: "1px solid rgba(192, 158, 74, 0.22)",
                      borderRadius: "12px",
                    }}>
                      <strong style={{ display: "block", marginBottom: "9px" }}>
                        Representante legal
                      </strong>
                      <div className="client-grid">
                        <div><span>Nome</span><strong>{cliente.representante_nome || "-"}</strong></div>
                        <div><span>CPF</span><strong>{cliente.representante_cpf ? formatarCpf(cliente.representante_cpf) : "-"}</strong></div>
                        <div><span>Telefone</span><strong>{cliente.representante_telefone ? formatarTelefone(cliente.representante_telefone) : "-"}</strong></div>
                      </div>
                    </div>
                  )}

                  <div className="client-actions">
{podeEditar && (
                    <button
                      className="secondary-button"
                      onClick={
                        abrirEdicaoCliente
                      }
                    >
                      Editar cliente
                    </button>
                    )}

{podeEditar && (
                    <button
                      className="primary-button"
                      onClick={
                        abrirTelaDocumentos
                      }
                    >
                      Gerar documentos
                    </button>
                    )}
                  </div>

                  {podeEditar && (
                    <ContratosAssinados clienteId={cliente.id} apiFetch={apiFetch} apiUrl={API_URL} />
                  )}
                </div>
              )}
            </div>
          </section>
        )}


        {tela ===
          "clientes" && (
          <section className="dashboard">
            <div className="welcome">
              <div>
                <h3>
                  Base de clientes
                </h3>

                <p>
                  Consulte, filtre e
                  acesse rapidamente
                  o cadastro
                  desejado.
                </p>
              </div>

{podeEditar && (
              <button
                className="primary-button"
                onClick={
                  abrirNovoCliente
                }
              >
                + Novo cliente
              </button>
              )}
            </div>

            <div className="search-card">
              <label>
                Buscar por nome ou
                CPF
              </label>

              <div className="search-row">
                <input
                  type="text"
                  placeholder="Digite o nome ou CPF..."
                  value={
                    buscaLista
                  }
                  onChange={(e) =>
                    setBuscaLista(
                      e.target
                        .value
                    )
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
                  <h3>
                    Clientes
                    cadastrados
                  </h3>

                  <span>
                    {
                      clientesFiltrados.length
                    }{" "}
                    cliente
                    {clientesFiltrados.length !==
                    1
                      ? "s"
                      : ""}
                  </span>
                </div>

                <button
                  className="secondary-button"
                  onClick={
                    carregarClientes
                  }
                >
                  Atualizar
                </button>
              </div>

              {carregandoClientes ? (
                <div className="empty-state">
                  Carregando
                  clientes...
                </div>
              ) : clientesFiltrados.length ===
                0 ? (
                <div className="empty-state">
                  Nenhum cliente
                  encontrado.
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
                      {clientesFiltrados.map(
                        (
                          item
                        ) => (
                          <tr
                            key={
                              item.id
                            }
                          >
                            <td>
                              <strong>
                                {
                                  item.nome
                                }
                              </strong>
                            </td>

                            <td>
                              {formatarCpf(
                                item.cpf
                              )}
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
                                ? `${
                                    item.cidade
                                  }${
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
                                  abrirFicha(
                                    item
                                  )
                                }
                              >
                                Abrir ficha
                              </button>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {tela === "digitacao" && podeVerDigitacao && (
          <Digitacao apiFetch={apiFetch} apiUrl={API_URL} podeGerenciar={Boolean(podeGerenciarDigitacao)} />
        )}

        {tela === "contratos" && podeVerContratos && (
          <GestaoContratos apiFetch={apiFetch} apiUrl={API_URL} />
        )}

        {tela === "documentos_assinados" && podeVerDocumentosAssinados && (
          <DocumentosAssinados apiFetch={apiFetch} apiUrl={API_URL} />
        )}

        {tela === "agendamentos" && podeVerAgendamentos && (
          <Agendamentos
            apiFetch={apiFetch}
            podeAgendar={podeAgendar}
            podeAlterarStatus={podeAlterarStatusAgendamento}
          />
        )}

        {tela ===
          "equipe" && administrador && (
          <section className="dashboard">
            <div className="welcome">
              <div>
                <h3>
                  Equipe SuportCash
                </h3>

                <p>
                  Cadastre os usuários do sistema, defina seus níveis de acesso e mantenha a equipe atualizada.
                </p>
              </div>

              <button
                className="primary-button"
                onClick={
                  abrirNovoMembro
                }
              >
                + Novo membro
              </button>
            </div>

            <div className="overview-grid">
              <div className="overview-card overview-card-highlight">
                <span>
                  Total de membros
                </span>

                <strong>
                  {
                    equipe.length
                  }
                </strong>

                <small>
                  Usuários cadastrados
                </small>
              </div>

              <div className="overview-card">
                <span>
                  Ativos
                </span>

                <strong>
                  {
                    equipe.filter(
                      (membro) =>
                        membro.ativo
                    ).length
                  }
                </strong>

                <small>
                  Com acesso liberado
                </small>
              </div>

              <div className="overview-card">
                <span>
                  Administradores
                </span>

                <strong>
                  {
                    equipe.filter(
                      (membro) =>
                        membro.nivel_acesso ===
                        "administrador"
                    ).length
                  }
                </strong>

                <small>
                  Acesso administrativo
                </small>
              </div>
            </div>

            <div className="search-card">
              <label>
                Buscar membro
              </label>

              <div className="search-row">
                <input
                  type="text"
                  placeholder="Nome, usuário, cargo ou nível de acesso..."
                  value={
                    buscaEquipe
                  }
                  onChange={(e) =>
                    setBuscaEquipe(
                      e.target.value
                    )
                  }
                />

                <button
                  className="secondary-button"
                  onClick={
                    carregarEquipe
                  }
                  disabled={
                    carregandoEquipe
                  }
                >
                  {carregandoEquipe
                    ? "Atualizando..."
                    : "Atualizar"}
                </button>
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
                  <h3>
                    Membros cadastrados
                  </h3>

                  <span>
                    {
                      equipeFiltrada.length
                    }{" "}
                    membro
                    {equipeFiltrada.length !==
                    1
                      ? "s"
                      : ""}
                  </span>
                </div>
              </div>

              {carregandoEquipe ? (
                <div className="empty-state">
                  Carregando equipe...
                </div>
              ) : equipeFiltrada.length ===
                0 ? (
                <div className="empty-state">
                  Nenhum membro encontrado.
                </div>
              ) : (
                <div className="table-wrapper">
                  <table className="clients-table">
                    <thead>
                      <tr>
                        <th>Nome</th>
                        <th>Usuário</th>
                        <th>Cargo</th>
                        <th>Acesso</th>
                        <th>Status</th>
                        <th></th>
                      </tr>
                    </thead>

                    <tbody>
                      {equipeFiltrada.map(
                        (membro) => (
                          <tr
                            key={
                              membro.id
                            }
                          >
                            <td>
                              <strong>
                                {
                                  membro.nome
                                }
                              </strong>
                            </td>

                            <td>
                              {
                                membro.usuario
                              }
                            </td>

                            <td>
                              {membro.cargo ||
                                "-"}
                            </td>

                            <td>
                              <span
                                style={{
                                  display:
                                    "inline-flex",
                                  padding:
                                    "6px 10px",
                                  borderRadius:
                                    "999px",
                                  fontWeight:
                                    700,
                                  fontSize:
                                    "12px",
                                  background:
                                    membro.nivel_acesso ===
                                    "administrador"
                                      ? "rgba(197, 168, 90, 0.16)"
                                      : "rgba(15, 79, 52, 0.08)",
                                }}
                              >
                                {nomeNivelAcesso(
                                  membro.nivel_acesso
                                )}
                              </span>
                            </td>

                            <td>
                              <span
                                style={{
                                  display:
                                    "inline-flex",
                                  padding:
                                    "6px 10px",
                                  borderRadius:
                                    "999px",
                                  fontWeight:
                                    700,
                                  fontSize:
                                    "12px",
                                  background:
                                    membro.ativo
                                      ? "rgba(24, 132, 79, 0.10)"
                                      : "rgba(150, 150, 150, 0.12)",
                                }}
                              >
                                {membro.ativo
                                  ? "Ativo"
                                  : "Inativo"}
                              </span>
                              {membro.troca_obrigatoria && (
                                <span style={{ display: "block", marginTop: "5px", fontSize: "11px", color: "#8f6d24", fontWeight: 700 }}>
                                  Senha provisória
                                </span>
                              )}
                            </td>

                            <td className="table-action">
                              <div
                                style={{
                                  display:
                                    "flex",
                                  gap:
                                    "8px",
                                  justifyContent:
                                    "flex-end",
                                  flexWrap:
                                    "wrap",
                                }}
                              >
                                <button
                                  className="small-button"
                                  onClick={() =>
                                    abrirEdicaoMembro(
                                      membro
                                    )
                                  }
                                >
                                  Editar
                                </button>

                                <button
                                  className="small-button"
                                  onClick={() =>
                                    alterarStatusMembro(
                                      membro
                                    )
                                  }
                                  disabled={
                                    alterandoStatusEquipeId ===
                                    membro.id
                                  }
                                >
                                  {alterandoStatusEquipeId ===
                                  membro.id
                                    ? "Salvando..."
                                    : membro.ativo
                                    ? "Desativar"
                                    : "Ativar"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {tela ===
          "historico" && podeVerHistorico && (
          <section className="dashboard">
            <div className="welcome">
              <div>
                <h3>
                  Histórico de gerações
                </h3>

                <p>
                  Consulte os documentos gerados e baixe novamente os arquivos salvos.
                </p>
              </div>

              <button
                className="secondary-button"
                onClick={
                  carregarHistorico
                }
                disabled={
                  carregandoHistorico
                }
              >
                {carregandoHistorico
                  ? "Atualizando..."
                  : "Atualizar"}
              </button>
            </div>

            <div className="search-card">
              <div className="form-grid">
                <div className="form-group">
                  <label>
                    Buscar por cliente, CPF ou documento
                  </label>

                  <input
                    type="text"
                    placeholder="Pesquisar por nome, CPF ou tipo de documento..."
                    value={
                      buscaHistorico
                    }
                    onChange={(e) =>
                      setBuscaHistorico(
                        e.target.value
                      )
                    }
                  />
                </div>

                <div className="form-group">
                  <label>
                    Filtrar por documento
                  </label>

                  <select
                    value={
                      filtroDocumentoHistorico
                    }
                    onChange={(e) =>
                      setFiltroDocumentoHistorico(
                        e.target.value
                      )
                    }
                  >
                    <option value="">
                      Todos
                    </option>

                    <option value="Contrato">
                      Contrato
                    </option>

                    <option value="Recibo">
                      Recibo
                    </option>

                    <option value="Portabilidade">
                      Portabilidade
                    </option>

                    <option value="Acompanhamento">
                      Acompanhamento Presencial
                    </option>
                  </select>
                </div>
              </div>

              {mensagem && (
                <div className="message">
                  {mensagem}
                </div>
              )}
            </div>

            <div className="overview-grid">
              <div className="overview-card overview-card-highlight">
                <span>
                  Registros encontrados
                </span>

                <strong>
                  {
                    historicoFiltrado.length
                  }
                </strong>

                <small>
                  Conforme os filtros atuais
                </small>
              </div>

              <div className="overview-card">
                <span>
                  PDFs
                </span>

                <strong>
                  {
                    historicoFiltrado.filter(
                      (item) =>
                        item.tipo_arquivo
                          .toUpperCase() ===
                        "PDF"
                    ).length
                  }
                </strong>

                <small>
                  Gerações individuais
                </small>
              </div>

              <div className="overview-card">
                <span>
                  ZIPs
                </span>

                <strong>
                  {
                    historicoFiltrado.filter(
                      (item) =>
                        item.tipo_arquivo
                          .toUpperCase() ===
                        "ZIP"
                    ).length
                  }
                </strong>

                <small>
                  Gerações múltiplas
                </small>
              </div>
            </div>

            <div className="clients-card">
              <div className="clients-list-header">
                <div>
                  <h3>
                    Documentos gerados
                  </h3>

                  <span>
                    Do mais recente para o mais antigo
                  </span>
                </div>
              </div>

              {carregandoHistorico ? (
                <div className="empty-state">
                  Carregando histórico...
                </div>
              ) : historicoFiltrado.length ===
                0 ? (
                <div className="empty-state">
                  Nenhum registro encontrado.
                </div>
              ) : (
                <div className="table-wrapper">
                  <table className="clients-table">
                    <thead>
                      <tr>
                        <th>Data / hora</th>
                        <th>Cliente</th>
                        <th>CPF</th>
                        <th>Documento(s)</th>
                        <th>Tipo</th>
                        <th></th>
                      </tr>
                    </thead>

                    <tbody>
                      {historicoFiltrado.map(
                        (item) => (
                          <tr
                            key={
                              item.id
                            }
                          >
                            <td>
                              {formatarDataHora(
                                item.data_geracao
                              )}
                            </td>

                            <td>
                              <strong>
                                {
                                  item.cliente_nome
                                }
                              </strong>
                            </td>

                            <td>
                              {formatarCpf(
                                item.cliente_cpf
                              )}
                            </td>

                            <td>
                              {
                                item.documentos
                              }
                            </td>

                            <td>
                              <strong>
                                {
                                  item.tipo_arquivo
                                }
                              </strong>
                            </td>

                            <td className="table-action">
                              <button
                                className="small-button"
                                onClick={() =>
                                  baixarArquivoHistorico(
                                    item
                                  )
                                }
                                disabled={
                                  baixandoHistoricoId ===
                                  item.id
                                }
                              >
                                {baixandoHistoricoId ===
                                item.id
                                  ? "Baixando..."
                                  : "Baixar novamente"}
                              </button>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {tela ===
          "documentos" &&
          podeEditar &&
          cliente && (
            <section className="dashboard">
              <div className="documents-header">
                <button
                  className="back-button"
                  onClick={
                    abrirTelaInicio
                  }
                >
                  ← Voltar ao painel
                </button>

                <h3>
                  Geração de documentos
                </h3>

                <p>
                  Selecione um ou mais documentos e preencha os dados específicos da operação.
                </p>
              </div>

              <div className="selected-client-card">
                <div>
                  <span>
                    Cliente selecionado
                  </span>

                  <strong>
                    {
                      cliente.nome
                    }
                  </strong>
                </div>

                <div>
                  <span>
                    CPF
                  </span>

                  <strong>
                    {formatarCpf(
                      cliente.cpf
                    )}
                  </strong>
                </div>

                <button
                  className="secondary-button"
                  onClick={
                    abrirTelaClientes
                  }
                >
                  Trocar cliente
                </button>
              </div>

              <div className="documents-section">
                <h3>
                  Documentos disponíveis
                </h3>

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
                      alternarDocumento(
                        "contrato"
                      )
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
                      Contrato de consultoria administrativa e financeira.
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
                      alternarDocumento(
                        "recibo"
                      )
                    }
                  >
                    <div className="document-check">
                      {documentosSelecionados.includes(
                        "recibo"
                      )
                        ? "✓"
                        : ""}
                    </div>

                    <h4>
                      Recibo
                    </h4>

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
                      Selecione os serviços contratados e informe os dados financeiros do contrato.
                    </p>
                  </div>

                  <h4 className="form-section-title">
                    Serviços contratados
                  </h4>

                  <div
                    style={{
                      display:
                        "flex",
                      gap:
                        "10px",
                      flexWrap:
                        "wrap",
                      marginBottom:
                        "18px",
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
                      onClick={
                        limparServicosContrato
                      }
                    >
                      Limpar seleção
                    </button>
                  </div>

                  <div
                    style={{
                      display:
                        "grid",
                      gridTemplateColumns:
                        "repeat(2, minmax(0, 1fr))",
                      gap:
                        "10px 18px",
                    }}
                  >
                    {servicosContrato.map(
                      (
                        servico
                      ) => (
                        <label
                          key={
                            servico.id
                          }
                          style={{
                            display:
                              "flex",
                            gap:
                              "9px",
                            alignItems:
                              "flex-start",
                            padding:
                              "10px 12px",
                            border:
                              "1px solid rgba(197, 168, 90, 0.20)",
                            borderRadius:
                              "10px",
                            background:
                              dadosContrato.servicos.includes(
                                servico.id
                              )
                                ? "rgba(197, 168, 90, 0.09)"
                                : "#fff",
                            cursor:
                              "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={
                              dadosContrato.servicos.includes(
                                servico.id
                              )
                            }
                            onChange={() =>
                              alternarServicoContrato(
                                servico.id
                              )
                            }
                          />

                          <span>
                            {
                              servico.label
                            }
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
                          setDadosContrato(
                            {
                              ...dadosContrato,

                              outros_servicos:
                                e.target.value,
                            }
                          )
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
                          setDadosContrato(
                            {
                              ...dadosContrato,

                              valor_remuneracao:
                                formatarMoeda(
                                  e.target.value
                                ),
                            }
                          )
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
                          setDadosContrato(
                            {
                              ...dadosContrato,

                              data_contrato:
                                e.target.value,
                            }
                          )
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              {documentosSelecionados.includes(
                "recibo"
              ) && (
                <div className="operation-card">
                  <div className="operation-title">
                    <h3>
                      Dados do Recibo
                    </h3>

                    <p>
                      Informe os serviços realizados e os dados do pagamento.
                    </p>
                  </div>

                  <h4 className="form-section-title">
                    Serviços realizados
                  </h4>

                  <div
                    style={{
                      display:
                        "flex",
                      gap:
                        "10px",
                      flexWrap:
                        "wrap",
                      marginBottom:
                        "18px",
                    }}
                  >
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={
                        selecionarTodosServicosRecibo
                      }
                    >
                      Selecionar todos
                    </button>

                    <button
                      type="button"
                      className="secondary-button"
                      onClick={
                        limparServicosRecibo
                      }
                    >
                      Limpar seleção
                    </button>
                  </div>

                  <div
                    style={{
                      display:
                        "grid",
                      gridTemplateColumns:
                        "repeat(2, minmax(0, 1fr))",
                      gap:
                        "10px 18px",
                    }}
                  >
                    {servicosContrato.map(
                      (
                        servico
                      ) => (
                        <label
                          key={
                            `recibo-${servico.id}`
                          }
                          style={{
                            display:
                              "flex",
                            gap:
                              "9px",
                            alignItems:
                              "flex-start",
                            padding:
                              "10px 12px",
                            border:
                              "1px solid rgba(197, 168, 90, 0.20)",
                            borderRadius:
                              "10px",
                            background:
                              dadosRecibo.servicos.includes(
                                servico.id
                              )
                                ? "rgba(197, 168, 90, 0.09)"
                                : "#fff",
                            cursor:
                              "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={
                              dadosRecibo.servicos.includes(
                                servico.id
                              )
                            }
                            onChange={() =>
                              alternarServicoRecibo(
                                servico.id
                              )
                            }
                          />

                          <span>
                            {
                              servico.label
                            }
                          </span>
                        </label>
                      )
                    )}
                  </div>

                  <h4 className="form-section-title">
                    Pagamento
                  </h4>

                  <div className="form-grid">
                    <div className="form-group full">
                      <label>
                        Outros serviços
                      </label>

                      <input
                        placeholder="Opcional"
                        value={
                          dadosRecibo.outros_servicos
                        }
                        onChange={(e) =>
                          setDadosRecibo(
                            {
                              ...dadosRecibo,

                              outros_servicos:
                                e.target.value,
                            }
                          )
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        Valor recebido
                      </label>

                      <input
                        placeholder="R$ 0,00"
                        value={
                          dadosRecibo.valor_recebido
                        }
                        onChange={(e) =>
                          setDadosRecibo(
                            {
                              ...dadosRecibo,

                              valor_recebido:
                                formatarMoeda(
                                  e.target.value
                                ),
                            }
                          )
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        Valor por extenso
                      </label>

                      <input
                        placeholder="Ex.: mil e quinhentos reais"
                        value={
                          dadosRecibo.valor_extenso
                        }
                        onChange={(e) =>
                          setDadosRecibo(
                            {
                              ...dadosRecibo,

                              valor_extenso:
                                e.target.value,
                            }
                          )
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        Forma de pagamento
                      </label>

                      <select
                        value={
                          dadosRecibo.forma_pagamento
                        }
                        onChange={(e) => {
                          const valor =
                            e.target.value as
                              | "dinheiro"
                              | "pix"
                              | "";

                          setDadosRecibo(
                            {
                              ...dadosRecibo,

                              forma_pagamento:
                                valor,

                              identificacao_pix:
                                valor ===
                                "pix"
                                  ? dadosRecibo.identificacao_pix
                                  : "",
                            }
                          );
                        }}
                      >
                        <option value="">
                          Selecione
                        </option>

                        <option value="dinheiro">
                          Dinheiro
                        </option>

                        <option value="pix">
                          PIX
                        </option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>
                        Data do pagamento
                      </label>

                      <input
                        type="date"
                        value={
                          dadosRecibo.data_pagamento
                        }
                        onChange={(e) =>
                          setDadosRecibo(
                            {
                              ...dadosRecibo,

                              data_pagamento:
                                e.target.value,
                            }
                          )
                        }
                      />
                    </div>

                    {dadosRecibo.forma_pagamento ===
                      "pix" && (
                      <div className="form-group full">
                        <label>
                          Identificação do PIX
                        </label>

                        <input
                          placeholder="Ex.: PIX recebido em nome da SuportCash"
                          value={
                            dadosRecibo.identificacao_pix
                          }
                          onChange={(e) =>
                            setDadosRecibo(
                              {
                                ...dadosRecibo,

                                identificacao_pix:
                                  e.target.value,
                              }
                            )
                          }
                        />
                      </div>
                    )}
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
                      <label>
                        Banco anterior
                      </label>

                      <input
                        value={
                          dadosPortabilidade.banco_anterior
                        }
                        onChange={(e) =>
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              banco_anterior:
                                e.target.value,
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              contrato_anterior:
                                e.target.value,
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              parcela_anterior:
                                formatarMoeda(
                                  e.target.value
                                ),
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              total_parcelas_anterior:
                                somenteNumeros(
                                  e.target.value
                                ).slice(
                                  0,
                                  3
                                ),
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              parcelas_pagas:
                                somenteNumeros(
                                  e.target.value
                                ).slice(
                                  0,
                                  3
                                ),
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              saldo_devedor:
                                formatarMoeda(
                                  e.target.value
                                ),
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              banco_novo:
                                e.target.value,
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              contrato_novo:
                                e.target.value,
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              total_parcelas_novo:
                                somenteNumeros(
                                  e.target.value
                                ).slice(
                                  0,
                                  3
                                ),
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              parcela_nova:
                                formatarMoeda(
                                  e.target.value
                                ),
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              valor_liberado:
                                formatarMoeda(
                                  e.target.value
                                ),
                            }
                          )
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
                          setDadosPortabilidade(
                            {
                              ...dadosPortabilidade,

                              data_prevista:
                                e.target.value,
                            }
                          )
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              {documentosSelecionados.includes(
                "acompanhamento"
              ) && (
                <div className="operation-card">
                  <div className="operation-title">
                    <h3>
                      Dados do Acompanhamento Presencial
                    </h3>

                    <p>
                      Preencha os dados do preposto e da diligência.
                    </p>
                  </div>

                  <h4 className="form-section-title">
                    Preposto da SuportCash
                  </h4>

                  <div className="form-grid">
                    <div className="form-group full">
                      <label>
                        Nome do preposto
                      </label>

                      <input
                        placeholder="Nome completo"
                        value={
                          dadosAcompanhamento.nome_preposto
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            nome_preposto:
                              formatarNome(
                                e.target.value
                              ),
                          })
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        CPF do preposto
                      </label>

                      <input
                        inputMode="numeric"
                        placeholder="000.000.000-00"
                        maxLength={14}
                        value={
                          dadosAcompanhamento.cpf_preposto
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            cpf_preposto:
                              formatarCpf(
                                e.target.value
                              ),
                          })
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        RG / CIN do preposto
                      </label>

                      <input
                        value={
                          dadosAcompanhamento.rg_preposto
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            rg_preposto:
                              formatarRg(
                                e.target.value
                              ),
                          })
                        }
                      />
                    </div>

                    <div className="form-group full">
                      <label>
                        Cargo / função
                      </label>

                      <input
                        placeholder="Ex.: Consultora"
                        value={
                          dadosAcompanhamento.cargo_preposto
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            cargo_preposto:
                              e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <h4 className="form-section-title">
                    Dados da diligência
                  </h4>

                  <div className="form-grid">
                    <div className="form-group full">
                      <label>
                        Órgão / instituição
                      </label>

                      <input
                        placeholder="Ex.: Banco do Brasil"
                        value={
                          dadosAcompanhamento.orgao_instituicao
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            orgao_instituicao:
                              e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="form-group full">
                      <label>
                        Local
                      </label>

                      <input
                        placeholder="Ex.: Campina Grande/PB"
                        value={
                          dadosAcompanhamento.local
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            local:
                              e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        Data da diligência
                      </label>

                      <input
                        type="date"
                        value={
                          dadosAcompanhamento.data_diligencia
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            data_diligencia:
                              e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        Horário
                      </label>

                      <input
                        type="time"
                        value={
                          dadosAcompanhamento.horario
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            horario:
                              e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="form-group full">
                      <label>
                        Finalidade
                      </label>

                      <textarea
                        rows={4}
                        placeholder="Descreva a finalidade da diligência."
                        value={
                          dadosAcompanhamento.finalidade
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            finalidade:
                              e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        Vigência
                      </label>

                      <select
                        value={
                          dadosAcompanhamento.vigencia
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            vigencia:
                              e.target.value as
                                | "diligencia"
                                | "12_meses"
                                | "",
                          })
                        }
                      >
                        <option value="">
                          Selecione
                        </option>

                        <option value="diligencia">
                          Apenas para esta diligência
                        </option>

                        <option value="12_meses">
                          Pelo período de 12 meses
                        </option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>
                        Data do documento
                      </label>

                      <input
                        type="date"
                        value={
                          dadosAcompanhamento.data_documento
                        }
                        onChange={(e) =>
                          setDadosAcompanhamento({
                            ...dadosAcompanhamento,

                            data_documento:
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
                  onClick={
                    abrirTelaInicio
                  }
                  disabled={
                    gerandoDocumentos
                  }
                >
                  Cancelar
                </button>

                <button
                  className="primary-button"
                  onClick={
                    continuarGeracao
                  }
                  disabled={
                    gerandoDocumentos
                  }
                >
                  {gerandoDocumentos
                    ? "Gerando..."
                    : "Gerar documentos"}
                </button>
              </div>
            </section>
          )}
      </main>

      {mostrarFormularioEquipe && administrador && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <div>
                <h3>
                  {modoEdicaoEquipe
                    ? "Editar membro"
                    : "Novo membro"}
                </h3>

                <p>
                  {modoEdicaoEquipe
                    ? "Edite os dados. Ao definir outra senha, ela será temporária e o funcionário precisará trocá-la no próximo acesso."
                    : "Defina uma senha temporária; o funcionário criará sua própria senha no primeiro acesso."}
                </p>
              </div>

              <button
                className="close-button"
                onClick={
                  fecharFormularioEquipe
                }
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
                  maxLength={120}
                  value={
                    formEquipe.nome
                  }
                  onChange={(e) =>
                    setFormEquipe({
                      ...formEquipe,

                      nome:
                        e.target.value,
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>
                  Usuário
                </label>

                <input
                  maxLength={50}
                  placeholder="Ex.: maria"
                  value={
                    formEquipe.usuario
                  }
                  onChange={(e) =>
                    setFormEquipe({
                      ...formEquipe,

                      usuario:
                        e.target.value
                          .toLowerCase()
                          .replace(
                            /\s/g,
                            ""
                          ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>
                  Cargo
                </label>

                <input
                  maxLength={100}
                  placeholder="Ex.: Consultora"
                  value={
                    formEquipe.cargo
                  }
                  onChange={(e) =>
                    setFormEquipe({
                      ...formEquipe,

                      cargo:
                        e.target.value,
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>
                  Nível de acesso
                </label>

                <select
                  value={
                    formEquipe.nivel_acesso
                  }
                  onChange={(e) =>
                    setFormEquipe({
                      ...formEquipe,

                      nivel_acesso:
                        e.target.value as FormEquipe["nivel_acesso"],
                    })
                  }
                >
                  <option value="administrador">
                    Administrador
                  </option>

                  <option value="consultor">
                    Consultor (clientes e PDFs)
                  </option>

                  <option value="telemarketing">
                    Telemarketing (agenda)
                  </option>

                  <option value="digitador">
                    Digitador (fila de contratos)
                  </option>

                </select>
              </div>

              <div className="form-group">
                <label>
                  {modoEdicaoEquipe
                    ? "Redefinir senha temporária (opcional)"
                    : "Senha temporária *"}
                </label>

                <input
                  type="password"
                  autoComplete="new-password"
                  maxLength={72}
                  placeholder={
                    modoEdicaoEquipe
                      ? "Preencha apenas para redefinir"
                      : "Mínimo de 8 caracteres"
                  }
                  value={
                    formEquipe.senha
                  }
                  onChange={(e) =>
                    setFormEquipe({
                      ...formEquipe,

                      senha:
                        e.target.value,
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>
                  Confirmar senha temporária
                </label>

                <input
                  type="password"
                  autoComplete="new-password"
                  maxLength={72}
                  value={
                    formEquipe.confirmar_senha
                  }
                  onChange={(e) =>
                    setFormEquipe({
                      ...formEquipe,

                      confirmar_senha:
                        e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <p style={{ color: "#54705d", fontSize: "13px", lineHeight: 1.5, marginTop: "14px" }}>
              {modoEdicaoEquipe
                ? "Ao redefinir a senha aqui, todas as sessões anteriores desse funcionário serão encerradas. Ele precisará trocar a senha provisória ao entrar novamente. Para manter a senha atual, deixe os dois campos de senha vazios."
                : "Compartilhe a senha provisória apenas com o funcionário, por um canal privado. No primeiro acesso, ele será obrigado a criar uma nova senha."}
            </p>

            <div
              style={{
                marginTop:
                  "18px",
                padding:
                  "14px 16px",
                borderRadius:
                  "12px",
                background:
                  "rgba(197, 168, 90, 0.08)",
                fontSize:
                  "13px",
                lineHeight:
                  1.5,
              }}
            >
              <strong>
                Níveis de acesso:
              </strong>{" "}
              Administrador gerencia tudo; Consultor cadastra clientes, gera PDFs e visualiza a agenda; Telemarketing marca e gerencia agendamentos; O backend confere essas permissões.
            </div>

            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={
                  fecharFormularioEquipe
                }
                disabled={
                  salvandoEquipe
                }
              >
                Cancelar
              </button>

              <button
                className="primary-button"
                onClick={
                  salvarMembroEquipe
                }
                disabled={
                  salvandoEquipe
                }
              >
                {salvandoEquipe
                  ? "Salvando..."
                  : modoEdicaoEquipe
                  ? "Salvar alterações"
                  : "Cadastrar membro"}
              </button>
            </div>
          </div>
        </div>
      )}

      {mostrarFormulario && podeEditar && (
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
                onClick={
                  fecharFormulario
                }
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

                      nome:
                        formatarNome(
                          e.target.value
                        ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>
                  CPF
                </label>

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

                      cpf:
                        formatarCpf(
                          e.target.value
                        ),
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>
                  RG / CIN
                </label>

                <input
                  maxLength={14}
                  value={
                    formCliente.rg
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,

                      rg:
                        formatarRg(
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
                <label>
                  CEP
                </label>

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

                      cep:
                        formatarCep(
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
                <label>
                  Número
                </label>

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
                <label>
                  Bairro
                </label>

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
                <label>
                  Cidade
                </label>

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
                <label>
                  UF
                </label>

                <input
                  placeholder="PB"
                  maxLength={2}
                  value={
                    formCliente.uf
                  }
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,

                      uf:
                        formatarUf(
                          e.target.value
                        ),
                    })
                  }
                />
              </div>

              <div className="form-group full" style={{
                marginTop: "10px",
                paddingTop: "20px",
                borderTop: "1px solid rgba(185, 159, 94, 0.35)",
              }}>
                <label style={{ display: "block", fontWeight: 700, marginBottom: "10px" }}>
                  O cliente possui representante legal? *
                </label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "22px" }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                    <input
                      type="radio"
                      name="representante-legal"
                      value="nao"
                      style={{ width: "auto", minWidth: "auto", margin: 0, accentColor: "#176145" }}
                      checked={!formCliente.possui_representante_legal}
                      onChange={() => setFormCliente({
                        ...formCliente,
                        possui_representante_legal: false,
                        representante_nome: "",
                        representante_cpf: "",
                        representante_telefone: "",
                      })}
                    />
                    Não
                  </label>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                    <input
                      type="radio"
                      name="representante-legal"
                      value="sim"
                      style={{ width: "auto", minWidth: "auto", margin: 0, accentColor: "#176145" }}
                      checked={formCliente.possui_representante_legal}
                      onChange={() => setFormCliente({
                        ...formCliente,
                        possui_representante_legal: true,
                      })}
                    />
                    Sim
                  </label>
                </div>
              </div>

              {formCliente.possui_representante_legal && (
                <>
                  <div className="form-group full">
                    <label htmlFor="representante-nome">Nome do representante legal *</label>
                    <input
                      id="representante-nome"
                      maxLength={120}
                      required
                      value={formCliente.representante_nome}
                      placeholder="Nome completo"
                      onChange={(e) => setFormCliente({
                        ...formCliente,
                        representante_nome: formatarNome(e.target.value),
                      })}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="representante-cpf">CPF do representante *</label>
                    <input
                      id="representante-cpf"
                      inputMode="numeric"
                      maxLength={14}
                      required
                      placeholder="000.000.000-00"
                      value={formCliente.representante_cpf}
                      onChange={(e) => setFormCliente({
                        ...formCliente,
                        representante_cpf: formatarCpf(e.target.value),
                      })}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="representante-telefone">Telefone do representante *</label>
                    <input
                      id="representante-telefone"
                      inputMode="numeric"
                      maxLength={15}
                      required
                      placeholder="(83) 99999-9999"
                      value={formCliente.representante_telefone}
                      onChange={(e) => setFormCliente({
                        ...formCliente,
                        representante_telefone: formatarTelefone(e.target.value),
                      })}
                    />
                  </div>
                </>
              )}
            </div>

            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={
                  fecharFormulario
                }
              >
                Cancelar
              </button>

              <button
                className="primary-button"
                onClick={
                  salvarCliente
                }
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
