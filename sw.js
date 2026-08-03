// v10: corrige cache das páginas quando a URL tem parâmetros (ex.: roteiro.html?openDay=...),
// que antes não batia no cache e quebrava o funcionamento offline nesse fluxo.
// Também passou a guardar em cache, aos poucos, outros arquivos usados (fontes, etc.)
// para o app funcionar melhor sem internet.
// v11: Studio (video.html) ganhou opção "vídeo inteiro (não cortar)" e formato quadrado (1:1) pro feed.
// v12: corrige travamento do vídeo e desalinhamento do áudio ao gerar/baixar — a logo/selo/@ deixaram
// de ser redesenhados (com blur, caro) em todo quadro durante a gravação, e a gravação passou a liberar
// memória aos poucos em vez de guardar tudo só no final.
// v13: a gravação (Studio, Teleprompter e "espelhar depois") agora sincroniza o desenho com o frame
// real do vídeo/câmera (requestVideoFrameCallback) em vez de rodar solto com um cronômetro
// independente — isso evita o desperdício que fazia o aparelho descartar frames no meio da gravação
// e o vídeo final ficar travado/soluçando, sem precisar mudar a resolução.
// v14: a gravação agora trava numa taxa de 20 quadros por segundo (em vez de tentar 30 e o
// aparelho descartar quadros no meio quando não aguenta) e reduz um pouco mais o bitrate —
// prioriza fluidez real em vez de uma taxa nominal que nem sempre é entregue.
const CACHE = "ejctv-app-v15";
const ASSETS = [
  "./index.html",
  "./roteiro.html",
  "./gerador.html",
  "./video.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const network = fetch(req)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(network);
        return cached;
      }

      return network.then((response) => {
        if (response) return response;
        if (req.mode === "navigate") {
          return caches.match("./index.html");
        }
        return new Response("", { status: 504, statusText: "Offline" });
      });
    })
  );
});
