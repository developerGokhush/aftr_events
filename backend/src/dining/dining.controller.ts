import { Controller, Inject, Get, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { readInternal, submitInternal } from "../common/http/internal-requests";
import { DiningService } from "./dining.service";
import { manageDiningPayment, requestDining } from "./reservations.service";
import { decideDining } from "./organizer-dining.service";

@Controller("internal")
export class DiningController {
  constructor(@Inject(DiningService) private readonly service: DiningService) {}

  @Get("read/organizer-dining")
  listOrganizerReservations(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-dining">(request, response, params => this.service.listOrganizerReservations(params), "organizer");
  }

  @Post("actions/request-dining")
  requestDining(@Req() request: Request) {
    return submitInternal(request, ({ form }) => requestDining(form));
  }

  @Post("actions/manage-dining-payment")
  manageDiningPayment(@Req() request: Request) {
    return submitInternal(request, ({ form }) => manageDiningPayment(form));
  }

  @Post("actions/decide-dining")
  decideDining(@Req() request: Request) {
    return submitInternal(request, ({ form }) => decideDining(form), "organizer");
  }
}
