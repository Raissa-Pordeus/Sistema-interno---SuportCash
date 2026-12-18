from datetime import date
from pathlib import Path
from uuid import uuid4

import fitz

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .database import SessionLocal
from . import models


router = APIRouter(
    prefix="/documentos",
    tags=["Documentos"],
)


# =========================================================
# PASTAS
# =========================================================

BASE_DIR = Path(__file__).resolve().parent.parent

TEMPLATES_DIR = BASE_DIR / "templates"
GENERATED_DIR = BASE_DIR / "generated"

PORTABILIDADE_TEMPLATE = (
    TEMPLATES_DIR / "termo_portabilidade.pdf"
)

CONTRATO_TEMPLATE = (
    TEMPLATES_DIR / "contrato_prestacao_servicos.pdf"
)


# =========================================================
# BANCO DE DADOS
# =========================================================

def get_db():
    db = SessionLocal()

    try:
        yield db

    finally:
        db.close()


# =========================================================
# REQUEST - PORTABILIDADE
# =========================================================

class PortabilidadeRequest(BaseModel):
    banco_anterior: str
    contrato_anterior: str
    parcela_anterior: str
    total_parcelas_anterior: str
    parcelas_pagas: str
    saldo_devedor: str

    banco_novo: str
    contrato_novo: str
    total_parcelas_novo: str
    parcela_nova: str
    valor_liberado: str

    data_prevista: str


# =========================================================
# REQUEST - CONTRATO
# =========================================================

class ContratoRequest(BaseModel):
    servicos: list[str] = []
    outros_servicos: str = ""
    valor_remuneracao: str
    data_contrato: str | None = None


# =========================================================
# SERVIÇOS DISPONÍVEIS
# =========================================================

SERVICOS_CONTRATO = {
    "diagnostico_financeiro":
        "Diagnóstico financeiro",

    "organizacao_financeira":
        "Organização financeira",

    "analise_emprestimos":
        "Análise de empréstimos existentes",

    "analise_descontos":
        "Análise de descontos e parcelas",

    "nova_obrigacao":
        "Análise de nova obrigação financeira",

    "comparacao_propostas":
        "Análise comparativa de propostas",

    "orientacao_negociacao":
        "Orientação sobre negociação financeira",

    "compreensao_banco":
        "Auxílio na compreensão de informações fornecidas pelo banco",

    "esclarecimentos":
        "Solicitação de esclarecimentos",

    "cancelamento_servico":
        "Cancelamento administrativo de seguro/serviço não reconhecido",

    "saldo_devedor":
        "Solicitação de saldo devedor",

    "boleto_quitacao":
        "Solicitação de boleto de quitação",

    "boleto_amortizacao":
        "Solicitação de boleto de amortização",

    "planejamento_amortizacao":
        "Planejamento de amortização",

    "acompanhamento_amortizacao":
        "Acompanhamento de amortização",

    "planejamento_quitacao":
        "Planejamento de quitação",

    "orientacao_portabilidade":
        "Orientação sobre portabilidade",

    "orientacao_refinanciamento":
        "Orientação sobre refinanciamento",

    "analise_novas_propostas":
        "Análise de novas propostas",

    "acompanhamento_contrato":
        "Acompanhamento financeiro do contrato",

    "acompanhamento_presencial":
        "Acompanhamento presencial",
}


# =========================================================
# FUNÇÕES AUXILIARES
# =========================================================

def formatar_cpf(cpf: str) -> str:
    numeros = "".join(
        caractere
        for caractere in cpf
        if caractere.isdigit()
    )

    if len(numeros) != 11:
        return cpf

    return (
        f"{numeros[:3]}."
        f"{numeros[3:6]}."
        f"{numeros[6:9]}-"
        f"{numeros[9:]}"
    )


def formatar_telefone(
    telefone: str | None,
) -> str:
    if not telefone:
        return ""

    numeros = "".join(
        caractere
        for caractere in telefone
        if caractere.isdigit()
    )

    if len(numeros) == 11:
        return (
            f"({numeros[:2]}) "
            f"{numeros[2:7]}-"
            f"{numeros[7:]}"
        )

    if len(numeros) == 10:
        return (
            f"({numeros[:2]}) "
            f"{numeros[2:6]}-"
            f"{numeros[6:]}"
        )

    return telefone


