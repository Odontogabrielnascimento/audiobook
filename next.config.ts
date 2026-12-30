import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pg"],
  // O endereco tecnico da Vercel leva para o oficial (a Bunny so libera video em sarcaplay.com.br).
  // /api fica de fora: webhooks (Asaas, Hotmart) que apontem para ele continuam funcionando.
  async redirects() {
    return [
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "audiobook-eosin-six.vercel.app" }],
        destination: "https://www.sarcaplay.com.br/:path",
        permanent: false,
      },
      // Enderecos antigos das temporadas do Superbook (links ja compartilhados continuam funcionando)
      { source: "/livro/rascunho", destination: "/livro/superbook-temporada-1", permanent: true },
      { source: "/livro/a-fuga-de-pedro-superbook-brasil-temporada-4-episodio-5-versao-hd-oficial", destination: "/livro/superbook-temporada-4", permanent: true },
    ];
  },
};

export default nextConfig;
