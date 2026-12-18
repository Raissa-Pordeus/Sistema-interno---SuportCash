from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
)

from fastapi.middleware.cors import (
    CORSMiddleware,
)

from sqlalchemy.orm import Session

from .database import (
    engine,
    SessionLocal,
)

from . import (
    models,
    schemas,
)

from .documentos import (
    router as documentos_router,
)

from .equipe import (
    router as equipe_router,
)


# =========================================================
# CRIAR / VERIFICAR TABELAS DO BANCO
# =========================================================

models.Base.metadata.create_all(
    bind=engine
)


# =========================================================
# APLICAÇÃO
# =========================================================

app = FastAPI(
    title="Sistema SuportCash",
    description=(
        "Sistema interno para gerenciamento "
        "de clientes e geração de documentos."
    ),
    version="0.4.0",
)


# =========================================================
# CORS - FRONTEND VITE
# =========================================================

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================================
# BANCO DE DADOS
# =========================================================

def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


# =========================================================
# ROTAS EXTERNAS
# =========================================================

app.include_router(
    documentos_router
)

app.include_router(
    equipe_router
)


# =========================================================
# INÍCIO
# =========================================================

@app.get("/")
def inicio():
    return {
        "sistema": "SuportCash",
        "status": "funcionando",
    }


# =========================================================
# LISTAR CLIENTES
# =========================================================

@app.get(
    "/clientes",
    response_model=list[
        schemas.ClienteResponse
    ],
)
def listar_clientes(
    db: Session = Depends(
        get_db
    ),
):
    clientes = (
        db.query(
            models.Cliente
        )
        .order_by(
            models.Cliente.nome
        )
        .all()
    )

    return clientes


# =========================================================
# CRIAR CLIENTE
# =========================================================

@app.post(
    "/clientes",
    response_model=(
        schemas.ClienteResponse
    ),
)
def criar_cliente(
    cliente:
        schemas.ClienteCreate,

    db: Session = Depends(
        get_db
    ),
):
    cpf_existente = (
        db.query(
            models.Cliente
        )
        .filter(
            models.Cliente.cpf
            == cliente.cpf
        )
        .first()
    )

    if cpf_existente:
        raise HTTPException(
            status_code=400,
            detail=(
                "CPF já cadastrado"
            ),
        )

    novo_cliente = (
        models.Cliente(
            **cliente.model_dump()
        )
    )

    db.add(
        novo_cliente
    )

    db.commit()

    db.refresh(
        novo_cliente
    )

    return novo_cliente


# =========================================================
# BUSCAR CLIENTE POR CPF
# IMPORTANTE:
# esta rota precisa ficar ANTES de /clientes/{cliente_id}
# =========================================================

@app.get(
    "/clientes/cpf/{cpf}",
    response_model=(
        schemas.ClienteResponse
    ),
)
def buscar_cliente_por_cpf(
    cpf: str,

    db: Session = Depends(
        get_db
    ),
):
    cliente = (
        db.query(
            models.Cliente
        )
        .filter(
            models.Cliente.cpf
            == cpf
        )
        .first()
    )

    if not cliente:
        raise HTTPException(
            status_code=404,
            detail=(
                "Cliente não encontrado"
            ),
        )

    return cliente


# =========================================================
# BUSCAR CLIENTE POR ID
# =========================================================

@app.get(
    "/clientes/{cliente_id}",
    response_model=(
        schemas.ClienteResponse
    ),
)
def buscar_cliente_por_id(
    cliente_id: int,

    db: Session = Depends(
        get_db
    ),
):
    cliente = (
        db.query(
            models.Cliente
        )
        .filter(
            models.Cliente.id
            == cliente_id
        )
        .first()
    )

    if not cliente:
        raise HTTPException(
            status_code=404,
            detail=(
                "Cliente não encontrado"
            ),
        )

    return cliente


# =========================================================
# ATUALIZAR CLIENTE
# =========================================================

@app.put(
    "/clientes/{cliente_id}",
    response_model=(
        schemas.ClienteResponse
    ),
)
def atualizar_cliente(
    cliente_id: int,

    dados:
        schemas.ClienteCreate,

    db: Session = Depends(
        get_db
    ),
):
    cliente = (
        db.query(
            models.Cliente
        )
        .filter(
            models.Cliente.id
            == cliente_id
        )
        .first()
    )

    if not cliente:
        raise HTTPException(
            status_code=404,
            detail=(
                "Cliente não encontrado"
            ),
        )

    cpf_existente = (
        db.query(
            models.Cliente
        )
        .filter(
            models.Cliente.cpf
            == dados.cpf,

            models.Cliente.id
            != cliente_id,
        )
        .first()
    )

    if cpf_existente:
        raise HTTPException(
            status_code=400,
            detail=(
                "CPF já cadastrado"
            ),
        )

    dados_atualizados = (
        dados.model_dump()
    )

    for (
        campo,
        valor,
    ) in dados_atualizados.items():

        setattr(
            cliente,
            campo,
            valor,
        )

    db.commit()

    db.refresh(
        cliente
    )

    return cliente