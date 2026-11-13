# kg: GPU gratuita do Kaggle pelo terminal

Usa a CLI **oficial** do Kaggle (instalada em `.venv-kaggle/`, fora do Git). Você manda um trabalho, ele roda na
nuvem do Kaggle com GPU e o resultado volta pra `dados/kaggle/`. Não precisa abrir o site nem deixar aba aberta.

## Primeira vez
1. A conta do Kaggle precisa estar **verificada por telefone** (senão não libera GPU nem internet no notebook).
2. Vincular a conta (abre o navegador uma única vez, sem token pra copiar):

       npm run kg -- login

3. Ver quanto de GPU sobra na semana:

       npm run kg -- cota

## Se a GPU ou a internet não vierem
O Kaggle só entrega GPU e internet nos notebooks de contas **verificadas por telefone** (kaggle.com/settings → Phone Verification).
Sem isso ele aceita o pedido, mas roda só com processador e sem rede. Confira com:

    npm run kg -- diagnostico      # deve mostrar uma placa NVIDIA T4 e DNS funcionando

## Uso
    npm run kg -- imagens "um gato astronauta na lua" "castelo nas nuvens"
    npm run kg -- imagens --arquivo prompts.txt --passos 2
    npm run kg -- rodar meu_script.py          # qualquer script Python, com GPU
    npm run kg -- rodar meu_script.py --sem-gpu

    npm run kg -- status      # acompanhar o último trabalho
    npm run kg -- logs
    npm run kg -- baixar      # buscar o resultado se você deu Ctrl+C

Adicione `--simular` pra só preparar os arquivos sem enviar nada.

## Observações
- O script que roda no Kaggle salva arquivos em `/kaggle/working`; é isso que volta pra você.
- O trabalho é **em lote** (não é um terminal interativo) e tem limite de tempo (`--timeout`, padrão 1800 s).
- O modelo padrão é `stabilityai/sd-turbo` (leve, 512×512, 2 passos). Confira a licença do modelo se for usar comercialmente.
- Nunca coloque chaves ou senhas dentro dos scripts: eles são enviados pra sua conta do Kaggle.
