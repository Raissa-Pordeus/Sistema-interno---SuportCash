"""Armazenamento privado de contratos assinados anexados aos clientes.

Administradores, consultores e digitadores alcançam estas rotas conforme
controle adicional feito pelo middleware de autorização em main.py. Os arquivos não ficam em
diretórios públicos do frontend e nunca usam o nome enviado pelo usuário como
nome físico no disco.
"""
from __future__ import annotations

import os
from datetime import datetime
from pathlib import Path
from urllib.parse import quote
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from . import models
from .database import SessionLocal


router = APIRouter(prefix="/contratos-assinados", tags=["Contratos assinados"])

# Caminho absoluto dentro de backend/storage, fora de frontend/public.
PASTA_ARQUIVOS = Path(__file__).resolve().parent.parent / "storage" / "contratos_assinados"
TAMANHO_MAXIMO = 15 * 1024 * 1024
TAMANHO_BLOCO = 64 * 1024

EXTENSOES_MIME = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class ContratoAssinadoResponse(BaseModel):
    id: int
    cliente_id: int
    nome_original: str
    tipo_mime: str
    tamanho_bytes: int
    enviado_por_id: int
    enviado_por_nome: str
    enviado_em: datetime

    model_config = ConfigDict(from_attributes=True)


def nome_original_seguro(nome: str | None) -> str:
    # Remove qualquer caminho enviado pelo navegador e caracteres de controle.
    nome = (nome or "documento").replace("\\", "/").split("/")[-1]
    nome = "".join(caractere for caractere in nome if caractere.isprintable()).strip()
    if not nome or nome in {".", ".."}:
        nome = "documento"
    return nome[:255]


def detectar_mime(extensao: str, cabecalho: bytes) -> str | None:
    if extensao == ".pdf" and cabecalho.startswith(b"%PDF-"):
        return "application/pdf"
    if extensao in {".jpg", ".jpeg"} and cabecalho.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if extensao == ".png" and cabecalho.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    return None


@router.get("", response_model=list[ContratoAssinadoResponse])
def listar_contratos_assinados(
    cliente_id: int = Query(..., gt=0),
    db: Session = Depends(get_db),
):
    cliente = db.get(models.Cliente, cliente_id)
    if cliente is None:
        raise HTTPException(status_code=404, detail="Cliente não encontrado.")

    return (
        db.query(models.ContratoAssinado)
        .filter(models.ContratoAssinado.cliente_id == cliente_id)
        .order_by(models.ContratoAssinado.enviado_em.desc(), models.ContratoAssinado.id.desc())
        .all()
    )


@router.post("", response_model=ContratoAssinadoResponse, status_code=201)
async def enviar_contrato_assinado(
    request: Request,
    cliente_id: int = Form(...),
    arquivo: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    cliente = db.get(models.Cliente, cliente_id)
    if cliente is None:
        raise HTTPException(status_code=404, detail="Cliente não encontrado.")

    usuario = db.get(models.UsuarioEquipe, request.state.usuario_id)
    if usuario is None or not usuario.ativo:
        raise HTTPException(status_code=401, detail="Sessão inválida.")

    nome_original = nome_original_seguro(arquivo.filename)
    extensao = Path(nome_original).suffix.lower()
    if extensao not in EXTENSOES_MIME:
        raise HTTPException(
            status_code=415,
            detail="Formato não permitido. Envie PDF, JPG, JPEG ou PNG.",
        )

    PASTA_ARQUIVOS.mkdir(parents=True, exist_ok=True, mode=0o700)
    try:
        os.chmod(PASTA_ARQUIVOS, 0o700)
    except OSError:
        # Alguns volumes montados pelo Windows não permitem permissões POSIX.
        pass
    identificador = uuid4().hex
    temporario = PASTA_ARQUIVOS / f"{identificador}.upload"
    destino = PASTA_ARQUIVOS / f"{identificador}{extensao}"
    total = 0
    cabecalho = bytearray()

    try:
        with temporario.open("xb") as arquivo_disco:
            while True:
                bloco = await arquivo.read(TAMANHO_BLOCO)
                if not bloco:
                    break

                total += len(bloco)
                if total > TAMANHO_MAXIMO:
                    raise HTTPException(
                        status_code=413,
                        detail="O arquivo ultrapassa o limite de 15 MB.",
                    )

                if len(cabecalho) < 16:
                    cabecalho.extend(bloco[: 16 - len(cabecalho)])
                arquivo_disco.write(bloco)

        try:
            os.chmod(temporario, 0o600)
        except OSError:
            pass

        if total == 0:
            raise HTTPException(status_code=400, detail="O arquivo está vazio.")

        mime_real = detectar_mime(extensao, bytes(cabecalho))
        if mime_real is None:
            raise HTTPException(
                status_code=415,
                detail="O conteúdo do arquivo não corresponde ao formato informado.",
            )

        destino = PASTA_ARQUIVOS / f"{identificador}{extensao}"
        temporario.replace(destino)

        registro = models.ContratoAssinado(
            cliente_id=cliente_id,
            nome_original=nome_original,
            nome_armazenado=destino.name,
            tipo_mime=mime_real,
            tamanho_bytes=total,
            enviado_por_id=usuario.id,
            enviado_por_nome=usuario.nome,
        )
        db.add(registro)
        db.commit()
        db.refresh(registro)
        return registro

    except HTTPException:
        db.rollback()
        temporario.unlink(missing_ok=True)
        destino.unlink(missing_ok=True)
        raise
    except Exception:
        db.rollback()
        temporario.unlink(missing_ok=True)
        destino.unlink(missing_ok=True)
        raise
    finally:
        await arquivo.close()


@router.get("/{contrato_id}/arquivo")
def acessar_arquivo_contrato(
    contrato_id: int,
    visualizar: bool = Query(False),
    db: Session = Depends(get_db),
):
    registro = db.get(models.ContratoAssinado, contrato_id)
    if registro is None:
        raise HTTPException(status_code=404, detail="Documento não encontrado.")

    caminho = (PASTA_ARQUIVOS / registro.nome_armazenado).resolve()
    if caminho.parent != PASTA_ARQUIVOS.resolve() or not caminho.is_file():
        raise HTTPException(status_code=404, detail="O arquivo não está disponível.")

    disposicao = "inline" if visualizar else "attachment"
    nome_codificado = quote(registro.nome_original, safe="")
    return FileResponse(
        path=caminho,
        media_type=registro.tipo_mime,
        headers={
            "Content-Disposition": f"{disposicao}; filename*=UTF-8''{nome_codificado}",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )
