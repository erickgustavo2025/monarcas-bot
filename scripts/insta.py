"""Instagram pela conta compartilhada do bot (só ver: perfil, stories, destaques, posts).

Usado pelo src/insta.js. Roda no Python do .venv-dl, com a biblioteca instagrapi (API do app de celular).
Sem monitoramento: cada chamada é um pedido de alguém no WhatsApp.

    python3 insta.py perfil <usuario> | stories <usuario> | destaques <usuario> | destaque <id> | posts <usuario> [n] | seguir <usuario>

O sessionid vem na variável MONARCAS_INSTA_SESSIONID (nunca na linha de comando: apareceria no ps).
A sessão fica salva em MONARCAS_INSTA_SESSAO. Com MONARCAS_INSTA_DEMO=1 usa perfis de mentira (pra testar).
Responde sempre um JSON numa linha: {"ok": true, ...} ou {"ok": false, "erro": "<tipo>", "msg": "..."}.
"""

import hashlib
import json
import os
import re
import sys
from pathlib import Path


def ts(d):
    return int(d.timestamp()) if d else 0


def midia_de(s):
    """Story ou post (de um item só): o arquivo de maior qualidade."""
    video = getattr(s, "media_type", 1) == 2 and getattr(s, "video_url", None)
    return {"tipo": "video" if video else "foto", "url": str(video or s.thumbnail_url or ""), "quando": ts(getattr(s, "taken_at", None))}


# ---------- conta de mentira (MONARCAS_INSTA_DEMO=1) ----------

class Obj:
    def __init__(self, **k):
        self.__dict__.update(k)


class ClienteDemo:
    PERFIS = {
        "ana.fotografa": dict(pk="1000", full_name="Ana Lima", biography="Fotografia de rua", is_private=False, stories=2, destaques=2),
        "perfil.privado": dict(pk="1001", full_name="Privado", biography="", is_private=True, stories=0, destaques=0),
        "sem.stories": dict(pk="1002", full_name="Sem Stories", biography="nada hoje", is_private=False, stories=0, destaques=0),
    }

    def _p(self, nome):
        if nome not in self.PERFIS:
            from instagrapi.exceptions import UserNotFound
            raise UserNotFound("not found")
        return self.PERFIS[nome]

    def user_info_by_username(self, nome, use_cache=False):
        p = self._p(nome)
        return Obj(pk=p["pk"], username=nome, full_name=p["full_name"], biography=p["biography"], is_private=p["is_private"],
                   is_verified=False, profile_pic_url_hd=f"demo://foto/{nome}", profile_pic_url=None,
                   follower_count=1234, following_count=56, media_count=78)

    def _por_pk(self, pk):
        return next(p for p in self.PERFIS.values() if p["pk"] == str(pk))

    def user_friendship_v1(self, pk):
        return Obj(following=False, outgoing_request=False)

    def _item(self, i, nome="x"):
        from datetime import datetime, timezone
        return Obj(media_type=2 if i % 2 else 1, video_url=f"demo://video/{nome}/{i}" if i % 2 else None,
                   thumbnail_url=f"demo://foto/{nome}/{i}", taken_at=datetime.now(timezone.utc), resources=[], caption_text=f"post {i}", code=f"C{i}", product_type="")

    def user_stories(self, pk):
        return [self._item(i, "story") for i in range(self._por_pk(pk)["stories"])]

    def user_highlights(self, pk):
        return [Obj(pk=f"178{i}", title=f"Destaque {i + 1}", media_count=2, cover_media={}) for i in range(self._por_pk(pk)["destaques"])]

    def highlight_info(self, pk):
        return Obj(pk=pk, title="Destaque", items=[self._item(i, "destaque") for i in range(2)])

    def user_medias(self, pk, amount=3):
        return [self._item(i, "post") for i in range(amount)]

    def user_follow(self, pk):
        return True


# ---------- conta de verdade ----------

def cliente():
    if os.environ.get("MONARCAS_INSTA_DEMO") == "1":
        return ClienteDemo()
    sid = (os.environ.get("MONARCAS_INSTA_SESSIONID") or "").strip()
    if not sid:
        raise Falha("semcookie", "sem sessionid")
    from instagrapi import Client

    sessao = Path(os.environ.get("MONARCAS_INSTA_SESSAO") or "insta-sessao.json")
    marca = sessao.with_suffix(".id")
    digito = hashlib.sha256(sid.encode()).hexdigest()
    cl = Client()
    cl.delay_range = [1, 3]  # pausa aleatória entre chamadas, pra parecer gente
    if sessao.exists() and marca.exists() and marca.read_text().strip() == digito:
        cl.load_settings(sessao)
        return cl
    # O navegador guarda ":" como "%3A"; dependendo da versão o Instagram aceita um ou outro
    from urllib.parse import unquote
    ultimo = None
    for s in dict.fromkeys([sid, unquote(sid)]):
        try:
            cl.login_by_sessionid(s)
        except Exception as e:
            ultimo = e
            cl = Client()
            cl.delay_range = [1, 3]
            continue
        sessao.parent.mkdir(parents=True, exist_ok=True)
        cl.dump_settings(sessao)
        os.chmod(sessao, 0o600)
        marca.write_text(digito)
        return cl
    raise ultimo


