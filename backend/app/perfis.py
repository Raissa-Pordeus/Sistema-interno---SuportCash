"""Únicos perfis autorizados no Sistema SuportCash."""
from typing import Literal

NivelAcesso = Literal["administrador", "consultor", "telemarketing", "digitador"]
NIVEIS_VALIDOS = frozenset({"administrador", "consultor", "telemarketing", "digitador"})
