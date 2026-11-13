# Roda DENTRO do Kaggle e fica com o modelo carregado, uma cópia por placa. Cada placa pede o próximo
# pedido ao bot (só chamadas de SAÍDA; nada de porta aberta no Kaggle) e devolve a imagem.
# Se ficar OFFLINE segundos sem conseguir falar com o bot, a sessão se encerra sozinha (não gasta cota à toa).
# O gpu.js troca os marcadores com underlines duplos (nas linhas de configuração abaixo) antes de enviar.
import json, os, subprocess, sys, threading, time

TESTE = os.environ.get("MODO_TESTE") == "1"  # só pros testes locais: sem GPU e sem modelo de verdade
if not TESTE:
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "-U", "diffusers", "transformers", "accelerate"], check=True)

URL = "__URL__"
SEGREDO = "__SEGREDO__"
MODELO = "__MODELO__"
PASSOS = __PASSOS__
PRECISAO = "__PRECISAO__"
TAMANHO = __TAMANHO__
GUIDANCE = __GUIDANCE__
OFFLINE = __OFFLINE__

TRABALHADOR = r'''
import base64, io, json, os, sys, time, urllib.error, urllib.parse, urllib.request

gpu, url, segredo, modelo, passos, precisao, tamanho, guidance, offline = (
    sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]), sys.argv[6], int(sys.argv[7]), float(sys.argv[8]), float(sys.argv[9]))
TESTE = os.environ.get("MODO_TESTE") == "1"
os.environ["CUDA_VISIBLE_DEVICES"] = gpu
# 1x1 JPEG mínimo, só pros testes locais
JPEG_TESTE = base64.b64decode("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=")

def chamar(caminho, dados=None, tipo=None, timeout=35):
    sep = "&" if "?" in caminho else "?"
    req = urllib.request.Request(f"{url}{caminho}{sep}s={urllib.parse.quote(segredo)}", data=dados,
                                 method="POST" if dados is not None else "GET", headers={"content-type": tipo} if tipo else {})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()

pipe = None
if not TESTE:
    import torch
    from diffusers import DiffusionPipeline
    dtype = {"fp16": torch.float16, "bf16": torch.bfloat16, "fp32": torch.float32}[precisao]
    t0 = time.time()
    try:
        pipe = DiffusionPipeline.from_pretrained(modelo, torch_dtype=dtype, variant="fp16")
    except Exception:
        pipe = DiffusionPipeline.from_pretrained(modelo, torch_dtype=dtype)
    pipe.to("cuda")
    pipe.set_progress_bar_config(disable=True)
    print(f"modelo carregado em {time.time() - t0:.0f}s ({torch.cuda.get_device_name(0)})", flush=True)
else:
    print("modo teste: sem modelo", flush=True)

def gerar(prompt):
    if TESTE:
        time.sleep(0.3)
        return JPEG_TESTE
    imagem = pipe(prompt, num_inference_steps=passos, guidance_scale=guidance, height=tamanho, width=tamanho).images[0]
    buf = io.BytesIO()
    imagem.save(buf, "JPEG", quality=92)
    return buf.getvalue()

ultimo_contato = time.time()
feitas = 0
while True:
    try:
        status, corpo = chamar(f"/next?w={gpu}", timeout=35)
        ultimo_contato = time.time()
    except Exception as e:
        if time.time() - ultimo_contato > offline:
            print(f"sem contato com o bot há {offline:.0f}s: encerrando ({e!r})", flush=True)
            break
        time.sleep(3)
        continue
    if status == 204:
        continue
    job = json.loads(corpo)
    if job.get("stop"):
        print(f"parar: {job.get('motivo', '')}", flush=True)
        break
    t = time.time()
    try:
        jpeg = gerar(job["prompt"])
        chamar(f"/result?id={job['id']}", dados=jpeg, tipo="image/jpeg", timeout=60)
        feitas += 1
        print(f"[{feitas}] {time.time() - t:.1f}s | {job['prompt'][:60]}", flush=True)
    except Exception as e:
        print(f"FALHOU: {e!r}", flush=True)
        try:
            chamar(f"/erro?id={job['id']}&m={urllib.parse.quote(repr(e)[:150])}", dados=b"x", tipo="text/plain", timeout=15)
        except Exception:
            pass
print(f"fim: {feitas} imagens", flush=True)
'''
with open("/tmp/trabalhador_gpu.py", "w") as f:
    f.write(TRABALHADOR)

def contar_placas():
    if TESTE:
        return 1
    try:
        saida = subprocess.run(["nvidia-smi", "-L"], capture_output=True, text=True).stdout
        return max(1, sum(1 for l in saida.splitlines() if l.startswith("GPU ")))
    except Exception:
        return 1

def repassar(proc, rotulo):
    for linha in proc.stdout:
        print(f"[{rotulo}] {linha.rstrip()}", flush=True)

n = contar_placas()
print(f"placas: {n} | modelo: {MODELO} | bot: {URL}", flush=True)
procs = []
for gpu in range(n):
    p = subprocess.Popen([sys.executable, "/tmp/trabalhador_gpu.py", str(gpu), URL, SEGREDO, MODELO, str(PASSOS), PRECISAO, str(TAMANHO), str(GUIDANCE), str(OFFLINE)],
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    threading.Thread(target=repassar, args=(p, f"GPU{gpu}"), daemon=True).start()
    procs.append(p)
for p in procs:
    p.wait()
print("sessão encerrada", flush=True)
