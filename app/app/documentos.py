from datetime import date
from pathlib import Path
from uuid import uuid4
import zipfile

import fitz

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .database import SessionLocal
from . import models


router = APIRouter(
    prefix="/documentos",
    tags=["Documentos"],
)


# =========================================================
# PASTAS E MODELOS PDF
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

RECIBO_TEMPLATE = (
    TEMPLATES_DIR / "recibo.pdf"
)

ACOMPANHAMENTO_TEMPLATE = (
    TEMPLATES_DIR / "acompanhamento_presencial.pdf"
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
# HISTÓRICO - CONFIGURAÇÃO E FUNÇÕES AUXILIARES
# =========================================================

DOCUMENTOS_LABELS = {
    "contrato": "Contrato de Prestação de Serviços",
    "recibo": "Recibo",
    "portabilidade": "Termo de Portabilidade",
    "acompanhamento": "Acompanhamento Presencial",
}


def registrar_historico(
    db: Session,
    cliente_id: int,
    documentos: str,
    tipo_arquivo: str,
    nome_arquivo: str,
):
    historico = models.HistoricoDocumento(
        cliente_id=cliente_id,
        documentos=documentos,
        tipo_arquivo=tipo_arquivo,
        nome_arquivo=nome_arquivo,
    )

    db.add(historico)
    db.commit()
    db.refresh(historico)

    return historico


def formatar_lista_documentos(
    documentos: list[str],
) -> str:
    nomes = [
        DOCUMENTOS_LABELS.get(
            documento,
            documento,
        )
        for documento in documentos
        if documento in DOCUMENTOS_LABELS
    ]

    return " + ".join(nomes)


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
    servicos: list[str] = Field(
        default_factory=list
    )

    outros_servicos: str = ""
    valor_remuneracao: str
    data_contrato: str | None = None


# =========================================================
# REQUEST - RECIBO
# =========================================================

class ReciboRequest(BaseModel):
    servicos: list[str] = Field(
        default_factory=list
    )

    outros_servicos: str = ""
    valor_recebido: str
    valor_extenso: str
    forma_pagamento: str
    data_pagamento: str
    identificacao_pix: str = ""


# =========================================================
# REQUEST - ACOMPANHAMENTO
# =========================================================

class AcompanhamentoRequest(BaseModel):
    nome_preposto: str
    cpf_preposto: str
    rg_preposto: str = ""
    cargo_preposto: str = ""

    orgao_instituicao: str
    local: str

    data_diligencia: str
    horario: str

    finalidade: str

    vigencia: str

    data_documento: str | None = None


# =========================================================
# REQUEST - GERAÇÃO MÚLTIPLA
# =========================================================

class GeracaoMultiplaRequest(BaseModel):
    documentos: list[str]

    contrato: ContratoRequest | None = None
    portabilidade: PortabilidadeRequest | None = None
    recibo: ReciboRequest | None = None
    acompanhamento: AcompanhamentoRequest | None = None


# =========================================================
# SERVIÇOS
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
        for caractere in str(cpf)
        if caractere.isdigit()
    )

    if len(numeros) != 11:
        return str(cpf)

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
        for caractere in str(telefone)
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

    return str(telefone)


def formatar_data_br(valor) -> str:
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
        str(valor)
        .replace(
            "R$",
            "",
        )
        .strip()
    )


def montar_endereco(
    cliente,
) -> str:
    endereco = ""

    if cliente.logradouro:
        endereco += str(
            cliente.logradouro
        )

    if cliente.numero:
        if endereco:
            endereco += ", "

        endereco += str(
            cliente.numero
        )

    if cliente.bairro:
        if endereco:
            endereco += " - "

        endereco += str(
            cliente.bairro
        )

    if cliente.cidade:
        if endereco:
            endereco += " - "

        endereco += str(
            cliente.cidade
        )

    if cliente.uf:
        endereco += (
            f"/{cliente.uf}"
        )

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


# =========================================================
# TEXTO MULTILINHA
# =========================================================

