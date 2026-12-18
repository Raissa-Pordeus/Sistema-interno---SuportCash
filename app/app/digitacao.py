"""API do módulo de Digitação do SuportCash."""
from datetime import datetime
from decimal import Decimal
import json
import re
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import func
from sqlalchemy.orm import Session

from .database import SessionLocal
from . import models

router = APIRouter(prefix="/digitacao", tags=["Digitação"])
TipoSolicitacao = Literal["simulacao", "novo_contrato"]
StatusSolicitacao = Literal["recebida", "em_andamento", "pendente", "respondida"]


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class SolicitacaoCreate(BaseModel):
    tipo: TipoSolicitacao
    cliente_id: int | None = None
    convenio: str | None = Field(default=None, max_length=120)
    operacao: str | None = Field(default=None, max_length=120)
    valor_parcela: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    valor_liberado: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    dados_adicionais: dict | None = None
    observacoes: str | None = None

    @model_validator(mode="after")
    def validar_simulacao(self):
        if self.tipo == "simulacao":
            if not self.cliente_id:
                raise ValueError("Selecione um cliente para solicitar a simulação.")
            if not self.convenio or not self.operacao:
                raise ValueError("Informe o convênio e a operação da simulação.")
            if self.valor_parcela is None and self.valor_liberado is None:
                raise ValueError("Informe o valor da parcela, o valor liberado ou ambos.")
        return self


class SolicitacaoUpdate(BaseModel):
    status: StatusSolicitacao | None = None
    resposta: str | None = None
    observacoes: str | None = None


class SolicitacaoResponse(BaseModel):
    id: int
    tipo: str
    status: str
    cliente_id: int | None
    cliente_nome: str | None = None
    cliente_cpf: str | None = None
    convenio: str | None
    operacao: str | None
    valor_parcela: Decimal | None
    valor_liberado: Decimal | None
    dados_adicionais: dict | None = None
    solicitante_id: int
    solicitante_nome: str | None = None
    responsavel_id: int | None
    responsavel_nome: str | None = None
    resposta: str | None
    observacoes: str | None
    criado_em: datetime
    atualizado_em: datetime
    respondido_em: datetime | None
    model_config = ConfigDict(from_attributes=True)


def serializar(s: models.SolicitacaoDigitacao, db: Session) -> dict:
    cliente = db.get(models.Cliente, s.cliente_id) if s.cliente_id else None
    solicitante = db.get(models.UsuarioEquipe, s.solicitante_id)
    responsavel = db.get(models.UsuarioEquipe, s.responsavel_id) if s.responsavel_id else None
    try:
        adicionais = json.loads(s.dados_adicionais) if s.dados_adicionais else None
    except (TypeError, json.JSONDecodeError):
        adicionais = None
    return {
        "id": s.id, "tipo": s.tipo, "status": s.status,
        "cliente_id": s.cliente_id, "cliente_nome": cliente.nome if cliente else None,
        "cliente_cpf": cliente.cpf if cliente else None,
        "convenio": s.convenio, "operacao": s.operacao,
        "valor_parcela": s.valor_parcela, "valor_liberado": s.valor_liberado,
        "dados_adicionais": adicionais,
        "solicitante_id": s.solicitante_id,
        "solicitante_nome": solicitante.nome if solicitante else None,
        "responsavel_id": s.responsavel_id,
        "responsavel_nome": responsavel.nome if responsavel else None,
        "resposta": s.resposta, "observacoes": s.observacoes,
        "criado_em": s.criado_em, "atualizado_em": s.atualizado_em,
        "respondido_em": s.respondido_em,
    }


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db)):
    contagens = {status: 0 for status in ("recebida", "em_andamento", "pendente", "respondida")}
    for status, total in db.query(models.SolicitacaoDigitacao.status, func.count(models.SolicitacaoDigitacao.id)).group_by(models.SolicitacaoDigitacao.status):
        if status in contagens:
            contagens[status] = total
    return {**contagens, "total": sum(contagens.values())}


@router.get("/resumo-geral")
def resumo_geral(db: Session = Depends(get_db)):
    """Indicadores gerais para o painel inicial da SuportCash."""
    contagens = {status: 0 for status in ("recebida", "em_andamento", "pendente", "respondida")}
    for status, total in db.query(
        models.SolicitacaoDigitacao.status,
        func.count(models.SolicitacaoDigitacao.id),
    ).group_by(models.SolicitacaoDigitacao.status):
        if status in contagens:
            contagens[status] = total

    recentes = (
        db.query(models.SolicitacaoDigitacao)
        .order_by(models.SolicitacaoDigitacao.criado_em.desc())
        .limit(6)
        .all()
    )
    return {
        "clientes": db.query(func.count(models.Cliente.id)).scalar() or 0,
        "documentos_gerados": db.query(func.count(models.HistoricoDocumento.id)).scalar() or 0,
        "documentos_assinados": db.query(func.count(models.ContratoAssinado.id)).scalar() or 0,
        "solicitacoes": {**contagens, "total": sum(contagens.values())},
        "recentes": [serializar(item, db) for item in recentes],
    }


