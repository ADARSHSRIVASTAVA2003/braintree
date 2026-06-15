# Braintree Payment & Subscription Demo

A Node.js/Express test app integrating [Braintree](https://www.braintreepayments.com/) for one-time checkouts and recurring subscriptions (monthly/yearly plans), with transaction and subscription records persisted to MongoDB. Includes a static HTML/JS frontend using Braintree's Drop-in UI and a Postman collection for API testing.

## Features

- Braintree client token generation for the Drop-in UI
- One-time payments via `/checkout`
- Recurring subscriptions (monthly/yearly) via `/subscribe`
- Automatic Braintree plan lookup/creation
- Transaction and subscription history saved to MongoDB

## Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [MongoDB](https://www.mongodb.com/) instance (local or remote)
- A [Braintree Sandbox account](https://www.braintreepayments.com/sandbox) (Merchant ID, Public Key, Private Key)

## Installation

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd braintree
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment variables**

   Copy the example file and fill in your credentials:

   ```bash
   cp .env.example .env
   ```

   Edit `.env`:

   ```env
   PORT=4747
   MONGO_URI=mongodb://localhost:27017
   MONGO_DB_NAME=braintree

   BRAINTREE_ENVIRONMENT=Sandbox
   BRAINTREE_MERCHANT_ID=your_merchant_id
   BRAINTREE_PUBLIC_KEY=your_public_key
   BRAINTREE_PRIVATE_KEY=your_private_key

   # Optional: pre-created plan IDs from Braintree Control Panel > Recurring Billing > Plans
   BRAINTREE_PLAN_ID_MONTHLY=
   BRAINTREE_PLAN_ID_YEARLY=
   ```

4. **Start MongoDB** (if running locally)

   ```bash
   mongod
   ```

5. **Run the server**

   ```bash
   npm start
   ```

   The app will be available at `http://localhost:4747`.

## API Endpoints

| Method | Endpoint        | Description                              |
|--------|-----------------|------------------------------------------|
| GET    | `/api/hello`     | Health check                              |
| GET    | `/client_token`  | Generates a Braintree client token        |
| POST   | `/checkout`      | Processes a one-time payment              |
| POST   | `/subscribe`     | Creates a customer and subscription       |

A Postman collection (`postman_collection.json`) is included for testing these endpoints.

## Project Structure

```
.
├── server.js              # Express server & Braintree/MongoDB logic
├── public/                 # Static frontend (Drop-in UI)
│   ├── index.html
│   └── styles.css
├── postman_collection.json # API test collection
└── .env.example            # Environment variable template
```
