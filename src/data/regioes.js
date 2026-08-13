/* ------------------------------------------------------------------ */
/* Multiplicadores regionais de custo de construção.                  */
/*                                                                     */
/* Não existe uma API pública gratuita e unificada para o CUB (Custo  */
/* Unitário Básico) por estado/padrão — cada SINDUSCON estadual        */
/* publica seus próprios valores, normalmente em PDF/planilha, sem     */
/* endpoint comum. Por isso os valores abaixo são mantidos como uma   */
/* tabela editável manualmente: revise-os periodicamente com base no  */
/* CUB do seu estado (sinduscon local) e atualize FONTE/ATUALIZADO_EM. */
/*                                                                     */
/* lat/lng = coordenadas da capital, usadas para centralizar o mapa   */
/* quando o usuário troca o estado sem ainda ter marcado um ponto.    */
/* ------------------------------------------------------------------ */

export const FONTE = "Estimativas de mercado / aproximação ao CUB regional (SINDUSCON). Não substitui orçamento de engenheiro.";
export const ATUALIZADO_EM = "2026-08";

export const ESTADOS = {
  AC: { label: "Acre", mult: 0.90, lat: -9.9750, lng: -67.8243 },
  AL: { label: "Alagoas", mult: 0.85, lat: -9.6498, lng: -35.7089 },
  AP: { label: "Amapá", mult: 0.92, lat: 0.0349, lng: -51.0694 },
  AM: { label: "Amazonas", mult: 0.93, lat: -3.1190, lng: -60.0217 },
  BA: { label: "Bahia", mult: 0.92, lat: -12.9718, lng: -38.5011 },
  CE: { label: "Ceará", mult: 0.88, lat: -3.7172, lng: -38.5433 },
  DF: { label: "Distrito Federal", mult: 1.10, lat: -15.7939, lng: -47.8828 },
  ES: { label: "Espírito Santo", mult: 1.00, lat: -20.3155, lng: -40.3128 },
  GO: { label: "Goiás", mult: 0.95, lat: -16.6869, lng: -49.2648 },
  MA: { label: "Maranhão", mult: 0.84, lat: -2.5307, lng: -44.3068 },
  MT: { label: "Mato Grosso", mult: 0.94, lat: -15.6014, lng: -56.0979 },
  MS: { label: "Mato Grosso do Sul", mult: 0.95, lat: -20.4697, lng: -54.6201 },
  MG: { label: "Minas Gerais", mult: 0.98, lat: -19.9167, lng: -43.9345 },
  PA: { label: "Pará", mult: 0.90, lat: -1.4558, lng: -48.4902 },
  PB: { label: "Paraíba", mult: 0.85, lat: -7.1195, lng: -34.8450 },
  PR: { label: "Paraná", mult: 1.02, lat: -25.4284, lng: -49.2733 },
  PE: { label: "Pernambuco", mult: 0.90, lat: -8.0476, lng: -34.8770 },
  PI: { label: "Piauí", mult: 0.84, lat: -5.0892, lng: -42.8019 },
  RJ: { label: "Rio de Janeiro", mult: 1.12, lat: -22.9068, lng: -43.1729 },
  RN: { label: "Rio Grande do Norte", mult: 0.86, lat: -5.7945, lng: -35.2110 },
  RS: { label: "Rio Grande do Sul", mult: 1.05, lat: -30.0346, lng: -51.2177 },
  RO: { label: "Rondônia", mult: 0.89, lat: -8.7619, lng: -63.9039 },
  RR: { label: "Roraima", mult: 0.93, lat: 2.8235, lng: -60.6758 },
  SC: { label: "Santa Catarina", mult: 1.08, lat: -27.5954, lng: -48.5480 },
  SP: { label: "São Paulo", mult: 1.15, lat: -23.5505, lng: -46.6333 },
  SE: { label: "Sergipe", mult: 0.85, lat: -10.9472, lng: -37.0731 },
  TO: { label: "Tocantins", mult: 0.87, lat: -10.2491, lng: -48.3243 },
};
