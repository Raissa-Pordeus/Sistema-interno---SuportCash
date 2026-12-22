import { useEffect, useRef, useState, type FormEvent } from "react";
import "./ContratosAssinados.css";
const TAMANHO_MAXIMO = 15 * 1024 * 1024;

type ContratoAssinado = {
  id: number;
  cliente_id: number;
  nome_original: string;
  tipo_mime: string;
  tamanho_bytes: number;
  enviado_por_id: number;
  enviado_por_nome: string;
  enviado_em: string;
};

type Props = {
  clienteId: number;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  apiUrl: string;
};

function mensagemErro(erro: unknown, alternativa: string) {
  if (erro && typeof erro === "object" && "detail" in erro) {
    const detalhe = (erro as { detail?: unknown }).detail;
    if (typeof detalhe === "string") return detalhe;
  }
  return alternativa;
}

function formatarDataHora(valor: string) {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return valor;
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatarTamanho(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export default function ContratosAssinados({ clienteId, apiFetch, apiUrl }: Props) {
  const [documentos, setDocumentos] = useState<ContratoAssinado[]>([]);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function carregar() {
    setCarregando(true);
    setErro("");
    try {
      const resposta = await apiFetch(
        `${apiUrl}/contratos-assinados?cliente_id=${clienteId}`,
      );
      if (!resposta.ok) {
        setErro(mensagemErro(
          await resposta.json().catch(() => null),
          "Não foi possível carregar os documentos anexados.",
        ));
        return;
      }
      const dados: ContratoAssinado[] = await resposta.json();
      setDocumentos(dados);
    } catch {
      setErro("Não foi possível conectar ao servidor para carregar os documentos.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void carregar();
    // A ficha pode mudar de cliente sem desmontar a aplicação.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clienteId]);

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!arquivo || enviando) {
      if (!arquivo) setErro("Selecione um arquivo antes de enviar.");
      return;
    }

    const extensao = arquivo.name.split(".").pop()?.toLowerCase() || "";
    if (!["pdf", "jpg", "jpeg", "png"].includes(extensao)) {
      setErro("Formato não permitido. Envie PDF, JPG, JPEG ou PNG.");
      return;
    }
    if (arquivo.size === 0) {
      setErro("O arquivo está vazio.");
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO) {
      setErro("O arquivo ultrapassa o limite de 15 MB.");
      return;
    }

    setEnviando(true);
    setErro("");
    setSucesso("");

    try {
      const dados = new FormData();
      dados.append("cliente_id", String(clienteId));
      dados.append("arquivo", arquivo);

      const resposta = await apiFetch(`${apiUrl}/contratos-assinados`, {
        method: "POST",
        body: dados,
      });

      if (!resposta.ok) {
        setErro(mensagemErro(
          await resposta.json().catch(() => null),
          "Não foi possível enviar o documento.",
        ));
        return;
      }

      setArquivo(null);
      if (inputRef.current) inputRef.current.value = "";
      setSucesso("Documento anexado com sucesso.");
      await carregar();
    } catch {
      setErro("Não foi possível conectar ao servidor para enviar o documento.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="contratos-assinados-card">
      <div className="contratos-assinados-heading">
        <div>
          <h3>Contratos assinados e documentos</h3>
          <p>Arquivos vinculados à ficha deste cliente.</p>
        </div>
        <span className="contratos-acesso-restrito">Acesso restrito</span>
      </div>

      <form className="contratos-upload-form" onSubmit={enviar}>
        <label className="contratos-file-field">
          Selecionar documento
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(event) => {
              setArquivo(event.target.files?.[0] || null);
              setErro("");
              setSucesso("");
            }}
          />
        </label>
        <div className="contratos-upload-info">
          <span>{arquivo ? arquivo.name : "Nenhum arquivo selecionado"}</span>
          <small>PDF, JPG, JPEG ou PNG · até 15 MB por arquivo</small>
        </div>
        <button type="submit" disabled={enviando || !arquivo}>
          {enviando ? "Enviando..." : "Anexar documento"}
        </button>
      </form>

      {erro && <div className="contratos-alerta contratos-alerta-erro" role="alert">{erro}</div>}
      {sucesso && <div className="contratos-alerta contratos-alerta-sucesso" role="status">{sucesso}</div>}

      <div className="contratos-lista-cabecalho">
        <strong>Documentos anexados</strong>
        <button type="button" onClick={() => void carregar()} disabled={carregando}>
          Atualizar
        </button>
      </div>

      {carregando ? (
        <p className="contratos-vazio">Carregando documentos...</p>
      ) : documentos.length === 0 ? (
        <p className="contratos-vazio">Nenhum contrato ou documento foi anexado a este cliente.</p>
      ) : (
        <ul className="contratos-lista">
          {documentos.map((documento) => (
            <li key={documento.id} className="contratos-item">
              <div className="contratos-arquivo-icone" aria-hidden="true">
                {documento.tipo_mime === "application/pdf" ? "PDF" : "IMG"}
              </div>
              <div className="contratos-arquivo-detalhes">
                <strong title={documento.nome_original}>{documento.nome_original}</strong>
                <span>
                  Enviado por {documento.enviado_por_nome} · {formatarDataHora(documento.enviado_em)}
                </span>
                <small>{formatarTamanho(documento.tamanho_bytes)}</small>
              </div>
              <div className="contratos-acoes">
                <a
                  href={`${apiUrl}/contratos-assinados/${documento.id}/arquivo?visualizar=true`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visualizar
                </a>
                <a href={`${apiUrl}/contratos-assinados/${documento.id}/arquivo`}>
                  Baixar
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
