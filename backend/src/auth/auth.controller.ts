import { Controller, Inject, Get, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { limitRequests, requestIp } from "../common/guards/internal-request.guard";
import { readInternal, submitInternal } from "../common/http/internal-requests";
import { getCustomerSession } from "./customer-session.service";
import { signInCustomer, signOutCustomer } from "./customer-auth.service";
import { OrganizerAuthService } from "./organizer-auth.service";

@Controller("internal")
export class AuthController {
  constructor(@Inject(OrganizerAuthService) private readonly organizer: OrganizerAuthService) {}

  @Get("read/admin-session")
  getOrganizerSession(@Req() request: Request, @Res() response: Response) {
    return readInternal<"admin-session">(request, response, () => this.organizer.getSession());
  }

  @Get("read/customer-session")
  getCustomerSession(@Req() request: Request, @Res() response: Response) {
    return readInternal<"customer-session">(request, response, getCustomerSession);
  }

  @Post("actions/organizer-sign-in")
  signInOrganizer(@Req() request: Request) {
    return submitInternal(request, ({ form }) => {
      const ip = requestIp(request);
      limitRequests(`organizer-sign-in:${ip}`, 5, 60_000);
      limitRequests("organizer-sign-in", 50, 60_000);
      return this.organizer.signIn(form);
    });
  }

  @Post("actions/organizer-sign-out")
  signOutOrganizer(@Req() request: Request) {
    return submitInternal(request, () => this.organizer.signOut());
  }

  @Post("actions/customer-sign-in")
  signInCustomer(@Req() request: Request) {
    return submitInternal(request, ({ form, previous }) => {
      const verify = form.get("intent") === "verify";
      limitRequests(`otp:${requestIp(request)}:${verify}`, verify ? 20 : 6, 60_000);
      return signInCustomer(previous, form);
    });
  }

  @Post("actions/customer-sign-out")
  signOutCustomer(@Req() request: Request) {
    return submitInternal(request, signOutCustomer);
  }
}
