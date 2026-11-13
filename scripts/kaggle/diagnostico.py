import subprocess, socket, sys, os, shutil
print("=== DIAGNÓSTICO DO AMBIENTE ===", flush=True)
print("nvidia-smi no PATH:", shutil.which("nvidia-smi"), flush=True)
print("/dev/nvidia*:", [f for f in os.listdir("/dev") if f.startswith("nvidia")] or "nenhum", flush=True)
try:
    import torch
    print("torch", torch.__version__, "| cuda disponível:", torch.cuda.is_available(), "| placas:", torch.cuda.device_count(), flush=True)
except Exception as e:
    print("torch erro:", repr(e), flush=True)
for host in ["huggingface.co", "pypi.org", "google.com"]:
    try:
        print(f"DNS {host}:", socket.gethostbyname(host), flush=True)
    except Exception as e:
        print(f"DNS {host}: FALHOU ({e})", flush=True)
print("python", sys.version.split()[0], flush=True)
print("FIM", flush=True)
