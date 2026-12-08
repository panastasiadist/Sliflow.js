import js from '@eslint/js';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
    globalIgnores(['coverage', 'dist', 'docs/.vitepress', 'vite.config.ts']),
    {
        files: ['**/*.ts'],
        extends: [js.configs.recommended, tseslint.configs.recommended, prettierRecommended],
        rules: {
            'max-len': ['error', { code: 120 }],
            '@typescript-eslint/member-ordering': ['error', { default: { order: 'alphabetically' } }],
        },
    },
);
