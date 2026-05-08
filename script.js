const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");
const elementoPontuacao = document.getElementById("pontuacao");

// --- CONFIGURAÇÕES DO JOGO ---
let pontos = 0;
let frame = 0;
let gameActive = true;
let jogoIniciado = false;
let tempoInvencivel = 120; // Frame de segurança ao iniciar

const nave = {
    x: 300, y: 200,
    velX: 0, velY: 0,
    aceleracao: 2.0,
    friccao: 0.7,
    tamanho: 20,
    cor: "#00f2ff"
};

const itens = [];
const inimigos = [];
const particulas = [];
const teclas = {};

// --- SISTEMA DE ÁUDIO ESTRANHO (Sintetizador FM) ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function somColetaEstranho() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    const fm = audioCtx.createOscillator();
    const fmGain = audioCtx.createGain();

    o.type = "sawtooth";
    fm.type = "sine";
    fm.frequency.value = 60; 
    fmGain.gain.value = 150;

    o.frequency.setValueAtTime(300, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(1800, audioCtx.currentTime + 0.4);

    g.gain.setValueAtTime(0.1, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);

    fm.connect(fmGain);
    fmGain.connect(o.frequency);
    o.connect(g);
    g.connect(audioCtx.destination);

    o.start(); fm.start();
    o.stop(audioCtx.currentTime + 0.4);
    fm.stop(audioCtx.currentTime + 0.4);
}

function somMorteErro() {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "square";
    o.frequency.setValueAtTime(200, audioCtx.currentTime);
    o.frequency.linearRampToValueAtTime(10, audioCtx.currentTime + 1);
    g.gain.setValueAtTime(0.2, audioCtx.currentTime);
    g.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 1);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 1);
}

// --- ENTRADAS ---
document.addEventListener("keydown", (e) => {
    teclas[e.key.toLowerCase()] = true;
    teclas[e.key] = true;
    if (!jogoIniciado) {
        jogoIniciado = true;
        if (audioCtx.state === 'suspended') audioCtx.resume();
    }
});
document.addEventListener("keyup", (e) => {
    teclas[e.key.toLowerCase()] = false;
    teclas[e.key] = false;
});

// --- FUNÇÕES AUXILIARES ---
function criarParticula(x, y, cor) {
    for(let i=0; i<12; i++) {
        particulas.push({
            x, y, cor,
            vx: (Math.random()-0.5)*12,
            vy: (Math.random()-0.5)*12,
            vida: 1.0
        });
    }
}

function spawnInimigo() {
    if (!jogoIniciado) return;
    let x, y;
    const lado = Math.floor(Math.random()*4);
    if(lado === 0) { x = Math.random()*600; y = -30; }
    else if(lado === 1) { x = 630; y = Math.random()*400; }
    else if(lado === 2) { x = Math.random()*600; y = 430; }
    else { x = -30; y = Math.random()*400; }

    const dNave = Math.sqrt((x - nave.x)**2 + (y - nave.y)**2);
    if (dNave < 200) return spawnInimigo(); 

    inimigos.push({ x, y, vel: 1.2 + (pontos/200), raio: 12 });
}

function spawnItem() {
    itens.push({ x: Math.random()*540 + 30, y: Math.random()*340 + 30, raio: 8, angulo: 0 });
}

