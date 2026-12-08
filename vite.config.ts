// vite.config.ts
import { resolve } from 'path';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import dts from 'vite-plugin-dts';

export default defineConfig({
    plugins: [
        vue(),
        dts({
            // The package is an ES module, so consumers using the "node16" or "nodenext" module resolution require
            // relative imports in the declaration files to have file extensions.
            beforeWriteFile: (_filePath, content) => ({
                content: content.replace(/(from\s+['"]\.{1,2}\/[^'"]+)(?=['"])/g, '$1.js'),
            }),
        }),
    ],
    build: {
        // Pin the output to the browser support documented in docs/guide/about.md, rather than following Vite's default
        // target, which moves to newer browser versions with Vite releases.
        target: 'es2015',
        lib: {
            // Could also be a dictionary or array of multiple entry points
            entry: resolve(import.meta.dirname, 'lib/Sliflow.ts'),
            name: 'Sliflow',
            // the proper extensions will be added
            fileName: 'sliflow',
        },
        rolldownOptions: {
            // make sure to externalize deps that shouldn't be bundled
            // into your library
            external: ['vue'],
            output: {
                // Make sure that the filename of output files is prefixed with the name of the library.
                assetFileNames: 'sliflow.[ext]',
                // Provide global variables to use in the UMD build
                // for externalized deps
                globals: {
                    vue: 'Vue',
                },
            },
        },
        sourcemap: true,
    },
});
