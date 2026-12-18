"""Cadastro de equipe. O middleware de main.py exige administrador em TODAS as rotas."""
from datetime import datetime
import re

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from .database import SessionLocal
from . import models
from .seguranca_conta import exige_troca_senha, configurar_troca_obrigatoria
from .perfis import NivelAcesso, NIVEIS_VALIDOS

router = APIRouter(prefix="/equipe", tags=["Equipe"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class UsuarioEquipeCreate(BaseModel):
    nome: str = Field(min_length=2, max_length=120)
    usuario: str = Field(min_length=3, max_length=50)
    senha: str = Field(min_length=8, max_length=72)
    cargo: str = Field(default="", max_length=100)
    nivel_acesso: NivelAcesso = "consultor"


class UsuarioEquipeUpdate(BaseModel):
    nome: str = Field(min_length=2, max_length=120)
    usuario: str = Field(min_length=3, max_length=50)
    senha: str | None = Field(default=None, min_length=8, max_length=72)
    cargo: str = Field(default="", max_length=100)
    nivel_acesso: NivelAcesso = "consultor"


class UsuarioEquipeStatus(BaseModel):
    ativo: bool


class UsuarioEquipeResponse(BaseModel):
    id: int
    nome: str
    usuario: str
    cargo: str | None
    nivel_acesso: str
    ativo: bool
    data_criacao: datetime
    troca_obrigatoria: bool = False
    model_config = ConfigDict(from_attributes=True)


def normalizar_usuario(value: str) -> str:
    usuario = value.strip().lower()
    if not re.fullmatch(r"[a-z0-9._-]{3,50}", usuario):
        raise HTTPException(status_code=400, detail="Usuário deve conter de 3 a 50 caracteres: letras sem acento, números, ponto, hífen ou sublinhado.")
    return usuario


def validar_nivel_acesso(value: str) -> str:
    nivel = value.strip().lower()
    if nivel not in NIVEIS_VALIDOS:
        raise HTTPException(status_code=400, detail="Nível inválido. Escolha administrador, consultor, telemarketing ou digitador.")
    return nivel


def gerar_hash_senha(senha: str) -> str:
    if len(senha.encode("utf-8")) > 72:
        raise HTTPException(status_code=400, detail="A senha deve ter no máximo 72 bytes em UTF-8.")
    return bcrypt.hashpw(senha.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def resposta_membro(usuario: models.UsuarioEquipe, db: Session) -> dict:
    return {
        "id": usuario.id,
        "nome": usuario.nome,
        "usuario": usuario.usuario,
        "cargo": usuario.cargo,
        "nivel_acesso": usuario.nivel_acesso,
        "ativo": bool(usuario.ativo),
        "data_criacao": usuario.data_criacao,
        "troca_obrigatoria": exige_troca_senha(db, usuario.id),
    }


def obter_membro(db: Session, usuario_id: int):
    usuario = db.get(models.UsuarioEquipe, usuario_id)
    if usuario is None:
        raise HTTPException(status_code=404, detail="Membro da equipe não encontrado.")
    return usuario


def contagem_administradores(db: Session) -> int:
    return db.query(models.UsuarioEquipe).filter(
        models.UsuarioEquipe.nivel_acesso == "administrador",
        models.UsuarioEquipe.ativo.is_(True),
    ).count()


@router.get("", response_model=list[UsuarioEquipeResponse])
def listar_equipe(db: Session = Depends(get_db)):
    usuarios = db.query(models.UsuarioEquipe).order_by(models.UsuarioEquipe.nome).all()
    return [resposta_membro(usuario, db) for usuario in usuarios]


@router.get("/{usuario_id}", response_model=UsuarioEquipeResponse)
def buscar_membro(usuario_id: int, db: Session = Depends(get_db)):
    return resposta_membro(obter_membro(db, usuario_id), db)


@router.post("", response_model=UsuarioEquipeResponse, status_code=201)
def cadastrar_membro(dados: UsuarioEquipeCreate, db: Session = Depends(get_db)):
    username = normalizar_usuario(dados.usuario)
    if db.query(models.UsuarioEquipe).filter(models.UsuarioEquipe.usuario == username).first():
        raise HTTPException(status_code=400, detail="Este nome de usuário já está cadastrado.")
    novo = models.UsuarioEquipe(
        nome=dados.nome.strip(),
        usuario=username,
        senha_hash=gerar_hash_senha(dados.senha),
        cargo=dados.cargo.strip() or None,
        nivel_acesso=validar_nivel_acesso(dados.nivel_acesso),
        ativo=True,
    )
    db.add(novo)
    db.flush()  # Gera o ID antes de registrar a senha temporaria.
    configurar_troca_obrigatoria(db, novo.id, True)
    db.commit()
    db.refresh(novo)
    return resposta_membro(novo, db)


@router.put("/{usuario_id}", response_model=UsuarioEquipeResponse)
def editar_membro(usuario_id: int, dados: UsuarioEquipeUpdate, request: Request, db: Session = Depends(get_db)):
    membro = obter_membro(db, usuario_id)
    username = normalizar_usuario(dados.usuario)
    nivel = validar_nivel_acesso(dados.nivel_acesso)

    repetido = db.query(models.UsuarioEquipe).filter(
        models.UsuarioEquipe.usuario == username,
        models.UsuarioEquipe.id != usuario_id,
    ).first()
    if repetido:
        raise HTTPException(status_code=400, detail="Este nome de usuário já está sendo usado.")

    # Bloqueia a autodespromoção e a remoção do último administrador ativo.
    if membro.id == request.state.usuario_id and nivel != membro.nivel_acesso:
        raise HTTPException(status_code=400, detail="Você não pode alterar seu próprio nível de acesso.")
    if membro.ativo and membro.nivel_acesso == "administrador" and nivel != "administrador":
        if contagem_administradores(db) <= 1:
            raise HTTPException(status_code=400, detail="Não é possível retirar o último administrador ativo.")

    membro.nome = dados.nome.strip()
    membro.usuario = username
    membro.cargo = dados.cargo.strip() or None
    membro.nivel_acesso = nivel
    if dados.senha is not None and dados.senha:
        if membro.id == request.state.usuario_id:
            raise HTTPException(status_code=400, detail="Para trocar sua propria senha, use Minha conta.")
        membro.senha_hash = gerar_hash_senha(dados.senha)
        # Uma redefinicao administrativa sempre obriga nova senha no login.
        configurar_troca_obrigatoria(db, membro.id, True)
    db.commit()
    db.refresh(membro)
    return resposta_membro(membro, db)


@router.patch("/{usuario_id}/status", response_model=UsuarioEquipeResponse)
def alterar_status(usuario_id: int, dados: UsuarioEquipeStatus, request: Request, db: Session = Depends(get_db)):
    membro = obter_membro(db, usuario_id)
    if not dados.ativo and membro.id == request.state.usuario_id:
        raise HTTPException(status_code=400, detail="Você não pode desativar seu próprio usuário.")
    if not dados.ativo and membro.ativo and membro.nivel_acesso == "administrador":
        if contagem_administradores(db) <= 1:
            raise HTTPException(status_code=400, detail="Não é possível desativar o último administrador ativo.")
    if dados.ativo and membro.nivel_acesso not in NIVEIS_VALIDOS:
        raise HTTPException(status_code=400, detail="Atualize o nível de acesso para Administrador, Consultor ou Telemarketing antes de ativar.")
    membro.ativo = dados.ativo
    db.commit()
    db.refresh(membro)
    return resposta_membro(membro, db)