class Falha(Exception):
    def __init__(self, tipo, msg=""):
        super().__init__(msg)
        self.tipo = tipo


def tipo_do_erro(e):
    if isinstance(e, Falha):
        return e.tipo
    nome = type(e).__name__
    if isinstance(e, ImportError):
        return "instalacao"
    if nome in ("UserNotFound", "ClientNotFoundError", "NotFoundError", "HighlightNotFound"):
        return "naoexiste"
    if nome in ("PrivateError", "PrivateAccount"):
        return "privado"
    if nome in ("PleaseWaitFewMinutes", "RateLimitError", "ClientThrottledError", "FeedbackRequired", "SentryBlock"):
        return "espera"
    if nome in ("LoginRequired", "ClientLoginRequired", "ChallengeRequired", "ClientUnauthorizedError", "ClientForbiddenError",
                "ReloginAttemptExceeded", "AccountSuspended", "BadCredentials", "TwoFactorRequired") or "Challenge" in nome:
        return "sessao"
    if nome in ("ClientConnectionError", "ClientRequestTimeout") or "Connection" in nome or "Timeout" in nome:
        return "rede"
    return "erro"


def nome_valido(u):
    u = (u or "").strip().lstrip("@").lower()
    if not re.fullmatch(r"[a-z0-9._]{1,30}", u):
        raise Falha("naoexiste", "nome inválido")
    return u


def perfil(cl, nome):
    u = cl.user_info_by_username(nome_valido(nome), use_cache=False)
    return {
        "pk": str(u.pk), "usuario": u.username, "nome": u.full_name or "", "bio": u.biography or "",
        "privado": bool(u.is_private), "verificado": bool(getattr(u, "is_verified", False)),
        "foto": str(u.profile_pic_url_hd or u.profile_pic_url or ""),
        "seguidores": u.follower_count or 0, "seguindo": u.following_count or 0, "posts": u.media_count or 0,
    }


def checar_acesso(cl, p):
    """Perfil privado que a conta não segue: não dá pra ver nada."""
    if p["privado"]:
        r = cl.user_friendship_v1(p["pk"])
        if not getattr(r, "following", False):
            raise Falha("privado", "pedido" if getattr(r, "outgoing_request", False) else "")


def main(args):
    if not args:
        raise Falha("uso", "faltou o comando")
    cmd, resto = args[0], args[1:]
    cl = cliente()
    if cmd == "perfil":
        p = perfil(cl, resto[0])
        if p["privado"]:
            p["acesso"] = bool(getattr(cl.user_friendship_v1(p["pk"]), "following", False))
        return {"perfil": p}
    if cmd == "stories":
        p = perfil(cl, resto[0])
        itens = [midia_de(s) for s in cl.user_stories(p["pk"])]
        if not itens:
            checar_acesso(cl, p)
        return {"perfil": p, "itens": itens}
    if cmd == "destaques":
        p = perfil(cl, resto[0])
        checar_acesso(cl, p)
        lista = [{"id": str(h.pk).replace("highlight:", ""), "titulo": h.title or "Sem nome", "qtd": getattr(h, "media_count", 0) or 0}
                 for h in cl.user_highlights(p["pk"])]
        return {"perfil": p, "destaques": lista}
    if cmd == "destaque":
        hid = (resto[0] if resto else "").strip()
        if not re.fullmatch(r"(highlight:)?\d+", hid):
            raise Falha("naoexiste", "id inválido")
        h = cl.highlight_info(hid.replace("highlight:", ""))
        return {"titulo": h.title or "", "itens": [midia_de(s) for s in (h.items or [])]}
    if cmd == "posts":
        p = perfil(cl, resto[0])
        checar_acesso(cl, p)
        n = max(1, min(int(resto[1]) if len(resto) > 1 and resto[1].isdigit() else 3, 6))
        itens = []
        for m in cl.user_medias(p["pk"], amount=n):
            base = m.resources[0] if getattr(m, "resources", None) else m
            item = midia_de(base)
            item["quando"] = ts(getattr(m, "taken_at", None))
            item["legenda"] = (getattr(m, "caption_text", "") or "")[:300]
            item["link"] = f"https://www.instagram.com/p/{m.code}/" if getattr(m, "code", None) else ""
            item["fotos"] = len(getattr(m, "resources", None) or []) or 1
            itens.append(item)
        return {"perfil": p, "itens": itens}
    if cmd == "seguir":
        p = perfil(cl, resto[0])
        cl.user_follow(p["pk"])
        return {"perfil": p, "pedido": p["privado"]}
    raise Falha("uso", f"comando desconhecido: {cmd}")


if __name__ == "__main__":
    try:
        saida = {"ok": True, **main(sys.argv[1:])}
    except IndexError:
        saida = {"ok": False, "erro": "uso", "msg": "faltou o usuário"}
    except Exception as e:  # noqa: BLE001 — qualquer erro vira JSON pro bot explicar
        saida = {"ok": False, "erro": tipo_do_erro(e), "msg": f"{type(e).__name__}: {str(e)[:200]}"}
    print(json.dumps(saida, ensure_ascii=False))