def formatar_data_br(
    valor,
) -> str:
    if not valor:
        return ""

    if isinstance(valor, date):
        return valor.strftime(
            "%d/%m/%Y"
        )

    try:
        ano, mes, dia = str(
            valor
        ).split("-")

        return (
            f"{dia}/"
            f"{mes}/"
            f"{ano}"
        )

    except ValueError:
        return str(valor)


def limpar_moeda(
    valor: str,
) -> str:
    return (
        valor
        .replace("R$", "")
        .strip()
    )


def montar_endereco(
    cliente,
) -> str:
    endereco = ""

    if cliente.logradouro:
        endereco += cliente.logradouro

    if cliente.numero:
        if endereco:
            endereco += ", "

        endereco += cliente.numero

    if cliente.bairro:
        if endereco:
            endereco += " - "

        endereco += cliente.bairro

    if cliente.cidade:
        if endereco:
            endereco += " - "

        endereco += cliente.cidade

    if cliente.uf:
        endereco += f"/{cliente.uf}"

    return endereco


def inserir_texto_ajustado(
    pagina,
    x: float,
    y: float,
    texto: str,
    largura_maxima: float,
    tamanho: float = 8.7,
):
    texto = str(
        texto or ""
    ).strip()

    if not texto:
        return

    tamanho_atual = tamanho

    while tamanho_atual >= 6.2:
        largura = fitz.get_text_length(
            texto,
            fontname="Times-Roman",
            fontsize=tamanho_atual,
        )

        if largura <= largura_maxima:
            break

        tamanho_atual -= 0.2

    pagina.insert_text(
        (x, y),
        texto,
        fontsize=tamanho_atual,
        fontname="Times-Roman",
        color=(0, 0, 0),
    )


def escrever_sobre_linha(
    pagina,
    x: float,
    y: float,
    texto: str,
    largura: float,
    tamanho: float = 8.5,
):
    inserir_texto_ajustado(
        pagina,
        x,
        y,
        texto,
        largura,
        tamanho,
    )


def marcar_servico(
    pagina,
    texto_servico: str,
):
    """
    Localiza o serviço e coloca um X
    exatamente sobre a caixa de seleção.
    """

    resultados = pagina.search_for(
        texto_servico
    )

    if not resultados:
        return False

    rect = resultados[0]

    pagina.insert_text(
        (
            rect.x0 - 10.3,
            rect.y1 - 2.0,
        ),
        "X",
        fontsize=6.8,
        fontname="Helvetica-Bold",
        color=(0, 0, 0),
    )

    return True


def obter_data_documento(
    data_recebida: str | None,
):
    if not data_recebida:
        return date.today()

    try:
        ano, mes, dia = (
            data_recebida.split("-")
        )

        return date(
            int(ano),
            int(mes),
            int(dia),
        )

    except Exception:
        return date.today()


def inserir_data_extenso(
    pagina,
    data_documento: date,
    x_dia: float,
    x_mes: float,
    x_ano: float,
    y: float,
):
    meses = [
        "",
        "janeiro",
        "fevereiro",
        "março",
        "abril",
        "maio",
        "junho",
        "julho",
        "agosto",
        "setembro",
        "outubro",
        "novembro",
        "dezembro",
    ]

    inserir_texto_ajustado(
        pagina,
        x_dia,
        y,
        f"{data_documento.day:02d}",
        25,
    )

    inserir_texto_ajustado(
        pagina,
        x_mes,
        y,
        meses[
            data_documento.month
        ],
        120,
    )

    inserir_texto_ajustado(
        pagina,
        x_ano,
        y,
        str(
            data_documento.year
        ),
        40,
    )


# =========================================================
# GERAR TERMO DE PORTABILIDADE
# =========================================================

