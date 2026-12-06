import assert from 'node:assert/strict';
import { Bundler } from '../node_modules/@devvit/cli/dist/util/Bundler.js';
import { newProject } from '../node_modules/@devvit/cli/dist/util/project.js';
import { ACTOR_SRC_PRIMARY_NAME } from '@devvit/shared-types/constants.js';

// Exercise the installed CLI's local packager without opening an authenticated session.
const project = await newProject(undefined, 'Static');
const bundler = new Bundler();
try {
  const bundles = await bundler.bundle(project, {
    name: ACTOR_SRC_PRIMARY_NAME, owner: 'local-validation', version: '0.0.0',
  });
  assert.equal(bundles.length, 1, 'Expected one locally packaged Devvit app');
  console.log('Packaged one Devvit app offline.');
} finally {
  await bundler.dispose();
}
