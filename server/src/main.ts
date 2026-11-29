import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { join } from 'node:path';
import { NestExpressApplication } from '@nestjs/platform-express';

async function bootstrap() {
  // const app = await NestFactory.create(AppModule);
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
  });

  app.use(helmet());

  app.use(compression());
  app.use(cookieParser());

  app.enableCors({
    origin: [
      'http://localhost:3001', // Next.js development
      'http://localhost:3000',
      'https://backend.playbudz.app', // Next.js production
      'https://playbudz-admin.vercel.app',
    ],
    credentials: true,
  });
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useLogger(app.get(Logger));

  const expressApp = app.getHttpAdapter().getInstance();

  expressApp.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  expressApp.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  const port = process.env.PORT ?? 3000;

  await app.listen(port);

  const logger = app.get(Logger);

  logger.log(`🚀 Application is running on port ${port}`);
}
void bootstrap();
