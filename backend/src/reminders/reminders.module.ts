import { Module } from "@nestjs/common";
import { RemindersController } from "./reminders.controller";
import { ReminderWorkerController } from "./reminder-worker.controller";

@Module({ controllers: [RemindersController, ReminderWorkerController] })
export class RemindersModule {}
