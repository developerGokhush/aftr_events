import { Controller, Get, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthenticateWithWorkerKey } from "../common/guards/internal-request.guard";
import { forwardedRequest, sendResponse } from "../common/http/forwarded-request";
import { runReminderWorker } from "./reminder-worker.service";

@Controller("internal/worker")
export class ReminderWorkerController {
  @Get("reminders")
  @AuthenticateWithWorkerKey()
  async reminders(@Req() request: Request, @Res() response: Response) {
    await sendResponse(response, await runReminderWorker(forwardedRequest(request)));
  }
}