@router.post(
    "/portabilidade/{cliente_id}"
)
def gerar_portabilidade(
    cliente_id: int,
    dados: PortabilidadeRequest,
    db: Session = Depends(get_db),
):
    cliente = (
        db.query(models.Cliente)
        .filter(
            models.Cliente.id
            == cliente_id
        )
        .first()
    )

    if not cliente:
        raise HTTPException(
            status_code=404,
            detail="Cliente não encontrado",
        )

    if not PORTABILIDADE_TEMPLATE.exists():
        raise HTTPException(
            status_code=500,
            detail=(
                "Modelo "
                "termo_portabilidade.pdf "
                "não encontrado."
            ),
        )

    GENERATED_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    pdf = fitz.open(
        str(
            PORTABILIDADE_TEMPLATE
        )
    )

    pagina = pdf[0]

    endereco = montar_endereco(
        cliente
    )

    inserir_texto_ajustado(
        pagina,
        150,
        128.2,
        cliente.nome,
        270,
    )

    inserir_texto_ajustado(
        pagina,
        108,
        138.7,
        formatar_cpf(
            cliente.cpf
        ),
        135,
    )

    inserir_texto_ajustado(
        pagina,
        108,
        149.1,
        cliente.rg or "",
        130,
    )

    inserir_texto_ajustado(
        pagina,
        167,
        159.5,
        cliente.beneficio_inss
        or "",
        125,
    )

    inserir_texto_ajustado(
        pagina,
        137,
        169.9,
        endereco,
        278,
        tamanho=8.1,
    )

    inserir_texto_ajustado(
        pagina,
        185,
        180.3,
        formatar_telefone(
            cliente.telefone
        ),
        230,
    )

    inserir_texto_ajustado(
        pagina,
        150,
        268.4,
        dados.banco_anterior,
        145,
    )

    inserir_texto_ajustado(
        pagina,
        202,
        285.2,
        dados.contrato_anterior,
        120,
    )

    inserir_texto_ajustado(
        pagina,
        202,
        302.0,
        limpar_moeda(
            dados.parcela_anterior
        ),
        120,
    )

    inserir_texto_ajustado(
        pagina,
        267,
        318.8,
        dados.total_parcelas_anterior,
        65,
    )

    inserir_texto_ajustado(
        pagina,
        216,
        335.6,
        dados.parcelas_pagas,
        95,
    )

    inserir_texto_ajustado(
        pagina,
        102,
        362.8,
        limpar_moeda(
            dados.saldo_devedor
        ),
        315,
    )

    inserir_texto_ajustado(
        pagina,
        219,
        505.2,
        dados.banco_novo,
        140,
    )

    inserir_texto_ajustado(
        pagina,
        190,
        522.0,
        dados.contrato_novo,
        155,
    )

    inserir_texto_ajustado(
        pagina,
        253,
        538.8,
        dados.total_parcelas_novo,
        80,
    )

    inserir_texto_ajustado(
        pagina,
        189,
        555.6,
        limpar_moeda(
            dados.parcela_nova
        ),
        120,
    )

    inserir_texto_ajustado(
        pagina,
        252,
        572.4,
        limpar_moeda(
            dados.valor_liberado
        ),
        100,
    )

    inserir_texto_ajustado(
        pagina,
        276,
        589.2,
        formatar_data_br(
            dados.data_prevista
        ),
        75,
    )

    hoje = date.today()

    inserir_data_extenso(
        pagina,
        hoje,
        171,
        212,
        357,
        796.5,
    )

    pagina2 = pdf[1]

    inserir_texto_ajustado(
        pagina2,
        115,
        65.0,
        cliente.nome,
        275,
    )

    inserir_texto_ajustado(
        pagina2,
        110,
        81.8,
        formatar_cpf(
            cliente.cpf
        ),
        140,
    )

    nome_arquivo = (
        f"portabilidade_cliente_"
        f"{cliente.id}_"
        f"{uuid4().hex[:8]}.pdf"
    )

    caminho_saida = (
        GENERATED_DIR
        / nome_arquivo
    )

    pdf.save(
        str(caminho_saida),
        garbage=4,
        deflate=True,
    )

    pdf.close()

    return FileResponse(
        path=str(
            caminho_saida
        ),
        media_type=(
            "application/pdf"
        ),
        filename=(
            "Termo_Portabilidade_"
            f"{cliente.nome.replace(' ', '_')}"
            ".pdf"
        ),
    )


# =========================================================
# GERAR CONTRATO DE PRESTAÇÃO DE SERVIÇOS
# =========================================================

