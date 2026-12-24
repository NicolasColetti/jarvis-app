// O mesmo holograma do aplicativo, desenhado direto na placa de vídeo.
{
  const tela = document.querySelector("#holograma");
  const gl = tela.getContext("webgl", { alpha: false, antialias: true, powerPreference: "low-power" });
  if (gl) {
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ONDULAR = `
      attribute vec3 posicao; uniform mat4 projecao, visao; uniform float tempo, escala, entrada; varying float brilho;
      vec3 ondular(vec3 p, float atraso) {
        float onda = sin(p.x * 4.0 + tempo * 1.3) * sin(p.y * 5.0 - tempo) * sin(p.z * 4.5 + tempo * 0.7);
        float raio = 1.0 + 0.02 * sin(tempo * 1.1) + onda * 0.075;
        float e = 1.0 - pow(1.0 - clamp(entrada * 1.7 - atraso * 0.7, 0.0, 1.0), 3.0);
        float g = (1.0 - e) * 3.0;
        p.xz = mat2(cos(g), -sin(g), sin(g), cos(g)) * p.xz;
        return p * raio * mix(3.0 + 3.0 * atraso, 1.0, e);
      }`;
    const programa = (vertice, fragmento) => {
      const p = gl.createProgram();
      for (const [tipo, texto] of [[gl.VERTEX_SHADER, ONDULAR + vertice], [gl.FRAGMENT_SHADER, `precision mediump float; uniform vec3 cor; uniform float luz; varying float brilho; ${fragmento}`]]) {
        const s = gl.createShader(tipo);
        gl.shaderSource(s, texto);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, "posicao");
      gl.linkProgram(p);
      const u = {};
      for (const nome of ["projecao", "visao", "tempo", "escala", "entrada", "cor", "luz"]) u[nome] = gl.getUniformLocation(p, nome);
      return { p, u };
    };
    const pontos = programa(`void main() {
        float atraso = fract(sin(dot(posicao, vec3(12.9, 78.2, 37.7))) * 43758.5);
        vec4 p = visao * vec4(ondular(posicao, atraso), 1.0);
        brilho = smoothstep(-1.1, 0.9, p.z - visao[3].z);
        gl_PointSize = escala * (1.2 + 2.0 * brilho * (0.7 + 0.9 * atraso * atraso * atraso));
        gl_Position = projecao * p;
      }`, `void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(mix(cor, vec3(1.0), 0.14 * brilho * brilho), (1.0 - smoothstep(0.3, 0.5, d)) * (0.1 + 0.9 * brilho * brilho));
      }`);
    const linhas = programa(`void main() {
        vec4 p = visao * vec4(ondular(posicao, 0.0), 1.0);
        brilho = smoothstep(-1.1, 0.9, p.z - visao[3].z);
        gl_Position = projecao * p;
      }`, "void main() { gl_FragColor = vec4(cor, luz * (0.1 + 0.6 * brilho)); }");
    const liso = programa("void main() { brilho = 1.0; gl_Position = projecao * visao * vec4(posicao, 1.0); }", "void main() { gl_FragColor = vec4(cor, luz * brilho); }");

    // Matrizes 4x4 por coluna, como o WebGL espera.
    const vezes = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));
    const girar = (eixo, a) => { const c = Math.cos(a), s = Math.sin(a); return eixo === "x" ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : eixo === "y" ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
    const guardar = (v) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); return { b, n: v.length / 3 }; };

    const esfera = [], N = 4200, aurea = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), f = i % 5 ? 1 : 0.55 + 0.4 * Math.random();
      esfera.push(Math.cos(i * aurea) * r * f, y * f, Math.sin(i * aurea) * r * f);
    }
    const fios = [];
    for (let f = 0; f < 26; f++) {
      const m = vezes(girar("x", Math.random() * 6.3), vezes(girar("y", Math.random() * 6.3), girar("z", Math.random() * 6.3)));
      const arco = Math.PI * (0.5 + Math.random());
      const no = (i) => {
        const a = (arco * i) / 72, r = 0.96 + 0.06 * Math.sin(a * 5 + f), v = [Math.cos(a) * r, Math.sin(a) * r, 0.08 * Math.sin(a * 3 + f)];
        fios.push(...[0, 1, 2].map((l) => m[l] * v[0] + m[4 + l] * v[1] + m[8 + l] * v[2]));
      };
      for (let i = 0; i < 72; i++) { no(i); no(i + 1); }
    }
    const anel = [];
    const borda = (i, j) => { const a = (Math.PI * 2 * i) / 200, b = (Math.PI * 2 * j) / 5, r = 1.42 + 0.005 * Math.cos(b); anel.push(Math.cos(a) * r, Math.sin(a) * r, 0.005 * Math.sin(b)); };
    for (let i = 0; i < 200; i++) for (let j = 0; j < 5; j++) { borda(i, j); borda(i + 1, j); borda(i, j + 1); borda(i + 1, j); borda(i + 1, j + 1); borda(i, j + 1); }
    const dados = { esfera: guardar(esfera), fios: guardar(fios), anel: guardar(anel) };

    let projecao = [], escala = 1, tempo = 0, giro = 0, entrada = calmo ? 1 : 0, antes = 0, pedido = 0, visivel = false;
    const CIANO = [0.373, 0.863, 0.969];
    const desenhar = (prog, forma, modo, visao, cor, luz) => {
      gl.useProgram(prog.p);
      gl.uniformMatrix4fv(prog.u.projecao, false, projecao);
      gl.uniformMatrix4fv(prog.u.visao, false, visao);
      gl.uniform1f(prog.u.tempo, tempo);
      gl.uniform1f(prog.u.escala, escala);
      gl.uniform1f(prog.u.entrada, entrada);
      gl.uniform3fv(prog.u.cor, cor);
      gl.uniform1f(prog.u.luz, luz);
      gl.bindBuffer(gl.ARRAY_BUFFER, forma.b);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(modo, 0, forma.n);
    };
    const quadro = () => {
      gl.clear(gl.COLOR_BUFFER_BIT);
      const camera = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -3.9, 1];
      const grupo = vezes(camera, girar("y", giro));
      desenhar(pontos, dados.esfera, gl.POINTS, grupo, CIANO, 1);
      desenhar(linhas, dados.fios, gl.LINES, vezes(grupo, vezes(girar("x", giro * 0.4), girar("y", giro * 0.7))), CIANO, Math.max(0, entrada * 2 - 1));
      desenhar(liso, dados.anel, gl.TRIANGLES, vezes(camera, vezes(girar("x", 1.25), girar("z", tempo * 0.2))), [0.62, 0.71, 0.74], 0.6 * entrada);
    };
    const andar = (agora) => {
      pedido = visivel && !calmo ? requestAnimationFrame(andar) : 0;
      if (agora - antes < 30) return;
      const dt = Math.min(agora - antes, 100) / 1000;
      antes = agora;
      tempo += dt * 1.35;
      giro += dt * 0.14;
      entrada = Math.min(1, entrada + dt / 2.6);
      quadro();
    };
    const ajustar = () => {
      const lado = Math.round(tela.clientWidth * Math.min(devicePixelRatio * 1.5, 3));
      if (!lado) return;
      tela.width = tela.height = lado;
      gl.viewport(0, 0, lado, lado);
      escala = lado / 420;
      const f = 1 / Math.tan(Math.PI / 8);
      projecao = [f, 0, 0, 0, 0, f, 0, 0, 0, 0, -10.1 / 9.9, -1, 0, 0, -2 / 9.9, 0];
      quadro();
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.clearColor(4 / 255, 9 / 255, 13 / 255, 1);
    const tamanho = new ResizeObserver(ajustar);
    tamanho.observe(tela);
    // Fora da tela, ele para de gastar bateria.
    const vista = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel && !pedido) { antes = performance.now(); andar(antes + 31); } });
    vista.observe(tela);
  }
  // No celular, o botão principal é o do Android.
  if (/Android/i.test(navigator.userAgent)) document.body.classList.add("no-android");
}
