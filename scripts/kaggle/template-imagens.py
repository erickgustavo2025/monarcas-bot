# Roda DENTRO do Kaggle. Usa TODAS as placas: cada placa é um processo que pega o próximo prompt livre
# (fila compartilhada), então se uma está ocupada a outra segue. O kg.mjs troca os marcadores com
# underlines duplos (nas 3 linhas abaixo) antes de enviar.
import json, os, shutil, subprocess, sys, threading, time

subprocess.run([sys.executable, "-m", "pip", "install", "-q", "diffusers", "transformers", "accelerate"], check=True)

PROMPTS = json.loads(r'''__PROMPTS__''')
MODELO = "__MODELO__"
PASSOS = __PASSOS__

SAIDA = "/kaggle/working"
RESERVAS = "/tmp/reservas"
os.makedirs(SAIDA, exist_ok=True)
shutil.rmtree(RESERVAS, ignore_errors=True)
os.makedirs(RESERVAS)
with open(f"{SAIDA}/prompts.json", "w") as f:
    json.dump(PROMPTS, f, ensure_ascii=False, indent=2)

# Código de cada trabalhador (um por placa). Reserva o prompt criando um arquivo de forma atômica:
# quem criar primeiro gera aquela imagem.
TRABALHADOR = r'''
import json, os, sys, time
gpu, modelo, passos = sys.argv[1], sys.argv[2], int(sys.argv[3])
os.environ["CUDA_VISIBLE_DEVICES"] = gpu
import torch
from diffusers import AutoPipelineForText2Image

prompts = json.load(open("/kaggle/working/prompts.json"))
t0 = time.time()
pipe = AutoPipelineForText2Image.from_pretrained(modelo, torch_dtype=torch.float16, variant="fp16").to("cuda")
pipe.set_progress_bar_config(disable=True)
print(f"modelo carregado em {time.time() - t0:.0f}s ({torch.cuda.get_device_name(0)})", flush=True)

feitas = 0
for i, prompt in enumerate(prompts, 1):
    try:
        os.close(os.open(f"/tmp/reservas/{i}", os.O_CREAT | os.O_EXCL | os.O_WRONLY))
    except FileExistsError:
        continue  # a outra placa já pegou esse
    t = time.time()
    try:
        imagem = pipe(prompt, num_inference_steps=passos, guidance_scale=0.0, height=512, width=512).images[0]
        imagem.save(f"/kaggle/working/img_{i:03d}.png")
        feitas += 1
        print(f"[{i}/{len(prompts)}] {time.time() - t:.1f}s | {prompt}", flush=True)
    except Exception as e:
        print(f"[{i}/{len(prompts)}] FALHOU: {e!r} | {prompt}", flush=True)
print(f"fim: {feitas} imagens", flush=True)
'''
with open("/tmp/trabalhador.py", "w") as f:
    f.write(TRABALHADOR)

def contar_placas():
    try:
        saida = subprocess.run(["nvidia-smi", "-L"], capture_output=True, text=True).stdout
        return max(1, sum(1 for l in saida.splitlines() if l.startswith("GPU ")))
    except Exception:
        return 1

def repassar(proc, rotulo):
    for linha in proc.stdout:
        print(f"[{rotulo}] {linha.rstrip()}", flush=True)

t0 = time.time()
n = contar_placas()
print(f"placas detectadas: {n} | prompts: {len(PROMPTS)} | modelo: {MODELO}", flush=True)
procs = []
for gpu in range(n):
    p = subprocess.Popen([sys.executable, "/tmp/trabalhador.py", str(gpu), MODELO, str(PASSOS)],
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    th = threading.Thread(target=repassar, args=(p, f"GPU{gpu}"), daemon=True)
    th.start()
    procs.append((p, th))
for p, th in procs:
    p.wait(); th.join(timeout=5)

geradas = len([f for f in os.listdir(SAIDA) if f.startswith("img_")])
print(f"pronto: {geradas}/{len(PROMPTS)} imagens em {time.time() - t0:.0f}s", flush=True)
