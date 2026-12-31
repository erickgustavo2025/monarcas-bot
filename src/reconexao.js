// Uma tentativa de conexão e um timer por vez. O relógio reinicia só ao conectar.
export function criarReconexao(conectar,{baseMs=1000,maxMs=60_000,agendar=setTimeout,cancelar=clearTimeout,aoErro=()=>{}}={}) {
    let tentativa=0, timer=null, executando=false, parado=false
    function cancelarTimer() {
        if(timer!==null){cancelar(timer);timer=null}
    }
    function agendarTentativa() {
        if(parado||timer!==null)return
        const ms=Math.min(maxMs,baseMs*2**Math.min(tentativa,30))
        tentativa++
        timer=agendar(()=>{timer=null;return iniciar()},ms)
        timer?.unref?.()
    }
    async function iniciar() {
        if(parado)return
        if(executando){agendarTentativa();return}
        executando=true
        try {await conectar()}
        catch(erro){aoErro(erro);agendarTentativa()}
        finally{executando=false}
    }
    return {
        iniciar,
        caiu({reconectar=true}={}) {
            if(reconectar)agendarTentativa()
            else {parado=true;cancelarTimer()}
        },
        abriu(){tentativa=0;cancelarTimer()},
        parar(){parado=true;cancelarTimer()}
    }
}
