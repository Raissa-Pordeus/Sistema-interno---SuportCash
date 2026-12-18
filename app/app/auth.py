"""Autenticacao da SuportCash. Usa cookie HttpOnly e token assinado com HMAC.

O segredo da aplicacao deve ser persistente e exclusivo deste ambiente.
Nao disponibilize a API em rede publica sem HTTPS e revisao de seguranca.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from . import models
from .database import SessionLocal
from .seguranca_conta import exige_troca_senha, configurar_troca_obrigatoria
from .perfis import NIVEIS_VALIDOS

router = APIRouter(prefix="/auth", tags=["Autenticacao"])
COOKIE_NAME = "suportcash_sessao"
SESSION_SECONDS = 8 * 60 * 60
MAX_LOGIN_ATTEMPTS = 10
LOGIN_WINDOW_SECONDS = 15 * 60
_LOCK = threading.Lock()
_LOGIN_FAILURES: dict[str, deque[float]] = defaultdict(deque)
ROOT_DIR = Path(__file__).resolve().parent.parent


def config_value(nome: str, default: str = "") -> str:
    value = os.environ.get(nome)
    if value is not None:
        return value

    env_file = ROOT_DIR / ".env"
    if env_file.is_file():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            if key.strip() == nome:
                return val.strip().strip('"').strip("'")
    return default


SECRET_KEY = config_value("SUPORTCASH_SECRET_KEY")
if len(SECRET_KEY) < 48:
    raise RuntimeError(
        "SUPORTCASH_SECRET_KEY ausente ou curta. "
        "Gere o arquivo backend/.env antes de iniciar o servidor."
    )

SECRET_BYTES = SECRET_KEY.encode("utf-8")
COOKIE_SECURE = config_value("SUPORTCASH_COOKIE_SECURE", "false").lower() == "true"


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class Credenciais(BaseModel):
    usuario: str
    senha: str


def _base64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _unbase64url(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def assinatura_senha(senha_hash: str) -> str:
    """Vincula os cookies ao hash atual, invalidando sessoes apos trocar a senha."""
    return hmac.new(
        SECRET_BYTES,
        b"senha-v1:" + senha_hash.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def criar_token(usuario_id: int, senha_hash: str) -> tuple[str, str]:
    csrf = secrets.token_urlsafe(32)
    payload = json.dumps(
        {"sub": usuario_id, "exp": int(time.time()) + SESSION_SECONDS,
         "csrf": csrf, "pwd": assinatura_senha(senha_hash)},
        separators=(",", ":"),
    ).encode("utf-8")
    encoded = _base64url(payload)
    signature = hmac.new(SECRET_BYTES, encoded.encode("ascii"), hashlib.sha256).digest()
    return f"{encoded}.{_base64url(signature)}", csrf


def validar_token(token: str) -> dict:
    if not token or len(token) > 4096:
        raise ValueError("Sessao ausente")
    try:
        encoded, signature = token.split(".", 1)
        expected = hmac.new(SECRET_BYTES, encoded.encode("ascii"), hashlib.sha256).digest()
        if not hmac.compare_digest(_unbase64url(signature), expected):
            raise ValueError("Assinatura invalida")
        payload = json.loads(_unbase64url(encoded))
        if (
            not isinstance(payload, dict)
            or type(payload.get("sub")) is not int
            or not isinstance(payload.get("csrf"), str)
            or not isinstance(payload.get("pwd"), str)
            or len(payload["pwd"]) != 64
            or type(payload.get("exp")) is not int
            or payload["exp"] <= int(time.time())
        ):
            raise ValueError("Sessao expirada ou invalida")
        return payload
    except (TypeError, KeyError, ValueError, UnicodeError, json.JSONDecodeError) as exc:
        raise ValueError("Sessao invalida") from exc


def usuario_publico(usuario: models.UsuarioEquipe, db: Session) -> dict:
    return {
        "id": usuario.id,
        "nome": usuario.nome,
        "usuario": usuario.usuario,
        "cargo": usuario.cargo,
        "nivel_acesso": usuario.nivel_acesso,
        "ativo": bool(usuario.ativo),
        "troca_obrigatoria": exige_troca_senha(db, usuario.id),
    }


def _registrar_falha(ip: str) -> None:
    agora = time.monotonic()
    with _LOCK:
        historico = _LOGIN_FAILURES[ip]
        historico.append(agora)
        while historico and agora - historico[0] > LOGIN_WINDOW_SECONDS:
            historico.popleft()


def _limite_atingido(ip: str) -> bool:
    agora = time.monotonic()
    with _LOCK:
        historico = _LOGIN_FAILURES[ip]
        while historico and agora - historico[0] > LOGIN_WINDOW_SECONDS:
            historico.popleft()
        return len(historico) >= MAX_LOGIN_ATTEMPTS


@router.post("/login")
def login(dados: Credenciais, request: Request, response: Response, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else "desconhecido"
    if _limite_atingido(ip):
        raise HTTPException(status_code=429, detail="Muitas tentativas. Tente novamente em alguns minutos.")

    username = dados.usuario.strip().lower()
    usuario = db.query(models.UsuarioEquipe).filter(models.UsuarioEquipe.usuario == username).first()
    valido = False
    if usuario and usuario.ativo and usuario.nivel_acesso in NIVEIS_VALIDOS:
        try:
            valido = bcrypt.checkpw(dados.senha.encode("utf-8"), usuario.senha_hash.encode("utf-8"))
        except (ValueError, TypeError):
            valido = False

    if not valido:
        _registrar_falha(ip)
        raise HTTPException(status_code=401, detail="Usuário ou senha inválidos.")

    with _LOCK:
        _LOGIN_FAILURES.pop(ip, None)

    token, csrf = criar_token(usuario.id, usuario.senha_hash)
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=SESSION_SECONDS,
        path="/",
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="strict",
    )
    return {"usuario": usuario_publico(usuario, db), "csrf_token": csrf}


@router.get("/me")
def me(request: Request, db: Session = Depends(get_db)):
    # A autenticacao e autorizacao acontecem no middleware em main.py.
    usuario = db.get(models.UsuarioEquipe, request.state.usuario_id)
    return {"usuario": usuario_publico(usuario, db), "csrf_token": request.state.csrf_token}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(key=COOKIE_NAME, path="/", samesite="strict", secure=COOKIE_SECURE)
    return {"mensagem": "Sessão encerrada."}


class AlteracaoSenha(BaseModel):
    senha_atual: str = Field(min_length=1, max_length=256)
    nova_senha: str = Field(min_length=10, max_length=72)
    confirmar_senha: str = Field(min_length=1, max_length=72)


@router.post("/alterar-senha")
def alterar_senha(
    dados: AlteracaoSenha,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    """Troca a senha do usuario logado, nunca a de outro funcionario."""
    usuario = db.get(models.UsuarioEquipe, request.state.usuario_id)
    if usuario is None or not usuario.ativo:
        raise HTTPException(status_code=401, detail="Sessão inválida. Faça login novamente.")

    senha_atual_bytes = dados.senha_atual.encode("utf-8")
    nova_senha_bytes = dados.nova_senha.encode("utf-8")

    if len(nova_senha_bytes) > 72:
        raise HTTPException(status_code=400, detail="A nova senha deve ter no máximo 72 bytes.")
    if dados.nova_senha != dados.confirmar_senha:
        raise HTTPException(status_code=400, detail="A confirmação não corresponde à nova senha.")

    try:
        atual_correta = bcrypt.checkpw(
            senha_atual_bytes, usuario.senha_hash.encode("utf-8")
        )
    except (ValueError, TypeError):
        atual_correta = False
    if not atual_correta:
        raise HTTPException(status_code=400, detail="A senha atual está incorreta.")

    if hmac.compare_digest(dados.senha_atual, dados.nova_senha):
        raise HTTPException(status_code=400, detail="A nova senha deve ser diferente da senha atual.")

    usuario.senha_hash = bcrypt.hashpw(nova_senha_bytes, bcrypt.gensalt()).decode("utf-8")
    # Libera todas as rotas depois da nova senha: a atual nao e mais provisoria.
    configurar_troca_obrigatoria(db, usuario.id, False)
    db.commit()
    db.refresh(usuario)

    # Nova sessao apenas neste navegador. Os cookies antigos de outros dispositivos
    # ficam invalidos porque contem o identificador da senha anterior.
    token, csrf = criar_token(usuario.id, usuario.senha_hash)
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=SESSION_SECONDS,
        path="/",
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="strict",
    )
    return {
        "mensagem": "Senha alterada com sucesso.",
        "usuario": usuario_publico(usuario, db),
        "csrf_token": csrf,
    }
