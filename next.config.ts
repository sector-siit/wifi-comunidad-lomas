import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactCompiler: true,
  logging: {
    // En desarrollo Next registra cada Server Action con sus argumentos, que acá
    // son los datos personales del formulario.
    serverFunctions: false,
  },
};

export default nextConfig;
