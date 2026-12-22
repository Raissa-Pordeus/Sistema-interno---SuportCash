import { useState, type FormEvent } from "react";
import "./MinhaConta.css";
import { API_URL } from "./config";

type Perfil = {
  id: number;
  nome: string;
  usuario: string;
  cargo?: string | null;
  nivel_acesso: "administrador" | "consultor" | "telemarketing" | "digitador";
  ativo: boolean;
  troca_obrigatoria: boolean;
};

type RespostaAlteracao = {
  mensagem: string;
  usuario: Perfil;
  csrf_token: string;
};

type Props = {
  usuario: Perfil;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onSenhaAlterada: (dados: RespostaAlteracao) => void;
  obrigatoria?: boolean;
};


export default function MinhaConta({ usuario, apiFetch, onSenhaAlterada, obrigatoria = false }: Props) {
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [mostrarSenhas, setMostrarSenhas] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [sucesso, setSucesso] = useState(false);

  async function trocarSenha(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMensagem("");
    setSucesso(false);

    if (novaSenha.length < 10 || new TextEncoder().encode(novaSenha).length > 72) {
      setMensagem("A nova senha deve ter pelo menos 10 caracteres e no máximo 72 bytes.");
      return;
    }
    if (senhaAtual === novaSenha) {
      setMensagem("Escolha uma senha diferente da atual.");
      return;
    }
    if (novaSenha !== confirmacao) {
      setMensagem("A confirmação da nova senha não corresponde.");
      return;
    }

    setSalvando(true);
    try {
      const resposta = await apiFetch(`${API_URL}/auth/alterar-senha`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senha_atual: senhaAtual,
          nova_senha: novaSenha,
          confirmar_senha: confirmacao,
        }),
      });
      const dados = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        setMensagem(typeof dados.detail === "string" ? dados.detail : "Não foi possível alterar a senha.");
        return;
      }
      onSenhaAlterada(dados as RespostaAlteracao);
      setSenhaAtual("");
      setNovaSenha("");
      setConfirmacao("");
      setMostrarSenhas(false);
      setSucesso(true);
      setMensagem("Senha alterada com sucesso. Suas outras sessões foram encerradas.");
    } catch {
      setMensagem("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="minha-conta-pagina" style={obrigatoria ? { gridTemplateColumns: "minmax(0, 1fr)" } : undefined}>
      {!obrigatoria && <div className="minha-conta-card">
        <div className="minha-conta-titulo">
          <div className="minha-conta-icone" aria-hidden="true">👤</div>
          <div>
            <h3>Informações da conta</h3>
            <p>Seus dados de acesso à SuportCash</p>
          </div>
        </div>
        <div className="minha-conta-dados">
          <div><span>Nome</span><strong>{usuario.nome}</strong></div>
          <div><span>Usuário</span><strong>{usuario.usuario}</strong></div>
          <div><span>Cargo</span><strong>{usuario.cargo || "Não informado"}</strong></div>
        </div>
      </div>}

      <div className="minha-conta-card">
        <div className="minha-conta-titulo">
          <div className="minha-conta-icone" aria-hidden="true">🔒</div>
          <div>
            <h3>Alterar senha</h3>
            <p>{obrigatoria ? "Use a senha provisória fornecida pelo administrador para definir sua senha definitiva." : "Informe a senha atual para confirmar que esta conta é sua."}</p>
          </div>
        </div>
        <form className="minha-conta-formulario" onSubmit={trocarSenha}>
          <label htmlFor="mc-atual">{obrigatoria ? "Senha temporária" : "Senha atual"}</label>
          <input
            id="mc-atual"
            type={mostrarSenhas ? "text" : "password"}
            autoComplete="current-password"
            value={senhaAtual}
            onChange={(e) => setSenhaAtual(e.target.value)}
            required
            placeholder="Digite sua senha atual"
          />
          <label htmlFor="mc-nova">Nova senha</label>
          <input
            id="mc-nova"
            type={mostrarSenhas ? "text" : "password"}
            autoComplete="new-password"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            minLength={10}
            maxLength={72}
            required
            placeholder="Pelo menos 10 caracteres"
          />
          <label htmlFor="mc-confirma">Confirmar nova senha</label>
          <input
            id="mc-confirma"
            type={mostrarSenhas ? "text" : "password"}
            autoComplete="new-password"
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
            maxLength={72}
            required
            placeholder="Digite novamente a nova senha"
          />
          <label className="minha-conta-mostrar">
            <input
              type="checkbox"
              checked={mostrarSenhas}
              onChange={(e) => setMostrarSenhas(e.target.checked)}
            />
            Mostrar senhas
          </label>
          <p className="minha-conta-aviso">Use uma senha exclusiva, com pelo menos 10 caracteres. Ao alterá-la, os acessos antigos em outros dispositivos serão invalidados.</p>
          {mensagem && (
            <p role="alert" aria-live="polite" className={`minha-conta-mensagem ${sucesso ? "sucesso" : "erro"}`}>
              {mensagem}
            </p>
          )}
          <button className="primary-button" type="submit" disabled={salvando}>
            {salvando ? "Salvando..." : obrigatoria ? "Definir senha e acessar" : "Salvar nova senha"}
          </button>
        </form>
      </div>
    </section>
  );
}
