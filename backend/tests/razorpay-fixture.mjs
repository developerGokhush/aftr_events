const networkFetch = globalThis.fetch;
let orderCount = 0;
const payments = new Map();

globalThis.fetch = (resource, options) => {
  const url = new URL(resource);
  if (url.origin !== "https://api.razorpay.com") return networkFetch(resource, options);
  if (url.pathname === "/v1/orders" && options?.method === "POST") {
    const { amount, currency } = JSON.parse(options.body);
    const sequence = ++orderCount;
    const order = { id: `order_fixture${sequence}`, amount, currency };
    const payment = { id: `pay_fixture${sequence}`, order_id: order.id, amount, currency, status: "captured" };
    payments.set(payment.id, payment);
    return Promise.resolve(Response.json(order));
  }
  const payment = payments.get(url.pathname.split("/").at(-1));
  if (payment) return Promise.resolve(Response.json(payment));
  return Promise.resolve(Response.json({}, { status: 404 }));
};
