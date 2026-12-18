import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import {defineConfig, type Plugin} from 'vite';

const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { version?: string };

// Фиксируем версию и время сборки один раз — одна и та же строка попадает и в
// бандл клиента (define), и в dist/build-info.json, чтобы сервер и клиент
// сравнивали идентичные значения (иначе баннер обновления был бы ложным).
const BUILD_VERSION = pkg.version || '0.0.0';
const BUILD_TIME = new Date().toISOString();

/** Пишет dist/build-info.json — сервер читает его для /api/version. */
function buildInfoPlugin(): Plugin {
  return {
    name: 'erudit-build-info',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      fs.mkdirSync(distDir, { recursive: true });
      fs.writeFileSync(
        path.join(distDir, 'build-info.json'),
        JSON.stringify({ version: BUILD_VERSION, buildTime: BUILD_TIME }, null, 2)
      );
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), buildInfoPlugin()],
    // Версия и время сборки зашиваются в бандл: клиент сравнивает их с ответом
    // сервера (/api/version) и предлагает обновиться, если отстал от сервера.
    define: {
      __APP_VERSION__: JSON.stringify(BUILD_VERSION),
      __APP_BUILD_TIME__: JSON.stringify(BUILD_TIME),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

