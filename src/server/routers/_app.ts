import { router } from "@/server/trpc";
import { zoneRouter } from "./zone";
import { categoryRouter } from "./category";
import { productRouter } from "./product";
import { cartRouter } from "./cart";
import { orderRouter } from "./order";
import { paymentRouter } from "./payment";
import { sellerRouter } from "./seller";
import { adminRouter } from "./admin";
import { accountRouter } from "./account";

export const appRouter = router({
  zone: zoneRouter,
  category: categoryRouter,
  product: productRouter,
  cart: cartRouter,
  order: orderRouter,
  payment: paymentRouter,
  seller: sellerRouter,
  admin: adminRouter,
  account: accountRouter,
});

export type AppRouter = typeof appRouter;
