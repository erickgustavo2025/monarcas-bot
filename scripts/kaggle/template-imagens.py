# Roda DENTRO do Kaggle. Usa TODAS as placas: cada placa é um processo que pega o próximo prompt livre
# (fila compartilhada), então se uma está ocupada a outra segue. O kg.mjs troca os marcadores com
# underlines duplos (nas linhas de configuração abaixo) antes de enviar.
import json, os, shutil, subprocess, sys, threading, time

subprocess.run([sys.executable, "-m", "pip", "install", "-q", "-U", "diffusers", "transformers", "accelerate"], check=True)

PROMPTS = json.loads(r'''__PROMPTS__''')
MODELO = "__MODELO__"
PASSOS = __PASSOS__
PRECISAO = "__PRECISAO__"   # fp16, bf16 ou fp32
TAMANHO = __TAMANHO__        # lado da imagem em pixels
GUIDANCE = __GUIDANCE__          # 0 pros modelos "turbo"; ~5 a 7 pros SDXL normais
OFFLOAD = "__OFFLOAD__"      # "sim" descarrega partes do modelo pra memória do PC (modelos grandes)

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
gpu, modelo, passos, precisao, tamanho, offload, guidance = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], int(sys.argv[5]), sys.argv[6] == "sim", float(sys.argv[7])
os.environ["CUDA_VISIBLE_DEVICES"] = gpu
import torch
from diffusers import DiffusionPipeline
dtype = {"fp16": torch.float16, "bf16": torch.bfloat16, "fp32": torch.float32}[precisao]

prompts = json.load(open("/kaggle/working/prompts.json"))
t0 = time.time()
try:
    pipe = DiffusionPipeline.from_pretrained(modelo, torch_dtype=dtype, variant="fp16")  # só alguns modelos têm essa variante
except Exception:
    pipe = DiffusionPipeline.from_pretrained(modelo, torch_dtype=dtype)
if offload:
    pipe.enable_model_cpu_offload()  # cada parte vai pra GPU só quando precisa: cabe modelo maior que a memória da placa
else:
    pipe.to("cuda")
pipe.set_progress_bar_config(disable=True)
print(f"modelo carregado em {time.time() - t0:.0f}s ({torch.cuda.get_device_name(0)}) | {precisao} {tamanho}px offload={offload}", flush=True)

feitas = 0
for i, prompt in enumerate(prompts, 1):
    try:
        os.close(os.open(f"/tmp/reservas/{i}", os.O_CREAT | os.O_EXCL | os.O_WRONLY))
    except FileExistsError:
        continue  # a outra placa já pegou esse
    t = time.time()
    try:
        imagem = pipe(prompt, num_inference_steps=passos, guidance_scale=guidance, height=tamanho, width=tamanho).images[0]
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
    p = subprocess.Popen([sys.executable, "/tmp/trabalhador.py", str(gpu), MODELO, str(PASSOS), PRECISAO, str(TAMANHO), OFFLOAD, str(GUIDANCE)],
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    th = threading.Thread(target=repassar, args=(p, f"GPU{gpu}"), daemon=True)
    th.start()
    procs.append((p, th))
for p, th in procs:
    p.wait(); th.join(timeout=5)

geradas = len([f for f in os.listdir(SAIDA) if f.startswith("img_")])
print(f"pronto: {geradas}/{len(PROMPTS)} imagens em {time.time() - t0:.0f}s", flush=True)