def quebrar_texto_por_largura(
    texto: str,
    largura_maxima: float,
    tamanho: float,
    fonte: str = "Times-Roman",
) -> list[str]:
    palavras = str(texto or "").strip().split()

    if not palavras:
        return []

    linhas: list[str] = []
    linha_atual = ""

    for palavra in palavras:
        tentativa = (
            palavra
            if not linha_atual
            else f"{linha_atual} {palavra}"
        )

        largura = fitz.get_text_length(
            tentativa,
            fontname=fonte,
            fontsize=tamanho,
        )

        if largura <= largura_maxima:
            linha_atual = tentativa
        else:
            if linha_atual:
                linhas.append(linha_atual)

            linha_atual = palavra

    if linha_atual:
        linhas.append(linha_atual)

    return linhas


def inserir_finalidade_acompanhamento(
    pagina,
    texto: str,
):
    texto = str(texto or "").strip()

    if not texto:
        return

    tamanho = 9.2
    largura_maxima = 330

    while tamanho >= 7.5:
        linhas = quebrar_texto_por_largura(
            texto,
            largura_maxima,
            tamanho,
        )

        if len(linhas) <= 4:
            break

        tamanho -= 0.2

    # Baselines posicionadas imediatamente acima
    # das quatro linhas impressas do formulário.
    posicoes_y = [
        202.5,
        219.3,
        236.1,
        252.9,
    ]

    for indice, linha in enumerate(
        linhas[:4]
    ):
        pagina.insert_text(
            (
                94,
                posicoes_y[indice],
            ),
            linha,
            fontsize=tamanho,
            fontname="Times-Roman",
            color=(0, 0, 0),
        )