@router.get("/clientes/buscar")
def buscar_cliente(termo: str = Query(min_length=1, max_length=80), db: Session = Depends(get_db)):
    termo = termo.strip()
    if not termo:
        raise HTTPException(status_code=422, detail="Informe o cadastro ou CPF do cliente.")
    cliente = None
    cpf = re.sub(r"\D", "", termo)
    if len(cpf) == 11:
        cliente = db.query(models.Cliente).filter(models.Cliente.cpf == cpf).first()
    elif termo.isdigit():
        cliente = db.get(models.Cliente, int(termo))
    if cliente is None:
        raise HTTPException(status_code=404, detail="Cliente não encontrado.")
    return {"id": cliente.id, "nome": cliente.nome, "cpf": cliente.cpf, "beneficio_inss": cliente.beneficio_inss}


@router.get("/solicitacoes", response_model=list[SolicitacaoResponse])
def listar_solicitacoes(
    status: StatusSolicitacao | None = None,
    tipo: TipoSolicitacao | None = None,
    db: Session = Depends(get_db),
):
    consulta = db.query(models.SolicitacaoDigitacao)
    if status:
        consulta = consulta.filter(models.SolicitacaoDigitacao.status == status)
    if tipo:
        consulta = consulta.filter(models.SolicitacaoDigitacao.tipo == tipo)
    itens = consulta.order_by(models.SolicitacaoDigitacao.criado_em.desc()).all()
    return [serializar(item, db) for item in itens]


@router.get("/solicitacoes/{solicitacao_id}", response_model=SolicitacaoResponse)
def buscar_solicitacao(solicitacao_id: int, db: Session = Depends(get_db)):
    solicitacao = db.get(models.SolicitacaoDigitacao, solicitacao_id)
    if solicitacao is None:
        raise HTTPException(status_code=404, detail="Solicitação não encontrada.")
    return serializar(solicitacao, db)


@router.post("/solicitacoes", response_model=SolicitacaoResponse, status_code=201)
def criar_solicitacao(dados: SolicitacaoCreate, request: Request, db: Session = Depends(get_db)):
    if dados.cliente_id and not db.get(models.Cliente, dados.cliente_id):
        raise HTTPException(status_code=404, detail="Cliente não encontrado.")
    nova = models.SolicitacaoDigitacao(
        tipo=dados.tipo, status="recebida", cliente_id=dados.cliente_id,
        convenio=dados.convenio.strip() if dados.convenio else None,
        operacao=dados.operacao.strip() if dados.operacao else None,
        valor_parcela=dados.valor_parcela, valor_liberado=dados.valor_liberado,
        dados_adicionais=json.dumps(dados.dados_adicionais, ensure_ascii=False) if dados.dados_adicionais is not None else None,
        solicitante_id=request.state.usuario_id,
        observacoes=dados.observacoes.strip() if dados.observacoes else None,
    )
    db.add(nova)
    db.commit()
    db.refresh(nova)
    return serializar(nova, db)


@router.patch("/solicitacoes/{solicitacao_id}", response_model=SolicitacaoResponse)
def atualizar_solicitacao(solicitacao_id: int, dados: SolicitacaoUpdate, request: Request, db: Session = Depends(get_db)):
    solicitacao = db.get(models.SolicitacaoDigitacao, solicitacao_id)
    if solicitacao is None:
        raise HTTPException(status_code=404, detail="Solicitação não encontrada.")
    if dados.status is not None:
        solicitacao.status = dados.status
        if dados.status == "em_andamento" and solicitacao.responsavel_id is None:
            solicitacao.responsavel_id = request.state.usuario_id
        if dados.status == "respondida":
            if not (dados.resposta or solicitacao.resposta):
                raise HTTPException(status_code=400, detail="Informe a resposta antes de concluir a solicitação.")
            solicitacao.respondido_em = datetime.now()
            solicitacao.responsavel_id = request.state.usuario_id
        elif solicitacao.status != "respondida":
            solicitacao.respondido_em = None
    if dados.resposta is not None:
        solicitacao.resposta = dados.resposta.strip() or None
    if dados.observacoes is not None:
        solicitacao.observacoes = dados.observacoes.strip() or None
    solicitacao.atualizado_em = datetime.now()
    db.commit()
    db.refresh(solicitacao)
    return serializar(solicitacao, db)
