#!/usr/bin/env python3
"""Revisa BOE, DOGV, BOP de Alicante, BORM y los cambios de leyes y deja el resultado en avisos.json."""
import json, re, html, time, datetime as dt, urllib.request, urllib.parse, sys

HOY = dt.datetime.now(dt.timezone(dt.timedelta(hours=1))).date()
ATRAS = 60      # días que se miran la primera vez
GUARDAR = 1095  # días que se conserva un aviso (para el historial de cada municipio)

PUESTO = re.compile(r"auxiliar(es)?[\s\-/]+(de\s+)?(la\s+)?administra|auxiliar(es)?\s+administratiu|"
                    r"\baux(\.|iliar(es)?)?[\s\-/.]+(de\s+)?adm(inistra|\.|tv|vo|on)|"
                    r"(escala|subescala|cuerpo)\s+auxiliar\s+(de\s+(la\s+)?)?administra", re.I)
RUIDO = re.compile(r"\bnombra|\bcese\b|\bcesa\b|jubilaci|adjudican? destino|comisi[oó]n de servicios", re.I)
GENERICO = re.compile(r"convoca|\bbases\b|bolsa|oferta de empleo|pruebas selectivas|proceso selectivo|plazas?\b", re.I)
PROVINCIAS = [
    ("Alicante", r"alicante|alacant|albatera|orihuela|miguel hern[aá]ndez|elche|elx"),
    ("Castellón", r"castell[oó]n?\b|castell[oó]\b|jaume i"),
    ("Valencia", r"\(val[eè]ncia|\(valencia|provincia de valencia|universi\w+ (polit[eè]cnica )?de val[eè]ncia|diputaci[oó]n( provincial)? de val|ayuntamiento de val[eè]ncia"),
    ("Murcia", r"murcia|cartagena|lorca\b"),
]
TERRITORIO = re.compile(r"\((alicante|alacant|valencia|val[eè]ncia|castell[oó]n?|murcia)[^)]*\)|comunitat valenciana|comunidad valenciana|"
                        r"generalitat valenciana|regi[oó]n de murcia|diputaci[oó]n( provincial)? de (alicante|val|castell)|"
                        r"universi\w+ (de |d')?(alicante|alacant|murcia|val[eè]ncia|cartagena|miguel hern|jaume|polit[eè]cnica de (val|cartagena)|val[eè]ncia)", re.I)


def baja(url, acepta="application/json", intentos=3):
    for i in range(intentos):
        try:
            r = urllib.request.Request(url, headers={"User-Agent": "MaRiaDoP-avisos", "Accept": acepta})
            with urllib.request.urlopen(r, timeout=60) as f:
                return f.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if i == intentos - 1:
                raise
        except Exception:
            if i == intentos - 1:
                raise
        time.sleep(3 * (i + 1))


