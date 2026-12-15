"""Postula los CVs ficticios por el portal público de la app, igual que lo haría un candidato.

Cada postulación entra como NUEVA_POSTULACION, el PDF queda en el bucket cv_candidatos de Supabase
y los triggers del taller crean el Candidato y la Entrevista (estado 1, Solicitado).

Uso (con el backend corriendo):  python postular.py [http://localhost:8080]
Solo usa la librería estándar de Python.
"""
import json, os, sys, uuid, urllib.request, urllib.error

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080").rstrip("/")
CARPETA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cvs")  # PDFs + postulaciones.json


def multipart(candidato, nombre_pdf, pdf):
    limite = uuid.uuid4().hex
    partes = [
        f"--{limite}\r\nContent-Disposition: form-data; name=\"candidato\"\r\n"
        f"Content-Type: application/json\r\n\r\n".encode() + json.dumps(candidato).encode() + b"\r\n",
        f"--{limite}\r\nContent-Disposition: form-data; name=\"cv\"; filename=\"{nombre_pdf}\"\r\n"
        f"Content-Type: application/pdf\r\n\r\n".encode() + pdf + b"\r\n",
        f"--{limite}--\r\n".encode(),
    ]
    return b"".join(partes), f"multipart/form-data; boundary={limite}"


with open(os.path.join(CARPETA, "postulaciones.json"), encoding="utf-8") as f:
    postulaciones = json.load(f)

ok = 0
for p in postulaciones:
    with open(os.path.join(CARPETA, p["archivo"]), "rb") as f:
        cuerpo, tipo = multipart(p["candidato"], p["archivo"], f.read())
    req = urllib.request.Request(f"{BASE}/api/postulaciones/public", data=cuerpo, method="POST",
                                 headers={"Content-Type": tipo})
    nombre = p["candidato"]["nombre"]
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            sol = json.load(r)
            print(f"OK  solicitud {sol.get('id')}: {nombre} -> {p['candidato']['cargoPostulacion']}")
            ok += 1
    except urllib.error.HTTPError as e:
        print(f"ERR {e.code} {nombre}: {e.read().decode(errors='replace')[:300]}")
    except urllib.error.URLError as e:
        sys.exit(f"No se pudo conectar a {BASE}: {e.reason}")

print(f"\n{ok}/{len(postulaciones)} postulaciones creadas.")
