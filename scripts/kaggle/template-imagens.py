# Roda DENTRO do Kaggle (GPU T4). Gera uma imagem por prompt e salva em /kaggle/working.
# O kg.mjs troca os marcadores com underlines duplos (nas 3 linhas abaixo) antes de enviar.
import json, os, subprocess, sys, time

subprocess.run([sys.executable, "-m", "pip", "install", "-q", "diffusers", "transformers", "accelerate"], check=True)

import torch
from diffusers import AutoPipelineForText2Image

PROMPTS = json.loads(r'''__PROMPTS__''')
MODELO = "__MODELO__"
PASSOS = __PASSOS__

t0 = time.time()
print(f"GPU: {torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'NENHUMA (sem GPU!)'}", flush=True)
pipe = AutoPipelineForText2Image.from_pretrained(MODELO, torch_dtype=torch.float16, variant="fp16").to("cuda")
print(f"modelo {MODELO} carregado em {time.time() - t0:.0f}s", flush=True)

os.makedirs("/kaggle/working", exist_ok=True)
for i, prompt in enumerate(PROMPTS, 1):
    t = time.time()
    imagem = pipe(prompt, num_inference_steps=PASSOS, guidance_scale=0.0, height=512, width=512).images[0]
    arquivo = f"/kaggle/working/img_{i:03d}.png"
    imagem.save(arquivo)
    print(f"[{i}/{len(PROMPTS)}] {time.time() - t:.1f}s -> {arquivo} | {prompt}", flush=True)

with open("/kaggle/working/prompts.json", "w") as f:
    json.dump(PROMPTS, f, ensure_ascii=False, indent=2)
print(f"pronto: {len(PROMPTS)} imagens em {time.time() - t0:.0f}s", flush=True)
