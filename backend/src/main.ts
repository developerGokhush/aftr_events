import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { raw, type Request, type Response, type NextFunction } from "express";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { createOriginMiddleware } from "./config/origin.config";
import { serverConfig } from "./config/server.config";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false, logger: ["error", "warn", "log"] });
  const { port, prefix, allowedOrigins } = serverConfig();
  if (prefix) app.setGlobalPrefix(prefix);
  app.getHttpAdapter().getInstance().disable("x-powered-by");
  app.use(helmet());
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    next();
  });
  app.use(createOriginMiddleware(allowedOrigins));
  app.use(raw({ type: () => true, limit: "4mb", inflate: false }));
  app.enableShutdownHooks();
  await app.listen(port, "127.0.0.1");
  const server = app.getHttpServer();
  server.headersTimeout = 10_000;
  server.requestTimeout = 60_000;
}

bootstrap().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "AFTR backend startup failed.");
  process.exitCode = 1;
});
