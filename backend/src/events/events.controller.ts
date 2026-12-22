import { Controller, Inject, Get, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { readInternal, submitInternal } from "../common/http/internal-requests";
import { getPublicEvents } from "./public-events.service";
import { EventsService } from "./events.service";
import { manageEventListing, saveEvent } from "./organizer-events.service";
import { saveEventCoupon } from "./coupons.service";

@Controller("internal")
export class EventsController {
  constructor(@Inject(EventsService) private readonly service: EventsService) {}

  @Get("read/events")
  getPublicEvents(@Req() request: Request, @Res() response: Response) {
    return readInternal<"events">(request, response, getPublicEvents);
  }

  @Get("read/event")
  getEventDetails(@Req() request: Request, @Res() response: Response) {
    return readInternal<"event">(request, response, params => this.service.getEventDetails(params));
  }

  @Get("read/organizer-events")
  listOrganizerEvents(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-events">(request, response, params => this.service.listOrganizerEvents(params), "organizer");
  }

  @Get("read/organizer-event")
  getOrganizerEvent(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-event">(request, response, params => this.service.getOrganizerEvent(params), "organizer");
  }

  @Get("read/organizer-event-preview")
  previewEvent(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-event-preview">(request, response, params => this.service.getEventDetails(params, true), "organizer");
  }

  @Post("actions/save-event")
  saveEvent(@Req() request: Request) {
    return submitInternal(request, ({ form }) => saveEvent(form), "organizer");
  }

  @Post("actions/manage-event-listing")
  manageEventListing(@Req() request: Request) {
    return submitInternal(request, ({ form }) => manageEventListing(form), "organizer");
  }

  @Post("actions/save-coupon")
  saveCoupon(@Req() request: Request) {
    return submitInternal(request, ({ form, args }) => saveEventCoupon(args[0] ?? "", args[1] ?? null, form), "organizer");
  }
}
