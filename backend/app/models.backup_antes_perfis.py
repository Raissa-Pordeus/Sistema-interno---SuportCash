from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
)

from sqlalchemy.orm import relationship

from .database import Base


# =========================================================
# CLIENTES
# =========================================================

class Cliente(Base):
    __tablename__ = "clientes"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    nome = Column(
        String,
        nullable=False,
    )

    cpf = Column(
        String,
        unique=True,
        nullable=False,
        index=True,
    )

    rg = Column(
        String,
        nullable=True,
    )

    data_nascimento = Column(
        Date,
        nullable=True,
    )

    beneficio_inss = Column(
        String,
        nullable=True,
    )

    telefone = Column(
        String,
        nullable=True,
    )

    cep = Column(
        String,
        nullable=True,
    )

    logradouro = Column(
        String,
        nullable=True,
    )

    numero = Column(
        String,
        nullable=True,
    )

    bairro = Column(
        String,
        nullable=True,
    )

    cidade = Column(
        String,
        nullable=True,
    )

    uf = Column(
        String,
        nullable=True,
    )

    historicos = relationship(
        "HistoricoDocumento",
        back_populates="cliente",
    )


# =========================================================
# HISTÓRICO DE DOCUMENTOS
# =========================================================

class HistoricoDocumento(Base):
    __tablename__ = "historico_documentos"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    cliente_id = Column(
        Integer,
        ForeignKey("clientes.id"),
        nullable=False,
        index=True,
    )

    documentos = Column(
        String,
        nullable=False,
    )

    tipo_arquivo = Column(
        String,
        nullable=False,
    )

    nome_arquivo = Column(
        String,
        nullable=False,
    )

    data_geracao = Column(
        DateTime,
        nullable=False,
        default=datetime.now,
    )

    cliente = relationship(
        "Cliente",
        back_populates="historicos",
    )


# =========================================================
# EQUIPE
# =========================================================

class UsuarioEquipe(Base):
    __tablename__ = "equipe"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    nome = Column(
        String,
        nullable=False,
    )

    usuario = Column(
        String,
        unique=True,
        nullable=False,
        index=True,
    )

    senha_hash = Column(
        String,
        nullable=False,
    )

    cargo = Column(
        String,
        nullable=True,
    )

    nivel_acesso = Column(
        String,
        nullable=False,
        default="atendente",
    )

    ativo = Column(
        Boolean,
        nullable=False,
        default=True,
    )

    data_criacao = Column(
        DateTime,
        nullable=False,
        default=datetime.now,
    )