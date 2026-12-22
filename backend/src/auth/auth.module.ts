import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller";
import { OrganizerAuthService } from "./organizer-auth.service";

@Module({ controllers: [AuthController], providers: [OrganizerAuthService] })
export class AuthModule {}
