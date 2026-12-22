import { Controller, Inject, Get, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { limitRequests, requestIp } from "../common/guards/internal-request.guard";
import { readInternal, submitInternal } from "../common/http/internal-requests";
import { getSite } from "./public-content.service";
import { getBrowseLocations } from "./browse-locations.service";
import { ContentService } from "./content.service";
import { claimOffer, saveOfferPass, submitEnquiry } from "./public-forms.service";
import { manageContentListing, redeemOffer, reorderContent, saveContent, saveSite, updateEnquiry } from "./organizer-content.service";

@Controller("internal")
export class ContentController {
  constructor(@Inject(ContentService) private readonly service: ContentService) {}

  @Get("read/site")
  getSite(@Req() request: Request, @Res() response: Response) {
    return readInternal<"site">(request, response, getSite);
  }

  @Get("read/content")
  getPublicContent(@Req() request: Request, @Res() response: Response) {
    return readInternal<"content">(request, response, params => this.service.getPublicContent(params));
  }

  @Get("read/browse-locations")
  getBrowseLocations(@Req() request: Request, @Res() response: Response) {
    return readInternal<"browse-locations">(request, response, getBrowseLocations);
  }

  @Get("read/offer-pass")
  getOfferPass(@Req() request: Request, @Res() response: Response) {
    return readInternal<"offer-pass">(request, response, params => this.service.getOfferPass(params));
  }

  @Get("read/organizer-content")
  listOrganizerContent(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-content">(request, response, params => this.service.listOrganizerContent(params), "organizer");
  }

  @Get("read/organizer-claims")
  getOfferClaims(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-claims">(request, response, () => this.service.getOfferClaims(), "organizer");
  }

  @Get("read/organizer-enquiries")
  listEnquiries(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-enquiries">(request, response, params => this.service.listEnquiries(params), "organizer");
  }

  @Post("actions/submit-enquiry")
  submitEnquiry(@Req() request: Request) {
    return submitInternal(request, ({ form }) => {
      limitRequests(`enquiry:${requestIp(request)}`, 8, 60_000);
      return submitEnquiry(form);
    });
  }

  @Post("actions/claim-offer")
  claimOffer(@Req() request: Request) {
    return submitInternal(request, ({ form }) => claimOffer(form));
  }

  @Post("actions/save-offer")
  saveOfferPass(@Req() request: Request) {
    return submitInternal(request, ({ form }) => saveOfferPass(form));
  }

  @Post("actions/save-site")
  saveSite(@Req() request: Request) {
    return submitInternal(request, ({ form }) => saveSite(form), "organizer");
  }

  @Post("actions/save-content")
  saveContent(@Req() request: Request) {
    return submitInternal(request, ({ form }) => saveContent(form), "organizer");
  }

  @Post("actions/manage-cafe-listing")
  manageCafeListing(@Req() request: Request) {
    return submitInternal(request, ({ form }) => manageContentListing(form, "cafe"), "organizer");
  }

  @Post("actions/manage-content-listing")
  manageContentListing(@Req() request: Request) {
    return submitInternal(request, ({ form }) => manageContentListing(form), "organizer");
  }

  @Post("actions/reorder-content")
  reorderContent(@Req() request: Request) {
    return submitInternal(request, ({ form }) => reorderContent(form), "organizer");
  }

  @Post("actions/update-enquiry")
  updateEnquiry(@Req() request: Request) {
    return submitInternal(request, ({ form }) => updateEnquiry(form), "organizer");
  }

  @Post("actions/redeem-offer")
  redeemOffer(@Req() request: Request) {
    return submitInternal(request, ({ form }) => redeemOffer(form), "organizer");
  }
}