@router.post(
    "/contrato/{cliente_id}"
)
def gerar_contrato(
    cliente_id: int,
    dados: ContratoRequest,
    db: Session = Depends(get_db),
):
    cliente = (
        db.query(models.Cliente)
        .filter(
            models.Cliente.id
            == cliente_id
        )
        .first()
    )

    if not cliente:
        raise HTTPException(
            status_code=404,
            detail="Cliente não encontrado",
        )

    if not CONTRATO_TEMPLATE.exists():
        raise HTTPException(
            status_code=500,
            detail=(
                "Modelo "
                "contrato_prestacao_servicos.pdf "
                "não encontrado na pasta templates."
            ),
        )

    GENERATED_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    pdf = fitz.open(
        str(CONTRATO_TEMPLATE)
    )

    endereco = montar_endereco(
        cliente
    )

    data_nascimento = formatar_data_br(
        cliente.data_nascimento
    )

    # =====================================================
    # PÁGINA 1
    # DADOS DO CLIENTE
    # =====================================================

    pagina1 = pdf[0]

    # Nome
    escrever_sobre_linha(
        pagina1,
        94,
        209,
        cliente.nome,
        275,
        8.2,
    )

    # CPF
    escrever_sobre_linha(
        pagina1,
        94,
        220,
        formatar_cpf(
            cliente.cpf
        ),
        120,
        8.0,
    )

    # RG
    escrever_sobre_linha(
        pagina1,
        267,
        220,
        cliente.rg or "",
        115,
        8.0,
    )

    # Data de nascimento
    escrever_sobre_linha(
        pagina1,
        135,
        231,
        data_nascimento,
        48,
        7.4,
    )

    # Benefício INSS
    escrever_sobre_linha(
        pagina1,
        286,
        231,
        cliente.beneficio_inss
        or "",
        125,
        7.8,
    )

    # Endereço
    escrever_sobre_linha(
        pagina1,
        94,
        254,
        endereco,
        318,
        7.4,
    )

    # Telefone
    escrever_sobre_linha(
        pagina1,
        94,
        276,
        formatar_telefone(
            cliente.telefone
        ),
        135,
        7.8,
    )

    # =====================================================
    # SERVIÇOS SELECIONADOS
    # =====================================================

    for servico_id in dados.servicos:

        texto_servico = (
            SERVICOS_CONTRATO.get(
                servico_id
            )
        )

        if texto_servico:
            marcar_servico(
                pagina1,
                texto_servico,
            )

    # =====================================================
    # OUTROS SERVIÇOS
    # =====================================================

    if dados.outros_servicos.strip():

        resultados_outros = (
            pagina1.search_for(
                "Outros:"
            )
        )

        if resultados_outros:

            rect = resultados_outros[0]

            pagina1.insert_text(
                (
                    87,
                    rect.y1 - 2,
                ),
                "X",
                fontsize=6.8,
                fontname="Helvetica-Bold",
                color=(0, 0, 0),
            )

            escrever_sobre_linha(
                pagina1,
                94,
                rect.y1 + 9,
                dados.outros_servicos,
                290,
                7.2,
            )

    # =====================================================
    # PÁGINA 2
    # REMUNERAÇÃO
    # =====================================================

    pagina2 = pdf[1]

    escrever_sobre_linha(
        pagina2,
        94,
        522,
        limpar_moeda(
            dados.valor_remuneracao
        ),
        125,
        8.2,
    )

    # =====================================================
    # DATA DO CONTRATO
    # =====================================================

    data_documento = obter_data_documento(
        dados.data_contrato
    )

    meses = [
        "",
        "janeiro",
        "fevereiro",
        "março",
        "abril",
        "maio",
        "junho",
        "julho",
        "agosto",
        "setembro",
        "outubro",
        "novembro",
        "dezembro",
    ]

    escrever_sobre_linha(
        pagina2,
        177,
        777,
        f"{data_documento.day:02d}",
        22,
        8.0,
    )

    escrever_sobre_linha(
        pagina2,
        220,
        777,
        meses[
            data_documento.month
        ],
        125,
        8.0,
    )

    escrever_sobre_linha(
        pagina2,
        373,
        777,
        str(
            data_documento.year
        ),
        27,
        8.0,
    )

    # =====================================================
    # PÁGINA 3
    # DADOS PARA ASSINATURA
    # =====================================================

    pagina3 = pdf[2]

    escrever_sobre_linha(
        pagina3,
        94,
        79,
        cliente.nome,
        295,
        8.2,
    )

    escrever_sobre_linha(
        pagina3,
        113,
        98,
        formatar_cpf(
            cliente.cpf
        ),
        135,
        8.0,
    )

    # =====================================================
    # SALVAR
    # =====================================================

    nome_arquivo = (
        f"contrato_cliente_"
        f"{cliente.id}_"
        f"{uuid4().hex[:8]}.pdf"
    )

    caminho_saida = (
        GENERATED_DIR
        / nome_arquivo
    )

    pdf.save(
        str(caminho_saida),
        garbage=4,
        deflate=True,
    )

    pdf.close()

    return FileResponse(
        path=str(
            caminho_saida
        ),
        media_type="application/pdf",
        filename=(
            "Contrato_Prestacao_Servicos_"
            f"{cliente.nome.replace(' ', '_')}"
            ".pdf"
        ),
    )