# TOSIN EMPIRE: Netlify deploy

No online payment. Customers place an order, which opens WhatsApp with the order details. You arrange payment there, approve the order in the admin panel, and notify the customer.

## Structure
- `public/index.html`: storefront (`/`)
- `public/track.html`: customer order tracking (`/track`)
- `public/tosin-admin/index.html`: admin panel (`/tosin-admin/`), not linked from the storefront
- `netlify/functions/api.mjs`: products, orders, tracking, admin API, image hosting (Netlify Blobs)

## Deploy
1. Push this folder to GitHub, then in Netlify choose Add new site > Import from Git. (Or run `npx netlify-cli deploy --prod`.)
2. In Site configuration > Environment variables, add `ADMIN_PASSWORD` (use a long one).
3. Open `/tosin-admin/`, sign in, go to Settings and enter your WhatsApp number (country code first, digits only), currency, delivery fee and pickup address.
4. Add your products. The store accepts orders once the WhatsApp number is saved.

## Order flow
1. Customer fills the order form (name, WhatsApp number, delivery or pickup, address) and taps Place order. The order is saved and WhatsApp opens with the details addressed to you.
2. In the admin Orders tab, enter the delivery duration, date and time, then tap Approve order.
3. Tap Notify customer on WhatsApp. A message with the order details, duration, date, time and tracking link opens for you to send.
4. The customer can open `/track`, enter their order number and WhatsApp number, and see the status and the same details. Update the status in the admin panel as the order moves along.

## Change the admin link
Rename `public/tosin-admin` (for example to `public/boss-4821`). Also update the `for = "/tosin-admin/*"` line in `netlify.toml` and the Disallow line in `public/robots.txt`.