// --- LOOP PRINCIPAL ---
function atualizar() {
    if(!gameActive) return;

    // Fundo com rastro
    ctx.fillStyle = "rgba(10, 10, 20, 0.3)";
    ctx.fillRect(0, 0, 600, 400);

    if (!jogoIniciado) {
        ctx.fillStyle = "#00f2ff";
        ctx.font = "20px Orbitron";
        ctx.textAlign = "center";
        ctx.fillText("PRESSIONE QUALQUER TECLA PARA INICIAR", 300, 200);
        requestAnimationFrame(atualizar);
        return;
    }

    frame++;
    if (tempoInvencivel > 0) tempoInvencivel--;

    // Movimentação com Inércia
    if (teclas["arrowleft"] || teclas["a"])  nave.velX -= nave.aceleracao;
    if (teclas["arrowright"] || teclas["d"]) nave.velX += nave.aceleracao;
    if (teclas["arrowup"] || teclas["w"])    nave.velY -= nave.aceleracao;
    if (teclas["arrowdown"] || teclas["s"])  nave.velY += nave.aceleracao;

    nave.x += nave.velX;
    nave.y += nave.velY;
    nave.velX *= nave.friccao;
    nave.velY *= nave.friccao;

    // Teleporte nas bordas
    if(nave.x > 600) nave.x = 0; if(nave.x < 0) nave.x = 600;
    if(nave.y > 400) nave.y = 0; if(nave.y < 0) nave.y = 400;

    // Spawns
    if(frame % Math.max(25, 70 - pontos) === 0) spawnInimigo();
    if(itens.length < 2) spawnItem();

    // Processar Inimigos
    inimigos.forEach((ini, index) => {
        const dx = nave.x - ini.x;
        const dy = nave.y - ini.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        ini.x += (dx/dist) * ini.vel;
        ini.y += (dy/dist) * ini.vel;

        if(dist < nave.tamanho && tempoInvencivel <= 0) {
            gameActive = false;
            somMorteErro();
            setTimeout(() => location.reload(), 2000);
        }
    });

    // Processar Itens e Onda de Choque
    itens.forEach((it, index) => {
        const dx = nave.x - it.x;
        const dy = nave.y - it.y;
        if(Math.sqrt(dx*dx + dy*dy) < 30) {
            itens.splice(index, 1);
            pontos += 10;
            elementoPontuacao.innerText = "PONTOS: " + pontos;
            somColetaEstranho();
            criarParticula(it.x, it.y, "#ff00de");
            
            // Destruição em área
            for(let i = inimigos.length - 1; i >= 0; i--) {
                let dIni = Math.sqrt((inimigos[i].x - it.x)**2 + (inimigos[i].y - it.y)**2);
                if(dIni < 180) {
                    criarParticula(inimigos[i].x, inimigos[i].y, "#ff3333");
                    inimigos.splice(i, 1);
                }
            }
        }
    });

    // Partículas
    particulas.forEach((p, i) => {
        p.x += p.vx; p.y += p.vy; p.vida -= 0.02;
        if(p.vida <= 0) particulas.splice(i, 1);
    });

    desenhar();
    requestAnimationFrame(atualizar);
}

function desenhar() {
    // Desenhar Itens
    itens.forEach(it => {
        it.angulo += 0.1;
        ctx.shadowBlur = 15; ctx.shadowColor = "#ff00de";
        ctx.fillStyle = "#ff00de";
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.raio + Math.sin(it.angulo)*2, 0, Math.PI*2);
        ctx.fill();
    });

    // Desenhar Inimigos
    inimigos.forEach(ini => {
        ctx.shadowBlur = 10; ctx.shadowColor = "#ff3333";
        ctx.fillStyle = "#ff3333";
        ctx.beginPath();
        ctx.arc(ini.x, ini.y, ini.raio, 0, Math.PI*2);
        ctx.fill();
    });

    // Desenhar Partículas
    particulas.forEach(p => {
        ctx.globalAlpha = p.vida;
        ctx.fillStyle = p.cor;
        ctx.fillRect(p.x, p.y, 2, 2);
    });
    ctx.globalAlpha = 1;

    // Desenhar Nave
    ctx.save();
    ctx.translate(nave.x, nave.y);
    if (tempoInvencivel > 0) ctx.globalAlpha = Math.sin(frame * 0.5) * 0.5 + 0.5;
    let angulo = Math.atan2(nave.velY, nave.velX);
    ctx.rotate(angulo);
    ctx.shadowBlur = 20; ctx.shadowColor = nave.cor;
    ctx.strokeStyle = nave.cor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(15, 0); ctx.lineTo(-10, -10); ctx.lineTo(-10, 10); ctx.closePath();
    ctx.stroke();
    ctx.restore();

    if(!gameActive) {
        ctx.shadowBlur = 20; ctx.shadowColor = "red";
        ctx.fillStyle = "red";
        ctx.font = "40px Orbitron";
        ctx.textAlign = "center";
        ctx.fillText("SISTEMA CRÍTICO", 300, 200);
    }
}

atualizar();