require('dotenv').config();

const express = require('express');
const path = require('path');
const braintree = require("braintree");
const { MongoClient } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 4747;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017';
const MONGO_DB_NAME = process.env.MONGO_DB_NAME || 'braintree';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PLAN_DEFINITIONS = {
  monthly: { name: 'Monthly Subscription', price: '9.99', billingFrequency: 1, currencyIsoCode: 'USD' },
  yearly: { name: 'Yearly Subscription', price: '99.99', billingFrequency: 12, currencyIsoCode: 'USD' }
};

const planIdCache = {
  monthly: process.env.BRAINTREE_PLAN_ID_MONTHLY,
  yearly: process.env.BRAINTREE_PLAN_ID_YEARLY
};

async function getPlanId(plan) {
  const definition = PLAN_DEFINITIONS[plan];
  if (!definition) {
    return null;
  }
  if (planIdCache[plan]) {
    return planIdCache[plan];
  }

  const existingPlans = await gateway.plan.all();
  const existing = existingPlans.plans.find(p => p.name === definition.name);
  if (existing) {
    planIdCache[plan] = existing.id;
    return existing.id;
  }

  const result = await gateway.plan.create(definition);
  if (!result.success) {
    throw new Error(result.message);
  }
  planIdCache[plan] = result.plan.id;
  return result.plan.id;
}

let transactionsCollection;
let subscriptionsCollection;

MongoClient.connect(MONGO_URI)
  .then(client => {
    const db = client.db(MONGO_DB_NAME);
    transactionsCollection = db.collection('transactions');
    subscriptionsCollection = db.collection('subscriptions');
    console.log('Connected to MongoDB');
  })
  .catch(err => {
    console.error('Failed to connect to MongoDB:', err.message);
  });

app.get('/api/hello', (req, res) => {
  res.json({ message: 'Hello from the Node backend!' });
});

const gateway = new braintree.BraintreeGateway({
  environment: braintree.Environment[process.env.BRAINTREE_ENVIRONMENT || 'Sandbox'],
  merchantId: process.env.BRAINTREE_MERCHANT_ID,
  publicKey: process.env.BRAINTREE_PUBLIC_KEY,
  privateKey: process.env.BRAINTREE_PRIVATE_KEY
});

app.get("/client_token", (req, res) => {
  gateway.clientToken.generate({}, (err, response) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.send(response.clientToken);
  });
});

app.post("/checkout", (req, res) => {
  const { payment_method_nonce, amount, customer, billing_address } = req.body;

  gateway.transaction.sale({
    amount: amount || "10.00",
    paymentMethodNonce: payment_method_nonce,
    customer: customer,
    billing: billing_address,
    options: {
      submitForSettlement: true,
      storeInVaultOnSuccess: true
    }
  }, (err, result) => {
    const record = {
      amount: amount || "10.00",
      customer: customer,
      billing_address: billing_address,
      createdAt: new Date()
    };

    if (err) {
      record.response = { success: false, error: err.message };
      saveTransaction(record);
      res.status(500).json(record.response);
      return;
    }

    if (result.success) {
      record.response = { success: true, transaction: result.transaction };
      saveTransaction(record);
      res.json(record.response);
    } else {
      record.response = { success: false, message: result.message };
      saveTransaction(record);
      res.status(422).json(record.response);
    }
  });
});

app.post("/subscribe", async (req, res) => {
  const { payment_method_nonce, plan, customer, billing_address } = req.body;

  if (!PLAN_DEFINITIONS[plan]) {
    res.status(400).json({ success: false, error: 'Invalid plan: ' + plan });
    return;
  }

  const record = {
    plan: plan,
    customer: customer,
    billing_address: billing_address,
    createdAt: new Date()
  };

  try {
    const planId = await getPlanId(plan);
    record.planId = planId;

    const customerResult = await gateway.customer.create({
      firstName: customer && customer.firstName,
      lastName: customer && customer.lastName,
      email: customer && customer.email,
      paymentMethodNonce: payment_method_nonce,
      creditCard: {
        billingAddress: billing_address
      }
    });

    if (!customerResult.success) {
      record.response = { success: false, message: customerResult.message };
      saveSubscription(record);
      res.status(422).json(record.response);
      return;
    }

    const paymentMethodToken = customerResult.customer.paymentMethods[0].token;

    const subResult = await gateway.subscription.create({
      paymentMethodToken: paymentMethodToken,
      planId: planId
    });

    if (subResult.success) {
      record.response = { success: true, subscription: subResult.subscription };
      saveSubscription(record);
      res.json(record.response);
    } else {
      record.response = { success: false, message: subResult.message };
      saveSubscription(record);
      res.status(422).json(record.response);
    }
  } catch (err) {
    record.response = { success: false, error: err.message };
    saveSubscription(record);
    res.status(500).json(record.response);
  }
});

function saveTransaction(record) {
  if (!transactionsCollection) {
    console.error('MongoDB not connected, skipping transaction save');
    return;
  }
  transactionsCollection.insertOne(record).catch(err => {
    console.error('Failed to save transaction:', err.message);
  });
}

function saveSubscription(record) {
  if (!subscriptionsCollection) {
    console.error('MongoDB not connected, skipping subscription save');
    return;
  }
  subscriptionsCollection.insertOne(record).catch(err => {
    console.error('Failed to save subscription:', err.message);
  });
}
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
