// Builds the Lightning Web Components in force-app/ into a static page, using
// the open-source LWC compiler. Nothing here is needed inside Salesforce: on
// the platform the same component folders are deployed as they are.
//
// Two things a browser does not have are swapped in at build time:
//   @salesforce/apex/<Class>.<method>   -> demo-src/mocks/server.js
//   lightning/platformShowToastEvent    -> demo-src/mocks/toast.js
import lwc from '@lwc/rollup-plugin';
import replace from '@rollup/plugin-replace';
import terser from '@rollup/plugin-terser';
import { readdirSync, mkdirSync, writeFileSync, copyFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { apexMethods } from './demo-src/mocks/server.js';

const LWC_DIR = 'force-app/main/default/lwc';
const APEX_DIR = 'demo-src/mocks/apex';

// Every folder in force-app/main/default/lwc is a component in the "c" namespace.
const components = readdirSync(LWC_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => ({ name: `c/${d.name}`, path: resolve(LWC_DIR, d.name, `${d.name}.js`) }));

// One small module per Apex method, each forwarding to the mock server.
mkdirSync(APEX_DIR, { recursive: true });
const apex = apexMethods.map((method) => {
  const file = resolve(APEX_DIR, `${method}.js`);
  writeFileSync(file, `import { callApex } from '../server.js';\nexport default (params) => callApex('${method}', params);\n`);
  return { name: `@salesforce/apex/${method}`, path: file };
});

// Static files for the page. The design system's stylesheet is what Salesforce
// itself loads on every Lightning page.
mkdirSync('demo', { recursive: true });
copyFileSync('node_modules/@salesforce-ux/design-system/assets/styles/salesforce-lightning-design-system.min.css', 'demo/slds.min.css');
writeFileSync('demo/index.html', readFileSync('demo-src/index.html', 'utf8'));
copyFileSync('demo-src/favicon.svg', 'demo/favicon.svg');
copyFileSync('demo-src/guide.html', 'demo/guide.html');

const watching = process.env.ROLLUP_WATCH === 'true';

export default {
  input: 'demo-src/main.js',
  output: { file: 'demo/app.js', format: 'iife' },
  plugins: [
    replace({ 'process.env.NODE_ENV': JSON.stringify('production'), preventAssignment: true }),
    lwc({
      modules: [
        ...components,
        ...apex,
        { name: 'lightning/platformShowToastEvent', path: resolve('demo-src/mocks/toast.js') },
      ],
    }),
    !watching && terser(),
  ],
};
