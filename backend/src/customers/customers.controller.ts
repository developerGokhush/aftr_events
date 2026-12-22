import { Controller, Inject, Get, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { readInternal, submitInternal, forwardInternal } from "../common/http/internal-requests";
import { CustomersService } from "./customers.service";
import { saveCheckoutProfile, saveProfile, signOutEverywhere, unsubscribeNewsletter } from "./customer-profile.service";
import { downloadAccountData } from "./customer-export.service";

@Controller("internal")
export class CustomersController {
  constructor(@Inject(CustomersService) private readonly service: CustomersService) {}

  @Get("read/profile")
  getProfile(@Req() request: Request, @Res() response: Response) {
    return readInternal<"profile">(request, response, () => this.service.getProfile());
  }

  @Get("read/account")
  getAccount(@Req() request: Request, @Res() response: Response) {
    return readInternal<"account">(request, response, () => this.service.getAccount());
  }

  @Get("read/passes")
  listPasses(@Req() request: Request, @Res() response: Response) {
    return readInternal<"passes">(request, response, params => this.service.listPasses(params));
  }

  @Get("read/organizer-customers")
  listOrganizerCustomers(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-customers">(request, response, params => this.service.listOrganizerCustomers(params), "organizer");
  }

  @Get("read/organizer-customer")
  getOrganizerCustomer(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-customer">(request, response, params => this.service.getOrganizerCustomer(params), "organizer");
  }

  @Post("actions/save-profile")
  saveProfile(@Req() request: Request) {
    return submitInternal(request, ({ form }) => saveProfile(form));
  }

  @Post("actions/save-checkout-profile")
  saveCheckoutProfile(@Req() request: Request) {
    return submitInternal(request, ({ form, args }) => saveCheckoutProfile(form, args[0]));
  }

  @Post("actions/customer-sign-out-everywhere")
  signOutEverywhere(@Req() request: Request) {
    return submitInternal(request, signOutEverywhere);
  }

  @Post("actions/unsubscribe-newsletter")
  unsubscribeNewsletter(@Req() request: Request) {
    return submitInternal(request, unsubscribeNewsletter);
  }

  @Get("http/account-data")
  downloadAccountData(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, downloadAccountData);
  }
}
