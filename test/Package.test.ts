/// <reference types="node" />
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { execFileSync, spawnSync } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';

// Type-checks only if the package types resolve: were they "any", the expected error would not occur.
const consumerSource = `
import Sliflow from 'sliflow';
import 'sliflow/styles';

Sliflow.createSlider(document.body, { swipe: true });
// @ts-expect-error An element is required.
Sliflow.createSlider('slider');
`;

describe('Package', () => {
    let consumer: string;

    beforeAll(() => {
        consumer = mkdtempSync(join(tmpdir(), 'sliflow-consumer-'));
        const installed = join(consumer, 'node_modules', 'sliflow');
        mkdirSync(installed, { recursive: true });

        // Jest sets NODE_ENV to "test", which must not leak into the build.
        const env = { ...process.env, NODE_ENV: 'production' };
        execFileSync('npm', ['run', 'build'], { env, stdio: 'pipe' });
        const tarball = execFileSync('npm', ['pack', '--silent', '--pack-destination', consumer], {
            env,
            encoding: 'utf8',
        }).trim();
        execFileSync('tar', ['-xzf', join(consumer, tarball), '-C', installed, '--strip-components=1']);

        writeFileSync(join(consumer, 'package.json'), JSON.stringify({ type: 'module' }));
        writeFileSync(join(consumer, 'index.ts'), consumerSource);
    }, 120000);

    afterAll(() => {
        rmSync(consumer, { recursive: true, force: true });
    });

    // Conditions are matched in order, so TypeScript would try the others before reaching a later "types" one.
    it.each(['.', './styles'])('should list the "types" condition first in the "%s" export', (path: string) => {
        const { exports } = JSON.parse(readFileSync('package.json', 'utf8'));

        expect(Object.keys(exports[path])[0]).toBe('types');
    });

    it.each([
        ['esnext', 'bundler'],
        ['nodenext', 'nodenext'],
    ])(
        'should type-check in a consumer project using the "%s" module and "%s" module resolution',
        (module: string, moduleResolution: string) => {
            // Setup
            const compilerOptions = {
                module,
                moduleResolution,
                target: 'es2015',
                lib: ['es2015', 'dom'],
                types: [],
                strict: true,
                noUncheckedSideEffectImports: true,
                noEmit: true,
                skipLibCheck: false,
            };
            writeFileSync(join(consumer, 'tsconfig.json'), JSON.stringify({ compilerOptions, files: ['index.ts'] }));

            // Execute
            const result = spawnSync(
                process.execPath,
                [resolve('node_modules/typescript/bin/tsc'), '--project', consumer],
                { encoding: 'utf8' },
            );

            // Verify
            expect(result.stdout).toBe('');
            expect(result.status).toBe(0);
        },
        60000,
    );
});
