import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * `expo prebuild` creates the Android project from an npm archive. patches/@expo__cli@0.22.28.patch
 * makes that code work with tar 8, whose extract() is no longer a stream. The usual checks never create
 * the Android project, so this test runs Expo's own function.
 */
interface ExpoNpmUtils {
  extractLocalNpmTarballAsync(
    file: string,
    options: { cwd: string; name?: string }
  ): Promise<string>;
}
interface Tar {
  create(options: { file: string; cwd: string; gzip: boolean }, files: string[]): Promise<void>;
}

const fromMobile = createRequire(path.resolve(__dirname, '../../apps/mobile/package.json'));
const fromExpo = createRequire(fromMobile.resolve('expo/package.json'));
const npmUtilsPath = fromExpo.resolve('@expo/cli/build/src/utils/npm.js');
const { extractLocalNpmTarballAsync } = fromExpo(npmUtilsPath) as ExpoNpmUtils;
const tar = createRequire(npmUtilsPath)('tar') as Tar;

describe('Expo template extraction with the patched command-line tool', () => {
  let dir: string;
  let archive: string;

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daynori-expo-template-'));
    const app = path.join(dir, 'package/android/app/com/helloworld');
    fs.mkdirSync(app, { recursive: true });
    fs.writeFileSync(path.join(app, 'MainActivity.kt'), 'package com.helloworld');
    fs.writeFileSync(path.join(dir, 'package/gitignore'), 'node_modules/');
    archive = path.join(dir, 'template.tgz');
    await tar.create({ file: archive, cwd: dir, gzip: true }, ['package']);
  });

  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('writes the renamed files and returns the checksum of the whole archive', async () => {
    const cwd = path.join(dir, 'out');
    const checksum = await extractLocalNpmTarballAsync(archive, { cwd, name: 'Daynori' });

    expect(fs.readFileSync(path.join(cwd, '.gitignore'), 'utf8')).toBe('node_modules/');
    expect(fs.readFileSync(path.join(cwd, 'android/app/com/daynori/MainActivity.kt'), 'utf8')).toBe(
      'package com.helloworld'
    );
    expect(checksum).toBe(crypto.createHash('md5').update(fs.readFileSync(archive)).digest('hex'));
  });

  it('rejects an archive that was cut short', async () => {
    const broken = path.join(dir, 'broken.tgz');
    const bytes = fs.readFileSync(archive);
    fs.writeFileSync(broken, bytes.subarray(0, Math.floor(bytes.length / 2)));
    await expect(
      extractLocalNpmTarballAsync(broken, { cwd: path.join(dir, 'broken') })
    ).rejects.toThrow();
  });
});
