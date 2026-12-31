import { defineConfig } from 'vitest/config';

// The Worker imports schema.sql as text, as Wrangler's Text rule does.
const sqlAsText = {
  name: 'sql-as-text',
  transform(code, id) {
    if (id.endsWith('.sql')) return { code: `export default ${JSON.stringify(code)};`, map: null };
  },
};

export default defineConfig({
  plugins: [sqlAsText],
  test: { environment: 'node', include: ['test/**/*.test.js'] },
});
