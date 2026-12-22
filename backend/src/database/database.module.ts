import { Injectable, Module, type OnApplicationShutdown } from "@nestjs/common";
import { closeDatabase } from "./database";

@Injectable()
class DatabaseLifecycle implements OnApplicationShutdown {
  onApplicationShutdown() {
    return closeDatabase();
  }
}

@Module({ providers: [DatabaseLifecycle] })
export class DatabaseModule {}
