"""Ajustes institucionais da SuportCash, exclusivos de administradores.

Os campos sao informativos. A alteracao aqui NAO edita automaticamente
modelos PDF, a identidade visual ou as regras da agenda.
"""
from datetime import datetime
import re

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import Column, DateTime, Integer, String, Text
from sqlalchemy.orm import Session

from .database import Base, SessionLocal


class ConfiguracaoSistema(Base):
    __tablename__ = "configuracoes_sistema"

    id = Column(Integer, primary_key=True)
    nome_fantasia = Column(String(120), nullable=False, default="SuportCash")
    razao_social = Column(String(160), nullable=False, default="")
    cnpj = Column(String(14), nullable=False, default="")
    telefone = Column(String(11), nullable=False, default="")
    email = Column(String(150), nullable=False, default="")
    cep = Column(String(8), nullable=False, default="")
    endereco = Column(String(180), nullable=False, default="")
    numero = Column(String(15), nullable=False, default="")
    bairro = Column(String(100), nullable=False, default="")
    cidade = Column(String(100), nullable=False, default="")
    uf = Column(String(2), nullable=False, default="")
    horario_atendimento = Column(String(120), nullable=False, default="")
    observacoes_internas = Column(Text, nullable=False, default="")
    atualizado_em = Column(DateTime, nullable=True)
    atualizado_por = Column(String(120), nullable=True)


router = APIRouter(prefix="/ajustes", tags=["Ajustes"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _digitos(valor: str) -> str:
    return re.sub(r"\D", "", valor)


def _cnpj_valido(numero: str) -> bool:
    if len(numero) != 14 or numero == numero[0] * 14:
        return False
    pesos = ([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
             [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
    for pos, vetor in enumerate(pesos, start=12):
        resto = sum(int(d) * p for d, p in zip(numero[:pos], vetor)) % 11
        esperado = 0 if resto < 2 else 11 - resto
        if int(numero[pos]) != esperado:
            return False
    return True


class AjustesEntrada(BaseModel):
    nome_fantasia: str = Field(min_length=2, max_length=120)
    razao_social: str = Field(default="", max_length=160)
    cnpj: str = Field(default="", max_length=20)
    telefone: str = Field(default="", max_length=25)
    email: str = Field(default="", max_length=150)
    cep: str = Field(default="", max_length=12)
    endereco: str = Field(default="", max_length=180)
    numero: str = Field(default="", max_length=15)
    bairro: str = Field(default="", max_length=100)
    cidade: str = Field(default="", max_length=100)
    uf: str = Field(default="", max_length=2)
    horario_atendimento: str = Field(default="", max_length=120)
    observacoes_internas: str = Field(default="", max_length=1000)

    @field_validator("nome_fantasia", "razao_social", "endereco", "numero", "bairro", "cidade", "horario_atendimento", "observacoes_internas")
    @classmethod
    def limpar_texto(cls, valor: str) -> str:
        return valor.strip()

    @field_validator("nome_fantasia")
    @classmethod
    def validar_nome(cls, valor: str) -> str:
        if len(valor) < 2:
            raise ValueError("O nome fantasia precisa ter pelo menos 2 caracteres.")
        return valor

    @field_validator("cnpj")
    @classmethod
    def validar_cnpj(cls, valor: str) -> str:
        numero = _digitos(valor)
        if numero and not _cnpj_valido(numero):
            raise ValueError("Informe um CNPJ válido ou deixe o campo vazio.")
        return numero

    @field_validator("telefone")
    @classmethod
    def validar_telefone(cls, valor: str) -> str:
        numero = _digitos(valor)
        if numero and (len(numero) not in (10, 11) or numero[0] == "0" or numero[1] == "0"):
            raise ValueError("Informe um telefone com DDD (10 ou 11 dígitos) ou deixe vazio.")
        return numero

    @field_validator("cep")
    @classmethod
    def validar_cep(cls, valor: str) -> str:
        numero = _digitos(valor)
        if numero and len(numero) != 8:
            raise ValueError("O CEP precisa ter 8 dígitos ou ficar vazio.")
        return numero

    @field_validator("email")
    @classmethod
    def validar_email(cls, valor: str) -> str:
        valor = valor.strip().lower()
        if valor and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", valor):
            raise ValueError("Informe um e-mail válido ou deixe vazio.")
        return valor

    @field_validator("uf")
    @classmethod
    def validar_uf(cls, valor: str) -> str:
        uf = valor.strip().upper()
        ufs = {"AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"}
        if uf and uf not in ufs:
            raise ValueError("Selecione uma UF brasileira válida.")
        return uf


class AjustesResposta(AjustesEntrada):
    atualizado_em: datetime | None = None
    atualizado_por: str | None = None
    model_config = ConfigDict(from_attributes=True)


def obter_registro(db: Session) -> ConfiguracaoSistema:
    registro = db.get(ConfiguracaoSistema, 1)
    if registro is None:
        registro = ConfiguracaoSistema(id=1, nome_fantasia="SuportCash")
        db.add(registro)
        db.commit()
        db.refresh(registro)
    return registro


@router.get("", response_model=AjustesResposta)
def consultar_ajustes(db: Session = Depends(get_db)):
    return obter_registro(db)


@router.put("", response_model=AjustesResposta)
def salvar_ajustes(dados: AjustesEntrada, request: Request, db: Session = Depends(get_db)):
    registro = obter_registro(db)
    # A identidade de quem editou vem da sessao validada no middleware.
    from .models import UsuarioEquipe
    usuario = db.get(UsuarioEquipe, request.state.usuario_id)
    if not usuario or not usuario.ativo or usuario.nivel_acesso != "administrador":
        raise HTTPException(status_code=403, detail="Somente administradores podem alterar ajustes.")
    for campo, valor in dados.model_dump().items():
        setattr(registro, campo, valor)
    registro.atualizado_em = datetime.now()
    registro.atualizado_por = usuario.nome
    db.commit()
    db.refresh(registro)
    return registro
