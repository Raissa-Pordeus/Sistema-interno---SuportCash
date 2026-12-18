import bcrypt

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from .database import SessionLocal
from . import models


router = APIRouter(
    prefix="/equipe",
    tags=["Equipe"],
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
# SCHEMAS
# =========================================================

class UsuarioEquipeCreate(BaseModel):
    nome: str = Field(
        min_length=2,
        max_length=120,
    )

    usuario: str = Field(
        min_length=3,
        max_length=50,
    )

    senha: str = Field(
        min_length=6,
        max_length=72,
    )

    cargo: str = Field(
        default="",
        max_length=100,
    )

    nivel_acesso: str = "atendente"


class UsuarioEquipeUpdate(BaseModel):
    nome: str = Field(
        min_length=2,
        max_length=120,
    )

    usuario: str = Field(
        min_length=3,
        max_length=50,
    )

    senha: str | None = Field(
        default=None,
        min_length=6,
        max_length=72,
    )

    cargo: str = Field(
        default="",
        max_length=100,
    )

    nivel_acesso: str = "atendente"


class UsuarioEquipeStatus(BaseModel):
    ativo: bool


class UsuarioEquipeResponse(BaseModel):
    id: int
    nome: str
    usuario: str
    cargo: str | None
    nivel_acesso: str
    ativo: bool
    data_criacao: object

    model_config = ConfigDict(
        from_attributes=True
    )


# =========================================================
# FUNÇÕES AUXILIARES
# =========================================================

def normalizar_usuario(
    usuario: str,
) -> str:
    return (
        usuario
        .strip()
        .lower()
        .replace(" ", "")
    )


def validar_nivel_acesso(
    nivel: str,
) -> str:
    nivel_normalizado = (
        nivel
        .strip()
        .lower()
    )

    niveis_validos = [
        "administrador",
        "atendente",
        "consulta",
    ]

    if (
        nivel_normalizado
        not in niveis_validos
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "Nível de acesso inválido. "
                "Use: administrador, atendente ou consulta."
            ),
        )

    return nivel_normalizado


def gerar_hash_senha(
    senha: str,
) -> str:
    senha_bytes = (
        senha.encode("utf-8")
    )

    hash_bytes = bcrypt.hashpw(
        senha_bytes,
        bcrypt.gensalt(),
    )

    return hash_bytes.decode(
        "utf-8"
    )


# =========================================================
# LISTAR EQUIPE
# =========================================================

@router.get(
    "",
    response_model=list[
        UsuarioEquipeResponse
    ],
)
def listar_equipe(
    db: Session = Depends(
        get_db
    ),
):
    usuarios = (
        db.query(
            models.UsuarioEquipe
        )
        .order_by(
            models.UsuarioEquipe.nome
        )
        .all()
    )

    return usuarios


# =========================================================
# BUSCAR MEMBRO POR ID
# =========================================================

@router.get(
    "/{usuario_id}",
    response_model=(
        UsuarioEquipeResponse
    ),
)
def buscar_membro(
    usuario_id: int,
    db: Session = Depends(
        get_db
    ),
):
    usuario = (
        db.query(
            models.UsuarioEquipe
        )
        .filter(
            models.UsuarioEquipe.id
            == usuario_id
        )
        .first()
    )

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail=(
                "Membro da equipe "
                "não encontrado."
            ),
        )

    return usuario


# =========================================================
# CADASTRAR MEMBRO
# =========================================================

@router.post(
    "",
    response_model=(
        UsuarioEquipeResponse
    ),
    status_code=201,
)
def cadastrar_membro(
    dados: UsuarioEquipeCreate,
    db: Session = Depends(
        get_db
    ),
):
    usuario_normalizado = (
        normalizar_usuario(
            dados.usuario
        )
    )

    usuario_existente = (
        db.query(
            models.UsuarioEquipe
        )
        .filter(
            models.UsuarioEquipe.usuario
            == usuario_normalizado
        )
        .first()
    )

    if usuario_existente:
        raise HTTPException(
            status_code=400,
            detail=(
                "Este nome de usuário "
                "já está cadastrado."
            ),
        )

    nivel = (
        validar_nivel_acesso(
            dados.nivel_acesso
        )
    )

    novo_usuario = (
        models.UsuarioEquipe(
            nome=dados.nome.strip(),

            usuario=(
                usuario_normalizado
            ),

            senha_hash=(
                gerar_hash_senha(
                    dados.senha
                )
            ),

            cargo=(
                dados.cargo.strip()
                or None
            ),

            nivel_acesso=nivel,

            ativo=True,
        )
    )

    db.add(
        novo_usuario
    )

    db.commit()

    db.refresh(
        novo_usuario
    )

    return novo_usuario


# =========================================================
# EDITAR MEMBRO
# =========================================================

@router.put(
    "/{usuario_id}",
    response_model=(
        UsuarioEquipeResponse
    ),
)
def editar_membro(
    usuario_id: int,
    dados: UsuarioEquipeUpdate,
    db: Session = Depends(
        get_db
    ),
):
    usuario = (
        db.query(
            models.UsuarioEquipe
        )
        .filter(
            models.UsuarioEquipe.id
            == usuario_id
        )
        .first()
    )

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail=(
                "Membro da equipe "
                "não encontrado."
            ),
        )

    usuario_normalizado = (
        normalizar_usuario(
            dados.usuario
        )
    )

    outro_usuario = (
        db.query(
            models.UsuarioEquipe
        )
        .filter(
            models.UsuarioEquipe.usuario
            == usuario_normalizado,

            models.UsuarioEquipe.id
            != usuario_id,
        )
        .first()
    )

    if outro_usuario:
        raise HTTPException(
            status_code=400,
            detail=(
                "Este nome de usuário "
                "já está sendo usado."
            ),
        )

    usuario.nome = (
        dados.nome.strip()
    )

    usuario.usuario = (
        usuario_normalizado
    )

    usuario.cargo = (
        dados.cargo.strip()
        or None
    )

    usuario.nivel_acesso = (
        validar_nivel_acesso(
            dados.nivel_acesso
        )
    )

    if (
        dados.senha
        is not None
        and
        dados.senha.strip()
    ):
        usuario.senha_hash = (
            gerar_hash_senha(
                dados.senha
            )
        )

    db.commit()

    db.refresh(
        usuario
    )

    return usuario


# =========================================================
# ATIVAR / DESATIVAR MEMBRO
# =========================================================

@router.patch(
    "/{usuario_id}/status",
    response_model=(
        UsuarioEquipeResponse
    ),
)
def alterar_status(
    usuario_id: int,
    dados: UsuarioEquipeStatus,
    db: Session = Depends(
        get_db
    ),
):
    usuario = (
        db.query(
            models.UsuarioEquipe
        )
        .filter(
            models.UsuarioEquipe.id
            == usuario_id
        )
        .first()
    )

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail=(
                "Membro da equipe "
                "não encontrado."
            ),
        )

    usuario.ativo = (
        dados.ativo
    )

    db.commit()

    db.refresh(
        usuario
    )

    return usuario