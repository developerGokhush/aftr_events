import { Controller, Get, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { forwardInternal } from "../common/http/internal-requests";
import { listCampaigns, queueCampaign } from "./campaigns.service";
import { uploadReminderAsset } from "./reminder-assets.service";

@Controller("internal")
export class RemindersController {
  @Get("http/reminders")
  listCampaigns(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, listCampaigns, { access: "organizer" });
  }

  @Post("http/reminders")
  queueCampaign(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, queueCampaign, { access: "organizer" });
  }

  @Post("http/reminder-assets")
  uploadReminderAsset(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, uploadReminderAsset, { access: "organizer", contentType: "multipart/form-data" });
  }
}
