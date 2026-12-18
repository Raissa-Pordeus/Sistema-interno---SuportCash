from datetime import date

from pydantic import BaseModel, Field, field_validator


# =========================================================
# SCHEMA USADO PARA CRIAR E EDITAR CLIENTES
# Aqui ficam as validações.
# =========================================================

class ClienteCreate(BaseModel):
    nome: str = Field(min_length=2, max_length=120)
    cpf: str
    rg: str | None = Field(default=None, max_length=14)
    data_nascimento: date | None = None
    beneficio_inss: str | None = Field(default=None, max_length=10)
    telefone: str | None = None
    cep: str | None = None
    logradouro: str | None = Field(default=None, max_length=150)
    numero: str | None = Field(default=None, max_length=10)
    bairro: str | None = Field(default=None, max_length=80)
    cidade: str | None = Field(default=None, max_length=80)
    uf: str | None = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, valor: str):
        valor = valor.strip()

        if not valor:
            raise ValueError("Nome não pode estar vazio.")

        for caractere in valor:
            if not (
                caractere.isalpha()
                or caractere.isspace()
                or caractere in ["'", "-"]
            ):
                raise ValueError(
                    "Nome deve conter apenas letras."
                )

        return valor

    @field_validator("cpf")
    @classmethod
    def validar_cpf(cls, valor: str):
        cpf = "".join(filter(str.isdigit, valor))

        if len(cpf) != 11:
            raise ValueError(
                "CPF deve possuir exatamente 11 números."
            )

        # Impede CPFs como 00000000000, 11111111111 etc.
        if cpf == cpf[0] * 11:
            raise ValueError("CPF inválido.")

        soma = 0

        for i in range(9):
            soma += int(cpf[i]) * (10 - i)

        digito1 = (soma * 10) % 11

        if digito1 == 10:
            digito1 = 0

        if digito1 != int(cpf[9]):
            raise ValueError("CPF inválido.")

        soma = 0

        for i in range(10):
            soma += int(cpf[i]) * (11 - i)

        digito2 = (soma * 10) % 11

        if digito2 == 10:
            digito2 = 0

        if digito2 != int(cpf[10]):
            raise ValueError("CPF inválido.")

        return cpf

    @field_validator("telefone")
    @classmethod
    def validar_telefone(cls, valor: str | None):
        if not valor:
            return valor

        telefone = "".join(filter(str.isdigit, valor))

        if len(telefone) not in [10, 11]:
            raise ValueError(
                "Telefone deve possuir DDD e 8 ou 9 números."
            )

        return telefone

    @field_validator("cep")
    @classmethod
    def validar_cep(cls, valor: str | None):
        if not valor:
            return valor

        cep = "".join(filter(str.isdigit, valor))

        if len(cep) != 8:
            raise ValueError(
                "CEP deve possuir exatamente 8 números."
            )

        return cep

    @field_validator("beneficio_inss")
    @classmethod
    def validar_beneficio(cls, valor: str | None):
        if not valor:
            return valor

        beneficio = "".join(filter(str.isdigit, valor))

        if len(beneficio) > 10:
            raise ValueError(
                "Benefício INSS deve possuir no máximo 10 números."
            )

        return beneficio

    @field_validator("uf")
    @classmethod
    def validar_uf(cls, valor: str | None):
        if not valor:
            return valor

        uf = valor.strip().upper()

        estados = {
            "AC", "AL", "AP", "AM", "BA", "CE", "DF",
            "ES", "GO", "MA", "MT", "MS", "MG", "PA",
            "PB", "PR", "PE", "PI", "RJ", "RN", "RS",
            "RO", "RR", "SC", "SP", "SE", "TO"
        }

        if uf not in estados:
            raise ValueError("UF inválida.")

        return uf


# =========================================================
# SCHEMA USADO APENAS PARA DEVOLVER DADOS AO FRONTEND
#
# Não fazemos validação matemática do CPF aqui porque podem
# existir registros antigos de teste no banco.
# =========================================================

class ClienteResponse(BaseModel):
    id: int
    nome: str
    cpf: str
    rg: str | None = None
    data_nascimento: date | None = None
    beneficio_inss: str | None = None
    telefone: str | None = None
    cep: str | None = None
    logradouro: str | None = None
    numero: str | None = None
    bairro: str | None = None
    cidade: str | None = None
    uf: str | None = None

    class Config:
        from_attributes = True