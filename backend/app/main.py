from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
import hmac
import os

from .database import engine, SessionLocal
from . import models, schemas
from .documentos import router as documentos_router
from .equipe import router as equipe_router
from .perfis import NIVEIS_VALIDOS
from .agendamentos import router as agendamentos_router
from .contratos_assinados import router as contratos_assinados_router
from .ajustes import router as ajustes_router
from .digitacao import router as digitacao_router
from .auth import router as auth_router, COOKIE_NAME, validar_token, assinatura_senha
from .seguranca_conta import exige_troca_senha
from .representantes import (
    RepresentanteLegal,
    ClienteComRepresentanteCreate,
    ClienteComRepresentanteResponse,
    dados_basicos_cliente,
    sincronizar_representante,
    resposta_cliente,
)

models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Sistema SuportCash",
    description="Sistema interno para clientes, documentos, histórico, equipe, agendamentos e digitação de contratos.",
    version="0.8.0",
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def rota_autorizada(path: str, method: str, nivel: str) -> bool:
    # Perfis disponíveis: Administrador, Consultor e Telemarketing.
    if nivel not in NIVEIS_VALIDOS:
        return False
    consultor = nivel in {"administrador", "consultor"}
    pode_digitar = nivel in {"administrador", "digitador"}
    pode_agendar = nivel in {"administrador", "telemarketing"}
    pode_ver_agenda = nivel in {"administrador", "consultor", "telemarketing"}

    if path == "/auth/me":
        return method == "GET"
    if path in {"/auth/logout", "/auth/alterar-senha"}:
        return method == "POST"

    if path == "/clientes" or path.startswith("/clientes/"):
        return method == "GET" or (method in {"POST", "PUT"} and consultor)

    if path == "/digitacao/resumo-geral":
        return method == "GET" and nivel in NIVEIS_VALIDOS

    if path == "/digitacao" or path.startswith("/digitacao/"):
        if method in {"GET", "POST"}:
            return nivel in {"administrador", "consultor", "digitador"}
        if method == "PATCH":
            return pode_digitar
        return False

    if path == "/ajustes":
        return nivel == "administrador" and method in {"GET", "PUT"}

    if path == "/equipe" or path.startswith("/equipe/"):
        return nivel == "administrador" and method in {"GET", "POST", "PUT", "PATCH"}

    if path == "/agendamentos" or path.startswith("/agendamentos/"):
        if method == "GET":
            return pode_ver_agenda
        if method in {"POST", "PUT"}:
            return pode_agendar
        if method == "PATCH":
            # Consultores também podem mudar a situação, mas somente pela rota
            # específica de status: não recebem permissão para editar dados.
            partes = path.strip("/").split("/")
            return (
                len(partes) == 3
                and partes[0] == "agendamentos"
                and partes[1].isdigit()
                and partes[2] == "status"
                and nivel in NIVEIS_VALIDOS
            )
        return False

    if path == "/contratos-assinados" or path.startswith("/contratos-assinados/"):
        # Administradores, consultores e digitadores podem consultar/anexar documentos assinados.
        return nivel in {"administrador", "consultor", "digitador"} and method in {"GET", "POST"}

    if path.startswith("/documentos/historico"):
        return method == "GET" and nivel in {"administrador", "consultor"}

    if path.startswith("/documentos/"):
        return consultor and method == "POST"

    return False  # Toda rota nova deve ser autorizada explicitamente.


@app.middleware("http")
async def proteger_rotas(request: Request, call_next):
    path = request.url.path
    method = request.method.upper()
    publicos = {"/", "/auth/login", "/docs", "/redoc", "/openapi.json", "/favicon.ico", "/docs/oauth2-redirect"}

    if method == "OPTIONS" or path in publicos:
        return await call_next(request)

    try:
        sessao = validar_token(request.cookies.get(COOKIE_NAME, ""))
    except ValueError:
        return JSONResponse({"detail": "Faça login para continuar."}, status_code=401)

    with SessionLocal() as db:
        usuario = db.get(models.UsuarioEquipe, sessao["sub"])
        if not usuario or not usuario.ativo:
            return JSONResponse({"detail": "Sessão expirada ou usuário desativado."}, status_code=401)
        if not hmac.compare_digest(sessao["pwd"], assinatura_senha(usuario.senha_hash)):
            return JSONResponse({"detail": "A senha foi alterada. Faça login novamente."}, status_code=401)
        nivel = usuario.nivel_acesso
        if nivel not in NIVEIS_VALIDOS:
            return JSONResponse(
                {"detail": "Perfil antigo não permitido. Solicite a atualização ao administrador."},
                status_code=403,
            )
        usuario_id = usuario.id
        troca_obrigatoria = exige_troca_senha(db, usuario_id)

    # A checagem deve ocorrer no servidor, nao apenas ocultando a interface.
    if troca_obrigatoria and path not in {
        "/auth/me", "/auth/alterar-senha", "/auth/logout"
    }:
        return JSONResponse(
            {"detail": "Troque sua senha temporária antes de utilizar o sistema."},
            status_code=403,
        )

    if not rota_autorizada(path, method, nivel):
        return JSONResponse({"detail": "Você não tem permissão para esta operação."}, status_code=403)

    if method not in {"GET", "HEAD", "OPTIONS"}:
        csrf_recebido = request.headers.get("X-CSRF-Token", "")
        if not csrf_recebido or not hmac.compare_digest(csrf_recebido, sessao["csrf"]):
            return JSONResponse({"detail": "Token de segurança inválido. Atualize a página."}, status_code=403)

    request.state.usuario_id = usuario_id
    request.state.csrf_token = sessao["csrf"]
    return await call_next(request)


