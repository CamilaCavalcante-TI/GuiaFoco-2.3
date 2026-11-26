// Endereço da API do GuiaFoco.
// - Quando o site é aberto pela própria API (localhost:5080 ou o endereço publicado na nuvem),
//   usa o mesmo endereço do site.
// - Quando é aberto pelo Live Server (porta 5500) ou direto do arquivo, chama a API local.
// - No GitHub Pages, chama a API publicada (troque o endereço abaixo se ele mudar).
(function () {
  const API_PUBLICADA = "https://guiafoco.onrender.com";
  const h = location.hostname, porta = location.port;
  let url = location.origin;
  if (location.protocol === "file:" || porta === "5500" || porta === "5501") url = "http://localhost:5080";
  else if (h.endsWith("github.io")) url = API_PUBLICADA;
  window.GUIAFOCO_API_URL = url;
})();