def texto(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def provincia(s):
    for nombre, pat in PROVINCIAS:
        if re.search(pat, s, re.I):
            return nombre
    return ""


def municipio(s):
    m = re.search(r"(?:Ayuntamiento|Ajuntament)\s+(?:de\s+|d['’]\s*)([^,(.;:]+)", s or "", re.I)
    if not m:
        return ""
    return re.split(r"\s+(?:referente|por|sobre|relativ|para|mediante)\b|/", m.group(1))[0].strip()[:60]


def aviso(ident, fuente, fecha, titulo, quien, url, muni=None):
    t = texto(titulo)
    todo = quien + " " + t
    muni = municipio(quien + ", " + t) if muni is None else muni
    return {"id": ident, "tipo": "conv", "muni": muni, "fuente": fuente, "fecha": fecha, "titulo": t[:400], "quien": quien[:120],
            "prov": provincia(todo), "cerca": bool(re.search(r"albatera|orihuela(?! costa)", todo, re.I)), "url": url}


def cuerpo_menciona(url):
    try:
        x = baja(url, "application/xml,text/xml,*/*")
        return bool(x and PUESTO.search(texto(x)))
    except Exception:
        return False


def recorre(o):
    if isinstance(o, dict):
        if "identificador" in o and "titulo" in o and "url_xml" in o:
            yield o
        for v in o.values():
            yield from recorre(v)
    elif isinstance(o, list):
        for v in o:
            yield from recorre(v)


def boe(dia):
    s = baja(f"https://www.boe.es/datosabiertos/api/boe/sumario/{dia:%Y%m%d}")
    if s is None:
        return []
    out = []
    for diario in json.loads(s)["data"]["sumario"]["diario"]:
        secciones = diario.get("seccion", [])
        for sec in secciones if isinstance(secciones, list) else [secciones]:
            if sec.get("codigo") != "2B":
                continue
            for it in recorre(sec):
                t = it["titulo"]
                if not TERRITORIO.search(t) or RUIDO.search(t):
                    continue
                # Los anuncios municipales no suelen decir el puesto en el título: se lee el texto.
                if PUESTO.search(t) or cuerpo_menciona(it["url_xml"]):
                    m = re.search(r"(Ayuntamiento|Diputación|Universidad|Universitat|Consorcio|Mancomunidad)[^,]*", t)
                    out.append(aviso(it["identificador"], "BOE", dia.isoformat(), t, m.group(0) if m else "", it["url_html"]))
    return out


def dogv(dia):
    s = baja(f"https://dogv.gva.es/dogv-portal/dogv?date={dia.isoformat()}&lang=es_es")
    if not s or not s.strip():
        return []
    out = []
    for d in json.loads(s).get("disposiciones") or []:
        t, org = d.get("titulo") or "", d.get("organismo") or ""
        sub = ((d.get("subseccion") or {}).get("descripcion") or "").upper()
        if RUIDO.search(t):
            continue
        vale = bool(PUESTO.search(t))
        if not vale and "OPOSICIONES" in sub and GENERICO.search(t):
            vale = cuerpo_menciona(f"https://dogv.gva.es/dogv-portal/export/disposicion/xml/dinamico/{d['id']}?lang=es_es") \
                if re.search(r"ayuntamiento|diputaci|mancomunidad|consorcio", org, re.I) else False
        if vale:
            url = "https://dogv.gva.es/datos" + d["urlPdf"] if d.get("urlPdf") else "https://dogv.gva.es/es/sumari?data=" + dia.isoformat()
            out.append(aviso("DOGV-" + str(d.get("codigoInsercion") or d["id"]), "DOGV", dia.isoformat(), t, org, url))
    return out


def bop(dia):
    """BOP de la provincia de Alicante: la misma consulta que usa la web de la Diputación."""
    param = f"<raiz><entrada><registro><fechaPub>{dia:%d/%m/%Y}</fechaPub><tipoorganismo></tipoorganismo></registro></entrada></raiz>"
    s = baja("https://sede.diputacionalicante.es/wp-content/themes/Desarrollo-Diputacion/webservices/wseConsultaAjax.php?"
             + urllib.parse.urlencode({"nemo": "BOP_CON", "param": param, "usuario": "-"}))
    d = json.loads(s)    # si el servidor devuelve otra cosa, cuenta como fallo y se reintenta
    if "error" not in d and "boletin" not in d:
        raise ValueError("respuesta del BOP no reconocida")
    out = []

    def anuncios(o):
        if isinstance(o, dict):
            if "extracto" in o and "ubicacion" in o:
                yield o
            for v in o.values():
                yield from anuncios(v)
        elif isinstance(o, list):
            for v in o:
                yield from anuncios(v)

    uno = lambda r, k: str((r.get(k) or [""])[0] if isinstance(r.get(k), list) else r.get(k) or "")
    for r in anuncios(d):
        t, org = uno(r, "extracto"), uno(r, "ampliacion")
        if not PUESTO.search(t) or RUIDO.search(t):
            continue
        muni = uno(r, "denominacion").split("/")[0].strip() if org.upper().startswith("AYUNTAMIENTO") else ""
        a = aviso(f"BOP-{dia.year}-{uno(r, 'edicto')}", "BOP", dia.isoformat(), t,
                  "Ayuntamiento de " + muni if muni else org.capitalize(), uno(r, "ubicacion"), muni)
        a["prov"] = "Alicante"
        a["cerca"] = muni in ("Albatera", "Orihuela")
        out.append(a)
    return out


def borm():
    filas = json.loads(baja("https://transparencia.carm.es/rest-services/services/restFile/BORMIndice.json"))
    cab = filas[0]
    i = {n: cab.index(n) for n in cab if isinstance(n, str)}
    out = []
    # La primera fila son los nombres de las columnas.
    col = lambda f, *ns: next((str(f[i[n]] or "") for n in ns if n in i and i[n] < len(f)), "")
    for f in filas[1:]:
        t = col(f, "SUMARIO")
        if not PUESTO.search(t) or RUIDO.search(t):
            continue
        fecha = col(f, "FECHA_PUBLICACION")[:10]
        url = next((x for x in f if isinstance(x, str) and "/anuncio/" in x and "#" in x), "https://www.borm.es")
        ident = next((x for x in f if isinstance(x, str) and re.match(r"A-\d{6}-\d+$", x)), f"{fecha}-{t[:40]}")
        local = "local" in col(f, "ADMINISTRACION").lower()
        a = aviso("BORM-" + ident, "BORM", fecha, t, col(f, "ANUNCIANTE"), url, col(f, "ANUNCIANTE") if local else "")
        a["prov"] = "Murcia"
        out.append(a)
    return out


def leyes(antes):
    """Avisa cuando el BOE cambia el texto consolidado de una ley del temario."""
    ver, nuevos, fallos = dict(antes), [], 0
    for l in json.load(open("leyes.json", encoding="utf-8"))["laws"].values():
        ident = l.get("id", "")
        if not ident.startswith("BOE-A-"):
            continue
        try:
            s = baja(f"https://www.boe.es/datosabiertos/api/legislacion-consolidada/id/{ident}/metadatos")
            if s is None:
                continue
            d = json.loads(s)["data"]
            d = d[0] if isinstance(d, list) else d
            f = d["fecha_actualizacion"]
        except Exception:
            fallos += 1
            continue
        if ident in ver and f != ver[ident]:
            nuevos.append({"id": f"LEY-{ident}-{f}", "tipo": "ley", "fuente": "BOE", "fecha": f"{f[:4]}-{f[4:6]}-{f[6:8]}",
                           "titulo": f"El BOE ha actualizado: {l.get('n', ident)}", "quien": "Revisa si afecta a tus temas", "prov": "",
                           "cerca": False, "url": d.get("url_html_consolidada") or f"https://www.boe.es/buscar/act.php?id={ident}"})
        ver[ident] = f
    return ver, nuevos, fallos


def main():
    try:
        viejo = json.load(open("avisos.json", encoding="utf-8"))
    except Exception:
        viejo = {}
    avisos = {a["id"]: a for a in viejo.get("avisos", [])}
    hasta, fuentes = viejo.get("hasta", {}), {}
    for nombre, fn in (("BOE", boe), ("DOGV", dogv), ("BOP", bop)):
        ultimo = dt.date.fromisoformat(hasta[nombre]) if nombre in hasta else HOY - dt.timedelta(days=ATRAS)
        dia, ok = ultimo - dt.timedelta(days=2) if nombre in hasta else ultimo, True
        while dia <= HOY:
            try:
                for a in fn(dia):
                    avisos[a["id"]] = a
                if ok:
                    hasta[nombre] = dia.isoformat()
            except Exception as e:
                ok = False      # se volverá a intentar desde este día
                print(nombre, dia, e, file=sys.stderr)
            dia += dt.timedelta(days=1)
            time.sleep(0.3)
        fuentes[nombre] = ok
    try:
        for a in borm():
            avisos[a["id"]] = a
        fuentes["BORM"] = True
    except Exception as e:
        fuentes["BORM"] = False
        print("BORM", e, file=sys.stderr)
    versiones, nuevos, fallos = leyes(viejo.get("leyes", {}))
    for a in nuevos:
        avisos[a["id"]] = a
    fuentes["Leyes"] = fallos == 0
    corte = (HOY - dt.timedelta(days=GUARDAR)).isoformat()
    lista = sorted((a for a in avisos.values() if a["fecha"] >= corte), key=lambda a: a["fecha"], reverse=True)
    json.dump({"comprobado": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "fuentes": fuentes,
               "hasta": hasta, "leyes": versiones, "avisos": lista},
              open("avisos.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(lista), "avisos;", fuentes)


if __name__ == "__main__":
    main()
