#!/usr/bin/env bash
# Instala o downloader (yt-dlp) e o instagrapi (pro !stories) num ambiente isolado em .venv-dl. Rode uma vez depois de clonar o projeto.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 -m venv .venv-dl
./.venv-dl/bin/pip install --quiet -U yt-dlp curl_cffi instagrapi
echo "yt-dlp $(./.venv-dl/bin/yt-dlp --version) instalado (com suporte a imitar navegador)."