def marcar_servico(
    pagina,
    texto_servico: str,
):
    resultados = (
        pagina.search_for(
            texto_servico
        )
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


def marcar_opcao(
    pagina,
    texto: str,
):
    resultados = (
        pagina.search_for(
            texto
        )
    )

    if not resultados:
        return False

    rect = resultados[0]

    pagina.insert_text(
        (
            rect.x0 - 10,
            rect.y1 - 2,
        ),
        "X",
        fontsize=7.5,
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
        8.5,
    )

    inserir_texto_ajustado(
        pagina,
        x_mes,
        y,
        meses[
            data_documento.month
        ],
        120,
        8.5,
    )

    inserir_texto_ajustado(
        pagina,
        x_ano,
        y,
        str(
            data_documento.year
        ),
        40,
        8.5,
    )


# =========================================================
# GERAR PORTABILIDADE
# =========================================================

def gerar_pdf_portabilidade(
    cliente,
    dados: PortabilidadeRequest,
) -> Path:

    if not PORTABILIDADE_TEMPLATE.exists():
        raise HTTPException(
            status_code=500,
            detail="Modelo de portabilidade não encontrado.",
        )

    GENERATED_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    pdf = fitz.open(
        str(PORTABILIDADE_TEMPLATE)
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
        8.1,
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
        65,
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
        "Termo_Portabilidade_"
        f"{cliente.nome.replace(' ', '_')}_"
        f"{uuid4().hex[:8]}.pdf"
    )

    caminho_saida = (
        GENERATED_DIR /
        nome_arquivo
    )

    pdf.save(
        str(caminho_saida),
        garbage=4,
        deflate=True,
    )

    pdf.close()

    return caminho_saida


# =========================================================
# GERAR CONTRATO
# =========================================================

def gerar_pdf_contrato(
    cliente,
    dados: ContratoRequest,
) -> Path:

    if not CONTRATO_TEMPLATE.exists():
        raise HTTPException(
            status_code=500,
            detail="Modelo do contrato não encontrado.",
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

    data_nascimento = (
        formatar_data_br(
            cliente.data_nascimento
        )
    )

    pagina1 = pdf[0]

    escrever_sobre_linha(
        pagina1,
        94,
        209,
        cliente.nome,
        275,
        8.2,
    )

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

    escrever_sobre_linha(
        pagina1,
        267,
        220,
        cliente.rg or "",
        115,
        8.0,
    )

    escrever_sobre_linha(
        pagina1,
        135,
        231,
        data_nascimento,
        48,
        7.4,
    )

    escrever_sobre_linha(
        pagina1,
        286,
        231,
        cliente.beneficio_inss
        or "",
        125,
        7.8,
    )

    escrever_sobre_linha(
        pagina1,
        94,
        254,
        endereco,
        318,
        7.4,
    )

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

    data_documento = (
        obter_data_documento(
            dados.data_contrato
        )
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

    nome_arquivo = (
        "Contrato_Prestacao_Servicos_"
        f"{cliente.nome.replace(' ', '_')}_"
        f"{uuid4().hex[:8]}.pdf"
    )

    caminho_saida = (
        GENERATED_DIR /
        nome_arquivo
    )

    pdf.save(
        str(caminho_saida),
        garbage=4,
        deflate=True,
    )

    pdf.close()

    return caminho_saida


# =========================================================
# GERAR RECIBO
# =========================================================

def gerar_pdf_recibo(
    cliente,
    dados: ReciboRequest,
) -> Path:

    if not RECIBO_TEMPLATE.exists():
        raise HTTPException(
            status_code=500,
            detail="Modelo do recibo não encontrado.",
        )

    forma = (
        dados.forma_pagamento
        .strip()
        .lower()
    )

    if forma not in [
        "dinheiro",
        "pix",
    ]:
        raise HTTPException(
            status_code=400,
            detail=(
                "Forma de pagamento deve ser "
                "'dinheiro' ou 'pix'."
            ),
        )

    GENERATED_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    pdf = fitz.open(
        str(RECIBO_TEMPLATE)
    )

    endereco = montar_endereco(
        cliente
    )

    data_pagamento = (
        obter_data_documento(
            dados.data_pagamento
        )
    )

    pagina1 = pdf[0]

    resultados_cliente = (
        pagina1.search_for(
            "CLIENTE/CONTRATANTE:"
        )
    )

    if resultados_cliente:
        rect = resultados_cliente[0]

        escrever_sobre_linha(
            pagina1,
            94,
            rect.y1 + 8,
            cliente.nome,
            290,
            8.0,
        )

    resultados_cpf = (
        pagina1.search_for(
            "CPF:"
        )
    )

    if resultados_cpf:
        rect = resultados_cpf[0]

        inserir_texto_ajustado(
            pagina1,
            rect.x1 + 5,
            rect.y1 - 1,
            formatar_cpf(
                cliente.cpf
            ),
            160,
            8.0,
        )

    resultados_rg = (
        pagina1.search_for(
            "RG:"
        )
    )

    if resultados_rg:
        rect = resultados_rg[0]

        inserir_texto_ajustado(
            pagina1,
            rect.x1 + 5,
            rect.y1 - 1,
            cliente.rg or "",
            125,
            8.0,
        )

    resultados_endereco = (
        pagina1.search_for(
            "ENDEREÇO:"
        )
    )

    if resultados_endereco:
        rect = resultados_endereco[0]

        inserir_texto_ajustado(
            pagina1,
            rect.x1 + 4,
            rect.y1 - 1,
            endereco,
            125,
            6.6,
        )

    escrever_sobre_linha(
        pagina1,
        94,
        224,
        limpar_moeda(
            dados.valor_recebido
        ),
        105,
        8.0,
    )

    escrever_sobre_linha(
        pagina1,
        222,
        224,
        dados.valor_extenso,
        195,
        7.0,
    )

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
                    rect.x0 - 10,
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
                rect.y1 + 16,
                dados.outros_servicos,
                290,
                7.2,
            )

    if forma == "dinheiro":
        marcar_opcao(
            pagina1,
            "DINHEIRO",
        )

    elif forma == "pix":
        marcar_opcao(
            pagina1,
            "PIX",
        )

    resultados_data = (
        pagina1.search_for(
            "Data do pagamento:"
        )
    )

    if resultados_data:
        rect = resultados_data[0]

        inserir_texto_ajustado(
            pagina1,
            rect.x1 + 5,
            rect.y1 - 1,
            data_pagamento.strftime(
                "%d/%m/%Y"
            ),
            100,
            8.0,
        )

    if (
        forma == "pix"
        and
        dados.identificacao_pix.strip()
    ):
        resultados_pix = (
            pagina1.search_for(
                "Identificação do PIX, se aplicável:"
            )
        )

        if resultados_pix:
            rect = resultados_pix[0]

            inserir_texto_ajustado(
                pagina1,
                rect.x1 + 5,
                rect.y1 - 1,
                dados.identificacao_pix,
                220,
                7.6,
            )

    pagina2 = pdf[1]

    resultados_campina = (
        pagina2.search_for(
            "Campina Grande/PB"
        )
    )

    if resultados_campina:
        rect = resultados_campina[0]

        inserir_data_extenso(
            pagina2,
            data_pagamento,
            rect.x1 + 12,
            rect.x1 + 62,
            rect.x1 + 205,
            rect.y1 - 1,
        )

    resultados_nome = (
        pagina2.search_for(
            "Nome:"
        )
    )

    if resultados_nome:
        rect = resultados_nome[0]

        inserir_texto_ajustado(
            pagina2,
            rect.x1 + 5,
            rect.y1 - 1,
            cliente.nome,
            285,
            8.0,
        )

    resultados_cpf_p2 = (
        pagina2.search_for(
            "CPF:"
        )
    )

    if resultados_cpf_p2:
        rect = resultados_cpf_p2[0]

        inserir_texto_ajustado(
            pagina2,
            rect.x1 + 5,
            rect.y1 - 1,
            formatar_cpf(
                cliente.cpf
            ),
            180,
            8.0,
        )

    nome_arquivo = (
        "Recibo_"
        f"{cliente.nome.replace(' ', '_')}_"
        f"{uuid4().hex[:8]}.pdf"
    )

    caminho_saida = (
        GENERATED_DIR /
        nome_arquivo
    )

    pdf.save(
        str(caminho_saida),
        garbage=4,
        deflate=True,
    )

    pdf.close()

    return caminho_saida


# =========================================================
# GERAR ACOMPANHAMENTO PRESENCIAL
# =========================================================

def gerar_pdf_acompanhamento(
    cliente,
    dados: AcompanhamentoRequest,
) -> Path:

    if not ACOMPANHAMENTO_TEMPLATE.exists():
        raise HTTPException(
            status_code=500,
            detail=(
                "Modelo de Acompanhamento "
                "Presencial não encontrado."
            ),
        )

    if dados.vigencia not in [
        "diligencia",
        "12_meses",
    ]:
        raise HTTPException(
            status_code=400,
            detail=(
                "A vigência deve ser "
                "'diligencia' ou '12_meses'."
            ),
        )

    GENERATED_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    pdf = fitz.open(
        str(
            ACOMPANHAMENTO_TEMPLATE
        )
    )

    endereco = montar_endereco(
        cliente
    )

    # =====================================================
    # PÁGINA 1 - CLIENTE
    # =====================================================

    pagina1 = pdf[0]

    escrever_sobre_linha(
        pagina1,
        94,
        196,
        cliente.nome,
        275,
        9.5,
    )

    escrever_sobre_linha(
        pagina1,
        94,
        237,
        formatar_cpf(
            cliente.cpf
        ),
        225,
        9.3,
    )

    escrever_sobre_linha(
        pagina1,
        390,
        237,
        cliente.rg or "",
        80,
        9.0,
    )

    escrever_sobre_linha(
        pagina1,
        94,
        293,
        endereco,
        315,
        9.0,
    )

    escrever_sobre_linha(
        pagina1,
        175,
        334,
        formatar_telefone(
            cliente.telefone
        ),
        215,
        9.3,
    )

    # =====================================================
    # PÁGINA 2 - PREPOSTO
    # =====================================================

    pagina2 = pdf[1]

    escrever_sobre_linha(
        pagina2,
        94,
        602,
        dados.nome_preposto,
        315,
        9.5,
    )

    escrever_sobre_linha(
        pagina2,
        94,
        659,
        formatar_cpf(
            dados.cpf_preposto
        ),
        175,
        9.3,
    )

    escrever_sobre_linha(
        pagina2,
        343,
        659,
        dados.rg_preposto,
        75,
        9.0,
    )

    escrever_sobre_linha(
        pagina2,
        230,
        676,
        dados.cargo_preposto,
        185,
        9.0,
    )

    # =====================================================
    # PÁGINA 3 - DILIGÊNCIA
    # =====================================================

    pagina3 = pdf[2]

    escrever_sobre_linha(
        pagina3,
        94,
        54,
        dados.orgao_instituicao,
        315,
        9.3,
    )

    escrever_sobre_linha(
        pagina3,
        94,
        111,
        dados.local,
        315,
        9.3,
    )

    escrever_sobre_linha(
        pagina3,
        135,
        151,
        formatar_data_br(
            dados.data_diligencia
        ),
        125,
        9.0,
    )

    escrever_sobre_linha(
        pagina3,
        485,
        151,
        dados.horario,
        70,
        9.5,
    )

    # =====================================================
    # FINALIDADE - CORRIGIDA
    # =====================================================

    inserir_finalidade_acompanhamento(
        pagina3,
        dados.finalidade,
    )

    # =====================================================
    # VIGÊNCIA
    # =====================================================

    if dados.vigencia == "diligencia":

        resultados = pagina3.search_for(
            "Para a diligência acima especificada."
        )

        if resultados:
            rect = resultados[0]

            pagina3.insert_text(
                (
                    89,
                    rect.y1 - 2,
                ),
                "X",
                fontsize=8.5,
                fontname="Helvetica-Bold",
                color=(0, 0, 0),
            )

    elif dados.vigencia == "12_meses":

        resultados = pagina3.search_for(
            "Pelo período de doze meses."
        )

        if resultados:
            rect = resultados[0]

            pagina3.insert_text(
                (
                    89,
                    rect.y1 - 2,
                ),
                "X",
                fontsize=8.5,
                fontname="Helvetica-Bold",
                color=(0, 0, 0),
            )

    # =====================================================
    # CLIENTE - ASSINATURA
    # =====================================================

    escrever_sobre_linha(
        pagina3,
        94,
        547,
        cliente.nome,
        315,
        9.5,
    )

    escrever_sobre_linha(
        pagina3,
        94,
        604,
        formatar_cpf(
            cliente.cpf
        ),
        220,
        9.3,
    )

    # =====================================================
    # PÁGINA 4 - PREPOSTO
    # =====================================================

    pagina4 = pdf[3]

    escrever_sobre_linha(
        pagina4,
        94,
        284,
        dados.nome_preposto,
        315,
        9.5,
    )

    escrever_sobre_linha(
        pagina4,
        125,
        323,
        formatar_cpf(
            dados.cpf_preposto
        ),
        210,
        9.3,
    )

    # =====================================================
    # DATA FINAL
    # =====================================================

    data_final = obter_data_documento(
        dados.data_documento
        or dados.data_diligencia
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
        pagina4,
        324,
        623,
        f"{data_final.day:02d}",
        35,
        9.2,
    )

    escrever_sobre_linha(
        pagina4,
        100,
        640,
        meses[
            data_final.month
        ],
        160,
        9.2,
    )

    escrever_sobre_linha(
        pagina4,
        310,
        640,
        str(
            data_final.year
        ),
        55,
        9.2,
    )

    # =====================================================
    # SALVAR
    # =====================================================

    nome_arquivo = (
        "Acompanhamento_Presencial_"
        f"{cliente.nome.replace(' ', '_')}_"
        f"{uuid4().hex[:8]}.pdf"
    )

    caminho_saida = (
        GENERATED_DIR /
        nome_arquivo
    )

    pdf.save(
        str(caminho_saida),
        garbage=4,
        deflate=True,
    )

    pdf.close()

    return caminho_saida


# =========================================================
# HISTÓRICO - CONSULTA E DOWNLOAD
# =========================================================

@router.get(
    "/historico"
)
def listar_historico(
    cliente_id: int | None = None,
    cpf: str | None = None,
    documento: str | None = None,
    db: Session = Depends(
        get_db
    ),
):
    query = (
        db.query(
            models.HistoricoDocumento
        )
        .join(
            models.Cliente,
            models.Cliente.id
            == models.HistoricoDocumento.cliente_id,
        )
    )

    if cliente_id is not None:
        query = query.filter(
            models.HistoricoDocumento.cliente_id
            == cliente_id
        )

    if cpf:
        cpf_limpo = "".join(
            caractere
            for caractere in cpf
            if caractere.isdigit()
        )

        query = query.filter(
            models.Cliente.cpf
            == cpf_limpo
        )

    if documento:
        query = query.filter(
            models.HistoricoDocumento.documentos.ilike(
                f"%{documento.strip()}%"
            )
        )

    registros = (
        query
        .order_by(
            models.HistoricoDocumento.data_geracao.desc(),
            models.HistoricoDocumento.id.desc(),
        )
        .all()
    )

    return [
        {
            "id": registro.id,
            "cliente_id": registro.cliente_id,
            "cliente_nome": (
                registro.cliente.nome
                if registro.cliente
                else ""
            ),
            "cliente_cpf": (
                registro.cliente.cpf
                if registro.cliente
                else ""
            ),
            "documentos": registro.documentos,
            "tipo_arquivo": registro.tipo_arquivo,
            "nome_arquivo": registro.nome_arquivo,
            "data_geracao": (
                registro.data_geracao.isoformat()
                if registro.data_geracao
                else None
            ),
        }
        for registro in registros
    ]


@router.get(
    "/historico/{historico_id}/arquivo"
)
def baixar_arquivo_historico(
    historico_id: int,
    db: Session = Depends(
        get_db
    ),
):
    registro = (
        db.query(
            models.HistoricoDocumento
        )
        .filter(
            models.HistoricoDocumento.id
            == historico_id
        )
        .first()
    )

    if not registro:
        raise HTTPException(
            status_code=404,
            detail="Registro de histórico não encontrado.",
        )

    nome_seguro = Path(
        registro.nome_arquivo
    ).name

    caminho_arquivo = (
        GENERATED_DIR /
        nome_seguro
    )

    if not caminho_arquivo.exists():
        raise HTTPException(
            status_code=404,
            detail=(
                "O registro existe, mas o arquivo "
                "não está mais disponível no servidor."
            ),
        )

    tipo = (
        registro.tipo_arquivo
        or ""
    ).upper()

    media_type = (
        "application/zip"
        if tipo == "ZIP"
        else "application/pdf"
    )

    return FileResponse(
        path=str(
            caminho_arquivo
        ),
        media_type=media_type,
        filename=nome_seguro,
    )


# =========================================================
# ROTAS INDIVIDUAIS
# =========================================================

@router.post(
    "/portabilidade/{cliente_id}"
)
def gerar_portabilidade(
    cliente_id: int,
    dados: PortabilidadeRequest,
    db: Session = Depends(
        get_db
    ),
):
    cliente = (
        db.query(
            models.Cliente
        )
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

    caminho_saida = (
        gerar_pdf_portabilidade(
            cliente,
            dados,
        )
    )

    registrar_historico(
        db=db,
        cliente_id=cliente.id,
        documentos="Termo de Portabilidade",
        tipo_arquivo="PDF",
        nome_arquivo=caminho_saida.name,
    )

    return FileResponse(
        path=str(
            caminho_saida
        ),
        media_type="application/pdf",
        filename=(
            "Termo_Portabilidade_"
            f"{cliente.nome.replace(' ', '_')}.pdf"
        ),
    )


@router.post(
    "/contrato/{cliente_id}"
)
def gerar_contrato(
    cliente_id: int,
    dados: ContratoRequest,
    db: Session = Depends(
        get_db
    ),
):
    cliente = (
        db.query(
            models.Cliente
        )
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

    caminho_saida = (
        gerar_pdf_contrato(
            cliente,
            dados,
        )
    )

    registrar_historico(
        db=db,
        cliente_id=cliente.id,
        documentos="Contrato de Prestação de Serviços",
        tipo_arquivo="PDF",
        nome_arquivo=caminho_saida.name,
    )

    return FileResponse(
        path=str(
            caminho_saida
        ),
        media_type="application/pdf",
        filename=(
            "Contrato_Prestacao_Servicos_"
            f"{cliente.nome.replace(' ', '_')}.pdf"
        ),
    )


@router.post(
    "/recibo/{cliente_id}"
)
def gerar_recibo(
    cliente_id: int,
    dados: ReciboRequest,
    db: Session = Depends(
        get_db
    ),
):
    cliente = (
        db.query(
            models.Cliente
        )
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

    caminho_saida = (
        gerar_pdf_recibo(
            cliente,
            dados,
        )
    )

    registrar_historico(
        db=db,
        cliente_id=cliente.id,
        documentos="Recibo",
        tipo_arquivo="PDF",
        nome_arquivo=caminho_saida.name,
    )

    return FileResponse(
        path=str(
            caminho_saida
        ),
        media_type="application/pdf",
        filename=(
            "Recibo_"
            f"{cliente.nome.replace(' ', '_')}.pdf"
        ),
    )


@router.post(
    "/acompanhamento/{cliente_id}"
)
def gerar_acompanhamento(
    cliente_id: int,
    dados: AcompanhamentoRequest,
    db: Session = Depends(
        get_db
    ),
):
    cliente = (
        db.query(
            models.Cliente
        )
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

    caminho_saida = (
        gerar_pdf_acompanhamento(
            cliente,
            dados,
        )
    )

    registrar_historico(
        db=db,
        cliente_id=cliente.id,
        documentos="Acompanhamento Presencial",
        tipo_arquivo="PDF",
        nome_arquivo=caminho_saida.name,
    )

    return FileResponse(
        path=str(
            caminho_saida
        ),
        media_type="application/pdf",
        filename=(
            "Acompanhamento_Presencial_"
            f"{cliente.nome.replace(' ', '_')}.pdf"
        ),
    )


# =========================================================
# GERAÇÃO MÚLTIPLA / ZIP
# =========================================================

@router.post(
    "/gerar-multiplos/{cliente_id}"
)
def gerar_multiplos(
    cliente_id: int,
    dados: GeracaoMultiplaRequest,
    db: Session = Depends(
        get_db
    ),
):
    cliente = (
        db.query(
            models.Cliente
        )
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

    if not dados.documentos:
        raise HTTPException(
            status_code=400,
            detail=(
                "Nenhum documento selecionado."
            ),
        )

    arquivos_gerados: list[
        Path
    ] = []

    if (
        "contrato"
        in dados.documentos
    ):
        if dados.contrato is None:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Dados do contrato não foram enviados."
                ),
            )

        arquivos_gerados.append(
            gerar_pdf_contrato(
                cliente,
                dados.contrato,
            )
        )

    if (
        "portabilidade"
        in dados.documentos
    ):
        if (
            dados.portabilidade
            is None
        ):
            raise HTTPException(
                status_code=400,
                detail=(
                    "Dados da portabilidade não foram enviados."
                ),
            )

        arquivos_gerados.append(
            gerar_pdf_portabilidade(
                cliente,
                dados.portabilidade,
            )
        )

    if (
        "recibo"
        in dados.documentos
    ):
        if dados.recibo is None:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Dados do recibo não foram enviados."
                ),
            )

        arquivos_gerados.append(
            gerar_pdf_recibo(
                cliente,
                dados.recibo,
            )
        )

    if (
        "acompanhamento"
        in dados.documentos
    ):
        if (
            dados.acompanhamento
            is None
        ):
            raise HTTPException(
                status_code=400,
                detail=(
                    "Dados do Acompanhamento Presencial não foram enviados."
                ),
            )

        arquivos_gerados.append(
            gerar_pdf_acompanhamento(
                cliente,
                dados.acompanhamento,
            )
        )

    if not arquivos_gerados:
        raise HTTPException(
            status_code=400,
            detail=(
                "Nenhum documento implementado foi selecionado."
            ),
        )

    GENERATED_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    nome_cliente = (
        cliente.nome
        .strip()
        .replace(
            " ",
            "_",
        )
    )

    nome_zip_interno = (
        f"Documentos_{nome_cliente}_"
        f"{uuid4().hex[:8]}.zip"
    )

    caminho_zip = (
        GENERATED_DIR /
        nome_zip_interno
    )

    with zipfile.ZipFile(
        caminho_zip,
        mode="w",
        compression=(
            zipfile.ZIP_DEFLATED
        ),
    ) as arquivo_zip:

        for arquivo in arquivos_gerados:
            arquivo_zip.write(
                filename=str(
                    arquivo
                ),
                arcname=(
                    arquivo.name
                ),
            )

    documentos_historico = (
        formatar_lista_documentos(
            dados.documentos
        )
    )

    registrar_historico(
        db=db,
        cliente_id=cliente.id,
        documentos=documentos_historico,
        tipo_arquivo="ZIP",
        nome_arquivo=caminho_zip.name,
    )

    return FileResponse(
        path=str(
            caminho_zip
        ),
        media_type="application/zip",
        filename=(
            f"Documentos_{nome_cliente}.zip"
        ),
    )
