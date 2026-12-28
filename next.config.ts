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
    ];
  },
};

export default nextConfig;
