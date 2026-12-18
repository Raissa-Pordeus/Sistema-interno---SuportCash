from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
import hmac

from .database import engine, SessionLocal
from . import models, schemas
from .documentos import router as documentos_router
from .equipe import router as equipe_router
from .agendamentos import router as agendamentos_router
from .ajustes import router as ajustes_router
from .auth import router as auth_router, COOKIE_NAME, validar_token

models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Sistema SuportCash",
    description="Sistema interno para clientes, documentos, histórico, equipe e agendamentos.",
    version="0.7.0",
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def rota_autorizada(path: str, method: str, nivel: str) -> bool:
    # 'atendente' é o perfil legado, mantido com as mesmas permissões de consultor.
    consultor = nivel in {"administrador", "consultor", "atendente"}
    pode_agendar = nivel in {"administrador", "telemarketing"}
    pode_ver_agenda = nivel in {"administrador", "consultor", "atendente", "telemarketing"}

    if path in ("/auth/me", "/auth/logout"):
        return (path == "/auth/me" and method == "GET") or (path == "/auth/logout" and method == "POST")

    if path == "/clientes" or path.startswith("/clientes/"):
        return method == "GET" or (method in {"POST", "PUT"} and consultor)

    if path == "/ajustes":
        return nivel == "administrador" and method in {"GET", "PUT"}

    if path == "/equipe" or path.startswith("/equipe/"):
        return nivel == "administrador" and method in {"GET", "POST", "PUT", "PATCH"}

    if path == "/agendamentos" or path.startswith("/agendamentos/"):
        if method == "GET":
            return pode_ver_agenda
        if method in {"POST", "PUT", "PATCH"}:
            return pode_agendar
        return False

    if path.startswith("/documentos/historico"):
        return method == "GET" and nivel in {"administrador", "consultor", "atendente", "consulta"}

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
        nivel = usuario.nivel_acesso
        usuario_id = usuario.id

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
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
)

app.include_router(auth_router)
app.include_router(documentos_router)
app.include_router(equipe_router)
app.include_router(agendamentos_router)
app.include_router(ajustes_router)


@app.get("/")
def inicio():
    return {"sistema": "SuportCash", "status": "funcionando"}


@app.get("/clientes", response_model=list[schemas.ClienteResponse])
def listar_clientes(db: Session = Depends(get_db)):
    return db.query(models.Cliente).order_by(models.Cliente.nome).all()


@app.post("/clientes", response_model=schemas.ClienteResponse)
def criar_cliente(cliente: schemas.ClienteCreate, db: Session = Depends(get_db)):
    cpf_existente = db.query(models.Cliente).filter(models.Cliente.cpf == cliente.cpf).first()
    if cpf_existente:
        raise HTTPException(status_code=400, detail="CPF já cadastrado")
    novo_cliente = models.Cliente(**cliente.model_dump())
    db.add(novo_cliente)
    db.commit()
    db.refresh(novo_cliente)
    return novo_cliente


# Esta rota precisa vir antes de /clientes/{cliente_id}.
@app.get("/clientes/cpf/{cpf}", response_model=schemas.ClienteResponse)
def buscar_cliente_por_cpf(cpf: str, db: Session = Depends(get_db)):
    cliente = db.query(models.Cliente).filter(models.Cliente.cpf == cpf).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    return cliente


@app.get("/clientes/{cliente_id}", response_model=schemas.ClienteResponse)
def buscar_cliente_por_id(cliente_id: int, db: Session = Depends(get_db)):
    cliente = db.query(models.Cliente).filter(models.Cliente.id == cliente_id).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    return cliente


@app.put("/clientes/{cliente_id}", response_model=schemas.ClienteResponse)
def atualizar_cliente(cliente_id: int, dados: schemas.ClienteCreate, db: Session = Depends(get_db)):
    cliente = db.query(models.Cliente).filter(models.Cliente.id == cliente_id).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    cpf_existente = db.query(models.Cliente).filter(
        models.Cliente.cpf == dados.cpf,
        models.Cliente.id != cliente_id,
    ).first()
    if cpf_existente:
        raise HTTPException(status_code=400, detail="CPF já cadastrado")
    for campo, valor in dados.model_dump().items():
        setattr(cliente, campo, valor)
    db.commit()
    db.refresh(cliente)
    return cliente
