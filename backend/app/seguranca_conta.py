"""Estado de primeiro acesso. Nova tabela, sem modificar as tabelas existentes.

Usuarios antigos, sem registro nesta tabela, nao precisam trocar a senha.
Novos usuarios e senhas redefinidas pelo admin exigem troca obrigatoria.
"""
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer
from sqlalchemy.orm import Session
from .database import Base


class SegurancaConta(Base):
    __tablename__ = "seguranca_conta"

    usuario_id = Column(Integer, ForeignKey("equipe.id", ondelete="CASCADE"), primary_key=True)
    troca_obrigatoria = Column(Boolean, nullable=False, default=True)
    atualizado_em = Column(DateTime, nullable=False, default=datetime.now)


def exige_troca_senha(db: Session, usuario_id: int) -> bool:
    registro = db.get(SegurancaConta, usuario_id)
    return bool(registro and registro.troca_obrigatoria)


def configurar_troca_obrigatoria(db: Session, usuario_id: int, exigir: bool) -> None:
    """Atualiza na transacao existente. Quem chama deve fazer commit."""
    registro = db.get(SegurancaConta, usuario_id)
    if registro is None:
        registro = SegurancaConta(usuario_id=usuario_id, troca_obrigatoria=exigir)
        db.add(registro)
    else:
        registro.troca_obrigatoria = exigir
        registro.atualizado_em = datetime.now()
