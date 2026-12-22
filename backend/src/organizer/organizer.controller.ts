import { Controller, Inject, Get, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { readInternal } from "../common/http/internal-requests";
import { OrganizerService } from "./organizer.service";

@Controller("internal")
export class OrganizerController {
  constructor(@Inject(OrganizerService) private readonly service: OrganizerService) {}

  @Get("read/organizer-overview")
  getOrganizerOverview(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-overview">(request, response, () => this.service.getOrganizerOverview(), "organizer");
  }
}
