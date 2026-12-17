import { httpServerHandler } from 'cloudflare:node';
import { env as cfEnv } from 'cloudflare:workers';
import { runWithDatabaseContext } from './db/index.ts';
import { createApiApp } from './serverApp.ts';

const app = createApiApp({
  beforeRoutes: (expressApp) => {
    expressApp.use('/api', (_req, res, next) => {
      const hyperdriveUrl =
        typeof cfEnv?.HYPERDRIVE?.connectionString === 'string'
          ? cfEnv.HYPERDRIVE.connectionString
          : '';
      const envDbUrl =
        typeof cfEnv?.DATABASE_URL === 'string'
          ? cfEnv.DATABASE_URL.trim()
          : process.env.DATABASE_URL?.trim() || '';

      const connectionString = hyperdriveUrl || envDbUrl;
      runWithDatabaseContext(
        {
          connectionString,
          isHyperdrive: Boolean(hyperdriveUrl),
          res,
        },
        next
      );
    });
  },
});

app.listen(3000);

export default httpServerHandler({ port: 3000 });
