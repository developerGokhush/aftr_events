import { Controller, Inject, Get, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { readInternal, submitInternal, forwardInternal } from "../common/http/internal-requests";
import { BookingsService } from "./bookings.service";
import { changeCheckoutEmail } from "./checkout-session.service";
import { getCheckoutQuote } from "./checkout-quote.service";
import { createOrder } from "./create-order.service";
import { confirmBooking } from "./confirm-booking.service";
import { getBookingOptions } from "./booking-options.service";
import { scanTicket } from "./ticket-scanner.service";
import { getBookingPass } from "./booking-pass.service";
import { receiveRazorpayWebhook } from "./razorpay-webhook.service";
import { changeCheckoutCart, readCheckoutCart } from "./checkout-cart.service";

@Controller("internal")
export class BookingsController {
  constructor(@Inject(BookingsService) private readonly service: BookingsService) {}

  @Get("read/organizer-bookings")
  listOrganizerBookings(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-bookings">(request, response, params => this.service.listOrganizerBookings(params), "organizer");
  }

  @Get("read/organizer-collected")
  getAmountCollected(@Req() request: Request, @Res() response: Response) {
    return readInternal<"organizer-collected">(request, response, params => this.service.getAmountCollected(params), "organizer");
  }

  @Post("actions/change-checkout-email")
  changeCheckoutEmail(@Req() request: Request) {
    return submitInternal(request, ({ args }) => changeCheckoutEmail(args[0] ?? ""));
  }

  @Post("http/checkout-quote")
  getCheckoutQuote(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, getCheckoutQuote);
  }

  @Get("read/checkout-cart")
  loadCheckoutCart(@Req() request: Request, @Res() response: Response) {
    return readInternal<"checkout-cart">(request, response, readCheckoutCart);
  }

  @Post("http/checkout-cart")
  saveCheckoutCart(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, changeCheckoutCart);
  }

  @Post("http/create-order")
  createOrder(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, createOrder);
  }

  @Post("http/confirm-booking")
  confirmBooking(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, confirmBooking);
  }

  @Post("http/razorpay-webhook")
  razorpayWebhook(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, receiveRazorpayWebhook, { paymentWebhook: true });
  }

  @Get("http/organizer-options")
  getBookingOptions(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, getBookingOptions);
  }

  @Post("http/scan-ticket")
  scanTicket(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, scanTicket);
  }

  @Get("http/booking-pass")
  getBookingPass(@Req() request: Request, @Res() response: Response) {
    return forwardInternal(request, response, forwarded => getBookingPass(new URL(forwarded.url).searchParams.get("id") ?? ""));
  }
}
