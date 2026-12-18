from sqlalchemy import Column, Integer, String, Date
from .database import Base


class Cliente(Base):
    __tablename__ = "clientes"

    id = Column(Integer, primary_key=True, index=True)

    nome = Column(String, nullable=False)
    cpf = Column(String, unique=True, nullable=False, index=True)
    rg = Column(String, nullable=True)

    data_nascimento = Column(Date, nullable=True)

    beneficio_inss = Column(String, nullable=True)

    telefone = Column(String, nullable=True)

    cep = Column(String, nullable=True)
    logradouro = Column(String, nullable=True)
    numero = Column(String, nullable=True)
    bairro = Column(String, nullable=True)
    cidade = Column(String, nullable=True)
    uf = Column(String, nullable=True)