from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    Numeric,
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
        default="consultor",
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

# =========================================================
# CONTRATOS ASSINADOS ANEXADOS À FICHA DO CLIENTE
# =========================================================

class ContratoAssinado(Base):
    __tablename__ = "contratos_assinados"

    id = Column(Integer, primary_key=True, index=True)
    cliente_id = Column(
        Integer,
        ForeignKey("clientes.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    nome_original = Column(String(255), nullable=False)
    nome_armazenado = Column(String(80), nullable=False, unique=True)
    tipo_mime = Column(String(100), nullable=False)
    tamanho_bytes = Column(Integer, nullable=False)
    enviado_por_id = Column(
        Integer,
        ForeignKey("equipe.id"),
        nullable=False,
        index=True,
    )
    enviado_por_nome = Column(String(120), nullable=False)
    enviado_em = Column(DateTime, nullable=False, default=datetime.now, index=True)


# =========================================================
# SOLICITAÇÕES DO MÓDULO DE DIGITAÇÃO
# =========================================================

class SolicitacaoDigitacao(Base):
    __tablename__ = "solicitacoes_digitacao"

    id = Column(Integer, primary_key=True, index=True)
    tipo = Column(String(30), nullable=False, index=True)  # simulacao ou novo_contrato
    status = Column(String(30), nullable=False, default="recebida", index=True)

    cliente_id = Column(Integer, ForeignKey("clientes.id"), nullable=True, index=True)
    convenio = Column(String(120), nullable=True)
    operacao = Column(String(120), nullable=True)
    valor_parcela = Column(Numeric(12, 2), nullable=True)
    valor_liberado = Column(Numeric(12, 2), nullable=True)
    dados_adicionais = Column(Text, nullable=True)

    solicitante_id = Column(Integer, ForeignKey("equipe.id"), nullable=False, index=True)
    responsavel_id = Column(Integer, ForeignKey("equipe.id"), nullable=True, index=True)
    resposta = Column(Text, nullable=True)
    observacoes = Column(Text, nullable=True)

    criado_em = Column(DateTime, nullable=False, default=datetime.now, index=True)
    atualizado_em = Column(DateTime, nullable=False, default=datetime.now, onupdate=datetime.now)
    respondido_em = Column(DateTime, nullable=True)