# Registrar CORS depois do middleware de autenticação para adicionar os
# cabeçalhos CORS mesmo às respostas de erro 401/403.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origem.strip() for origem in os.getenv("SUPORTCASH_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if origem.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
)

app.include_router(auth_router)
app.include_router(documentos_router)
app.include_router(equipe_router)
app.include_router(agendamentos_router)
app.include_router(contratos_assinados_router)
app.include_router(ajustes_router)
app.include_router(digitacao_router)


@app.get("/")
def inicio():
    return {"sistema": "SuportCash", "status": "funcionando"}


@app.get("/clientes", response_model=list[ClienteComRepresentanteResponse])
def listar_clientes(db: Session = Depends(get_db)):
    clientes = db.query(models.Cliente).order_by(models.Cliente.nome).all()
    if not clientes:
        return []
    ids = [cliente.id for cliente in clientes]
    representantes = {
        representante.cliente_id: representante
        for representante in db.query(RepresentanteLegal)
        .filter(RepresentanteLegal.cliente_id.in_(ids)).all()
    }
    return [resposta_cliente(cliente, representantes.get(cliente.id)) for cliente in clientes]


@app.post("/clientes", response_model=ClienteComRepresentanteResponse)
def criar_cliente(cliente: ClienteComRepresentanteCreate, db: Session = Depends(get_db)):
    cpf_existente = db.query(models.Cliente).filter(models.Cliente.cpf == cliente.cpf).first()
    if cpf_existente:
        raise HTTPException(status_code=400, detail="CPF já cadastrado")

    novo_cliente = models.Cliente(**dados_basicos_cliente(cliente))
    try:
        db.add(novo_cliente)
        db.flush()  # ID disponível para a tabela de representantes; ainda sem commit.
        sincronizar_representante(db, novo_cliente.id, cliente)
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(novo_cliente)
    return resposta_cliente(novo_cliente, db.get(RepresentanteLegal, novo_cliente.id))


# Esta rota precisa vir antes de /clientes/{cliente_id}.
@app.get("/clientes/cpf/{cpf}", response_model=ClienteComRepresentanteResponse)
def buscar_cliente_por_cpf(cpf: str, db: Session = Depends(get_db)):
    cliente = db.query(models.Cliente).filter(models.Cliente.cpf == cpf).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    return resposta_cliente(cliente, db.get(RepresentanteLegal, cliente.id))


@app.get("/clientes/{cliente_id}", response_model=ClienteComRepresentanteResponse)
def buscar_cliente_por_id(cliente_id: int, db: Session = Depends(get_db)):
    cliente = db.query(models.Cliente).filter(models.Cliente.id == cliente_id).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    return resposta_cliente(cliente, db.get(RepresentanteLegal, cliente.id))


@app.put("/clientes/{cliente_id}", response_model=ClienteComRepresentanteResponse)
def atualizar_cliente(
    cliente_id: int,
    dados: ClienteComRepresentanteCreate,
    db: Session = Depends(get_db),
):
    cliente = db.query(models.Cliente).filter(models.Cliente.id == cliente_id).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")

    cpf_existente = db.query(models.Cliente).filter(
        models.Cliente.cpf == dados.cpf,
        models.Cliente.id != cliente_id,
    ).first()
    if cpf_existente:
        raise HTTPException(status_code=400, detail="CPF já cadastrado")

    for campo, valor in dados_basicos_cliente(dados).items():
        setattr(cliente, campo, valor)

    try:
        sincronizar_representante(db, cliente_id, dados)
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(cliente)
    return resposta_cliente(cliente, db.get(RepresentanteLegal, cliente_id))
