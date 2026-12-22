import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { InternalRequestGuard } from "./common/guards/internal-request.guard";
import { DatabaseModule } from "./database/database.module";
import { AuthModule } from "./auth/auth.module";
import { EventsModule } from "./events/events.module";
import { BookingsModule } from "./bookings/bookings.module";
import { CustomersModule } from "./customers/customers.module";
import { ContentModule } from "./content/content.module";
import { DiningModule } from "./dining/dining.module";
import { OrganizerModule } from "./organizer/organizer.module";
import { RemindersModule } from "./reminders/reminders.module";
import { HealthModule } from "./health/health.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env.local", ".env"],
      ignoreEnvFile: process.env.NODE_ENV === "production",
    }),
    DatabaseModule,
    AuthModule,
    EventsModule,
    BookingsModule,
    CustomersModule,
    ContentModule,
    DiningModule,
    OrganizerModule,
    RemindersModule,
    HealthModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: InternalRequestGuard }],
})
export class AppModule {}
