"""Representação legal dos clientes da SuportCash.

Mantém os dados do representante em tabela separada para preservar a
estrutura existente de clientes e a compatibilidade com documentos/PDFs.
"""

import re
from typing import Optional

from pydantic import Field, model_validator
from sqlalchemy import Column, ForeignKey, Integer, String
from sqlalchemy.orm import Session

from .database import Base
from . import schemas


class RepresentanteLegal(Base):
    __tablename__ = "representantes_legais"

    # Um representante por cliente; permite o mesmo representante para vários clientes.
    cliente_id = Column(Integer, ForeignKey("clientes.id"), primary_key=True)
    nome = Column(String(120), nullable=False)
    cpf = Column(String(11), nullable=False)
    telefone = Column(String(11), nullable=False)


class ClienteComRepresentanteCreate(schemas.ClienteCreate):
    # None preserva os dados atuais em PUTs de versões antigas do frontend.
    # O frontend atualizado sempre envia True ou False explicitamente.
    possui_representante_legal: Optional[bool] = None
    representante_nome: Optional[str] = Field(default=None, max_length=120)
    representante_cpf: Optional[str] = Field(default=None, max_length=30)
    representante_telefone: Optional[str] = Field(default=None, max_length=30)

    @model_validator(mode="after")
    def validar_representante(self):
        if self.possui_representante_legal is True:
            nome = (self.representante_nome or "").strip()
            cpf = so_digitos(self.representante_cpf or "")
            telefone = so_digitos(self.representante_telefone or "")

            if len(nome) < 2:
                raise ValueError("Informe o nome completo do representante legal.")
            if not cpf_valido(cpf):
                raise ValueError("Informe um CPF válido para o representante legal.")
            if len(telefone) not in (10, 11):
                raise ValueError("Informe telefone do representante com DDD e 8 ou 9 dígitos.")
            self.representante_nome = nome
            self.representante_cpf = cpf
            self.representante_telefone = telefone

        elif self.possui_representante_legal is False:
            # Dados anteriores não devem permanecer caso o usuário marque Não.
            self.representante_nome = None
            self.representante_cpf = None
            self.representante_telefone = None

        return self


class ClienteComRepresentanteResponse(schemas.ClienteResponse):
    possui_representante_legal: bool = False
    representante_nome: Optional[str] = None
    representante_cpf: Optional[str] = None
    representante_telefone: Optional[str] = None


def so_digitos(valor: str) -> str:
    return re.sub(r"\D", "", valor)


def cpf_valido(cpf: str) -> bool:
    cpf = so_digitos(cpf)
    if len(cpf) != 11 or len(set(cpf)) == 1:
        return False
    for quantidade in (9, 10):
        soma = sum(int(cpf[i]) * (quantidade + 1 - i) for i in range(quantidade))
        resto = (soma * 10) % 11
        digito = resto if resto < 10 else 0
        if int(cpf[quantidade]) != digito:
            return False
    return True


def dados_basicos_cliente(dados: ClienteComRepresentanteCreate) -> dict:
    """Só campos do schema de Cliente; evita passar campos extras ao ORM antigo."""
    return {
        chave: getattr(dados, chave)
        for chave in schemas.ClienteCreate.model_fields.keys()
    }


def sincronizar_representante(db: Session, cliente_id: int, dados: ClienteComRepresentanteCreate):
    if dados.possui_representante_legal is None:
        return  # Atualização antiga não modifica representante existente.

    atual = db.get(RepresentanteLegal, cliente_id)

    if not dados.possui_representante_legal:
        if atual is not None:
            db.delete(atual)
        return

    if atual is None:
        atual = RepresentanteLegal(cliente_id=cliente_id)
        db.add(atual)

    atual.nome = dados.representante_nome
    atual.cpf = dados.representante_cpf
    atual.telefone = dados.representante_telefone


def resposta_cliente(cliente, representante: Optional[RepresentanteLegal]) -> dict:
    base = schemas.ClienteResponse.model_validate(cliente, from_attributes=True).model_dump()
    return {
        **base,
        "possui_representante_legal": representante is not None,
        "representante_nome": representante.nome if representante else None,
        "representante_cpf": representante.cpf if representante else None,
        "representante_telefone": representante.telefone if representante else None,
    }
