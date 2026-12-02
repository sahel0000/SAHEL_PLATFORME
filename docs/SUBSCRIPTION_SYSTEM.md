# Plans
- **Free:** every store is online immediately and can hold **3 products** (limit editable: `free_product_limit`). Orders, delivery, coupons, analytics are unlimited.
- **Pro:** **500 DZD / 30 days** (`subscription_price_dzd`, `subscription_days`) → unlimited products.
## Payment (manual)
Merchant → Plan → pick a method configured by the Super Admin → pays outside the app → submits reference + proof (the amount must equal the configured price) → Super Admin reviews → **only `admin_review_payment` creates the subscription**; renewals stack from the current expiry. Rejections need a reason and notify the merchant.
## Expiry (no data is ever deleted)
The store stays online on the free plan. Products beyond the **first 3 (oldest first)** are hidden from customers and cannot be ordered, but remain saved; the merchant can still edit and read everything. Renewal restores them. Creating a 4th product is blocked by a database trigger. States: `free`, `active`, `expired`, `suspended`, `rejected`.
Customers' payments to merchants never go through the platform.
