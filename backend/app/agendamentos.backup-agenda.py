"""Agenda interna da SuportCash.

Os agendamentos são independentes do cadastro de clientes (permite agendar
interessados que ainda não possuem ficha). O responsável é obtido da sessão
validada no middleware, nunca do corpo da requisição.
"""
from __future__ import annotations

import re
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Session

from . import models
from .database import Base, SessionLocal


class Agendamento(Base):
    __tablename__ = "agendamentos"

    id = Column(Integer, primary_key=True, index=True)
    cliente_nome = Column(String(120), nullable=False)
    cliente_telefone = Column(String(11), nullable=False)
    cliente_cpf = Column(String(11), nullable=True)
    data_hora = Column(DateTime, nullable=False, index=True)
    observacoes = Column(Text, nullable=True)
    status = Column(String(20), nullable=False, default="agendado", index=True)
    agendado_por_id = Column(Integer, ForeignKey("equipe.id"), nullable=False, index=True)
    agendado_por_nome = Column(String(120), nullable=False)
    criado_em = Column(DateTime, nullable=False, default=datetime.now)


router = APIRouter(prefix="/agendamentos", tags=["Agendamentos"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class DadosAgendamento(BaseModel):
    cliente_nome: str = Field(min_length=2, max_length=120)
    cliente_telefone: str = Field(min_length=10, max_length=25)
    cliente_cpf: str | None = Field(default=None, max_length=20)
    data_hora: datetime
    observacoes: str = Field(default="", max_length=1500)

    @field_validator("cliente_nome")
    @classmethod
    def validar_nome(cls, valor: str) -> str:
        valor = " ".join(valor.split())
        if len(valor) < 2:
            raise ValueError("Informe o nome do cliente.")
        return valor

    @field_validator("cliente_telefone")
    @classmethod
    def validar_telefone(cls, valor: str) -> str:
        numero = re.sub(r"\D", "", valor)
        if len(numero) not in (10, 11):
            raise ValueError("O telefone deve conter DDD e 10 ou 11 dígitos.")
        return numero

    @field_validator("cliente_cpf")
    @classmethod
    def validar_cpf(cls, valor: str | None) -> str | None:
        if valor is None or not valor.strip():
            return None
        cpf = re.sub(r"\D", "", valor)
        if len(cpf) != 11:
            raise ValueError("O CPF deve conter 11 dígitos.")
        return cpf

    @field_validator("data_hora")
    @classmethod
    def validar_data_hora(cls, valor: datetime) -> datetime:
        if valor.tzinfo is not None:
            raise ValueError("Informe o horário local, sem fuso horário.")
        return valor


class SituacaoAgendamento(BaseModel):
    status: Literal["agendado", "confirmado", "realizado", "cancelado"]


class AgendamentoResponse(BaseModel):
    id: int
    cliente_nome: str
    cliente_telefone: str
    cliente_cpf: str | None
    data_hora: datetime
    observacoes: str | None
    status: str
    agendado_por_id: int
    agendado_por_nome: str
    criado_em: datetime

    model_config = ConfigDict(from_attributes=True)


def localizar_agendamento(db: Session, agendamento_id: int) -> Agendamento:
    registro = db.get(Agendamento, agendamento_id)
    if registro is None:
        raise HTTPException(status_code=404, detail="Agendamento não encontrado.")
    return registro


@router.get("", response_model=list[AgendamentoResponse])
def listar_agendamentos(db: Session = Depends(get_db)):
    return db.query(Agendamento).order_by(Agendamento.data_hora.desc(), Agendamento.id.desc()).all()


@router.get("/{agendamento_id}", response_model=AgendamentoResponse)
def buscar_agendamento(agendamento_id: int, db: Session = Depends(get_db)):
    return localizar_agendamento(db, agendamento_id)


@router.post("", response_model=AgendamentoResponse, status_code=201)
def criar_agendamento(
    dados: DadosAgendamento,
    request: Request,
    db: Session = Depends(get_db),
):
    # O id foi validado e carregado da sessão pelo middleware.
    criador = db.get(models.UsuarioEquipe, request.state.usuario_id)
    if not criador or not criador.ativo:
        raise HTTPException(status_code=401, detail="Sessão inválida.")

    novo = Agendamento(
        **dados.model_dump(exclude={"observacoes"}),
        observacoes=dados.observacoes.strip() or None,
        status="agendado",
        agendado_por_id=criador.id,
        agendado_por_nome=criador.nome,
    )
    db.add(novo)
    db.commit()
    db.refresh(novo)
    return novo


@router.put("/{agendamento_id}", response_model=AgendamentoResponse)
def editar_agendamento(
    agendamento_id: int,
    dados: DadosAgendamento,
    db: Session = Depends(get_db),
):
    registro = localizar_agendamento(db, agendamento_id)
    for campo, valor in dados.model_dump(exclude={"observacoes"}).items():
        setattr(registro, campo, valor)
    registro.observacoes = dados.observacoes.strip() or None
    # O nome de quem agendou originalmente não muda após uma edição.
    db.commit()
    db.refresh(registro)
    return registro


@router.patch("/{agendamento_id}/status", response_model=AgendamentoResponse)
def atualizar_situacao(
    agendamento_id: int,
    dados: SituacaoAgendamento,
    db: Session = Depends(get_db),
):
    registro = localizar_agendamento(db, agendamento_id)
    registro.status = dados.status
    db.commit()
    db.refresh(registro)
    return registro
