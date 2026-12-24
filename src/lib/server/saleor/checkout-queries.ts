/** Create an empty checkout on a channel. */
export const CHECKOUT_CREATE = `
  mutation CheckoutCreate($input: CheckoutCreateInput!) {
    checkoutCreate(input: $input) {
      checkout {
        id
        lines {
          id
          quantity
          variant {
            id
            name
            pricing {
              price { gross { amount currency } }
            }
            product {
              id
              name
              slug
              thumbnail { url alt }
            }
          }
          totalPrice { gross { amount currency } }
        }
        totalPrice { gross { amount currency } }
      }
      errors { field message code }
    }
  }
`;

/** Add or merge lines on an existing checkout. */
export const CHECKOUT_LINES_ADD = `
  mutation CheckoutLinesAdd($id: ID!, $lines: [CheckoutLineInput!]!) {
    checkoutLinesAdd(id: $id, lines: $lines) {
      checkout {
        id
        lines {
          id
          quantity
          variant {
            id
            name
            pricing {
              price { gross { amount currency } }
            }
            product {
              id
              name
              slug
              thumbnail { url alt }
            }
          }
          totalPrice { gross { amount currency } }
        }
        totalPrice { gross { amount currency } }
      }
      errors { field message code }
    }
  }
`;

const CHECKOUT_DISCOUNT_FIELDS = `
  discount { amount currency }
  discountName
`;

/** Update quantities on existing checkout lines. */
export const CHECKOUT_LINES_UPDATE = `
  mutation CheckoutLinesUpdate($id: ID!, $lines: [CheckoutLineUpdateInput!]!) {
    checkoutLinesUpdate(id: $id, lines: $lines) {
      checkout {
        id
        lines {
          id
          quantity
          variant {
            id
            name
            pricing {
              price { gross { amount currency } }
            }
            product {
              id
              name
              slug
              thumbnail { url alt }
            }
          }
          totalPrice { gross { amount currency } }
        }
        totalPrice { gross { amount currency } }
      }
      errors { field message code }
    }
  }
`;

/** Remove lines from checkout. */
export const CHECKOUT_LINES_DELETE = `
  mutation CheckoutLinesDelete($id: ID!, $linesIds: [ID!]!) {
    checkoutLinesDelete(id: $id, linesIds: $linesIds) {
      checkout {
        id
        lines {
          id
          quantity
          variant {
            id
            name
            pricing {
              price { gross { amount currency } }
            }
            product {
              id
              name
              slug
              thumbnail { url alt }
            }
          }
          totalPrice { gross { amount currency } }
        }
        totalPrice { gross { amount currency } }
      }
      errors { field message code }
    }
  }
`;

/** Read checkout email/user for session ownership checks. */
export const CHECKOUT_GET_OWNER = `
  query CheckoutOwner($id: ID!) {
    checkout(id: $id) {
      id
      email
    }
  }
`;

/** Associate a checkout with the signed-in customer's email. */
export const CHECKOUT_EMAIL_UPDATE = `
  mutation CheckoutEmailUpdate($id: ID!, $email: String!) {
    checkoutEmailUpdate(id: $id, email: $email) {
      checkout { id email }
      errors { field message code }
    }
  }
`;

/** Read checkout lines for cart display. */
export const CHECKOUT_GET = `
  query Checkout($id: ID!) {
    checkout(id: $id) {
      id
      lines {
        id
        quantity
        variant {
          id
          name
          pricing {
            price { gross { amount currency } }
          }
          product {
            id
            name
            slug
            thumbnail { url alt }
          }
        }
        totalPrice { gross { amount currency } }
      }
      totalPrice { gross { amount currency } }
      ${CHECKOUT_DISCOUNT_FIELDS}
    }
  }
`;

/** Apply a voucher or gift card code from Saleor admin. */
export const CHECKOUT_ADD_PROMO_CODE = `
  mutation CheckoutAddPromoCode($id: ID!, $promoCode: String!) {
    checkoutAddPromoCode(id: $id, promoCode: $promoCode) {
      checkout {
        id
        lines {
          id
          quantity
          variant {
            id
            name
            pricing {
              price { gross { amount currency } }
            }
            product {
              id
              name
              slug
              thumbnail { url alt }
            }
          }
          totalPrice { gross { amount currency } }
        }
        totalPrice { gross { amount currency } }
        ${CHECKOUT_DISCOUNT_FIELDS}
      }
      errors { field message code }
    }
  }
`;

// @saleor-migration: intentional — uncomment for cart line qty; see docs/commerce/saleor.md#quick-migration
// export const CHECKOUT_LINES_UPDATE = `
//   mutation CheckoutLinesUpdate($id: ID!, $lines: [CheckoutLineUpdateInput!]!) {
//     checkoutLinesUpdate(id: $id, lines: $lines) {
//       checkout {
//         id
//         lines {
//           id
//           quantity
//           variant { id name }
//           totalPrice { gross { amount currency } }
//         }
//         totalPrice { gross { amount currency } }
//       }
//       errors { field message code }
//     }
//   }
// `;

// @saleor-migration: intentional — uncomment for cart line remove; see docs/commerce/saleor.md#quick-migration
// export const CHECKOUT_LINES_DELETE = `
//   mutation CheckoutLinesDelete($id: ID!, $linesIds: [ID!]!) {
//     checkoutLinesDelete(id: $id, linesIds: $linesIds) {
//       checkout {
//         id
//         lines {
//           id
//           quantity
//           variant { id name }
//           totalPrice { gross { amount currency } }
//         }
//         totalPrice { gross { amount currency } }
//       }
//       errors { field message code }
//     }
//   }
// `;

const CHECKOUT_ADDRESS_FIELDS = `
  firstName
  lastName
  streetAddress1
  city
  countryArea
  postalCode
  country { code }
`;

const CHECKOUT_SHIPPING_SELECTION = `
  id
  email
  isShippingRequired
  shippingAddress { ${CHECKOUT_ADDRESS_FIELDS} }
  billingAddress { ${CHECKOUT_ADDRESS_FIELDS} }
  totalPrice { gross { amount currency } }
  shippingPrice { gross { amount currency } }
  deliveryMethod { ... on ShippingMethod { id name } }
  availableShippingMethods { id name price { amount currency } }
  availablePaymentGateways { id name currencies }
  lines {
    id
    quantity
    variant {
      id
      name
      pricing { price { gross { amount currency } } }
      product {
        id
        name
        slug
        thumbnail { url alt }
      }
    }
    totalPrice { gross { amount currency } }
  }
  ${CHECKOUT_DISCOUNT_FIELDS}
`;

/** Set shipping address — returns available shipping methods. */
export const CHECKOUT_SHIPPING_ADDRESS_UPDATE = `
  mutation CheckoutShippingAddressUpdate($id: ID!, $shippingAddress: AddressInput!) {
    checkoutShippingAddressUpdate(id: $id, shippingAddress: $shippingAddress) {
      checkout {
        ${CHECKOUT_SHIPPING_SELECTION}
      }
      errors { field message code }
    }
  }
`;

/** Set billing address required by checkoutComplete. */
export const CHECKOUT_BILLING_ADDRESS_UPDATE = `
  mutation CheckoutBillingAddressUpdate($id: ID!, $billingAddress: AddressInput!) {
    checkoutBillingAddressUpdate(id: $id, billingAddress: $billingAddress) {
      checkout {
        ${CHECKOUT_SHIPPING_SELECTION}
      }
      errors { field message code }
    }
  }
`;

/** Select shipping rate — returns total and payment gateways. */
export const CHECKOUT_DELIVERY_METHOD_UPDATE = `
  mutation CheckoutDeliveryMethodUpdate($id: ID!, $deliveryMethodId: ID!) {
    checkoutDeliveryMethodUpdate(id: $id, deliveryMethodId: $deliveryMethodId) {
      checkout {
        ${CHECKOUT_SHIPPING_SELECTION}
      }
      errors { field message code }
    }
  }
`;

/** Read checkout shipping + payment readiness for checkout page. */
export const CHECKOUT_GET_SHIPPING = `
  query CheckoutShipping($id: ID!) {
    checkout(id: $id) {
      ${CHECKOUT_SHIPPING_SELECTION}
    }
  }
`;

/** Initialize payment gateway config (e.g. Stripe publishable key). */
export const PAYMENT_GATEWAY_INITIALIZE = `
  mutation PaymentGatewayInitialize($id: ID!, $amount: PositiveDecimal, $paymentGateways: [PaymentGatewayToInitialize!]) {
    paymentGatewayInitialize(id: $id, amount: $amount, paymentGateways: $paymentGateways) {
      gatewayConfigs { id data errors { field message code } }
      errors { field message code }
    }
  }
`;

/** Start a payment transaction on checkout. */
export const TRANSACTION_INITIALIZE = `
  mutation TransactionInitialize($id: ID!, $amount: PositiveDecimal, $paymentGateway: PaymentGatewayToInitialize!, $idempotencyKey: String) {
    transactionInitialize(id: $id, amount: $amount, paymentGateway: $paymentGateway, idempotencyKey: $idempotencyKey) {
      transaction { id }
      transactionEvent { type pspReference }
      data
      errors { field message code }
    }
  }
`;

/** Sync transaction after 3DS / redirect. */
export const TRANSACTION_PROCESS = `
  mutation TransactionProcess($id: ID!, $data: JSON) {
    transactionProcess(id: $id, data: $data) {
      transaction { id }
      transactionEvent { type pspReference }
      data
      errors { field message code }
    }
  }
`;

/** Create order when checkout is fully paid. */
export const CHECKOUT_COMPLETE = `
  mutation CheckoutComplete($id: ID!) {
    checkoutComplete(id: $id) {
      order { id status number }
      confirmationNeeded
      confirmationData
      errors { field message code }
    }
  }
`;

/** Remove an applied promo code from checkout. */
export const CHECKOUT_REMOVE_PROMO_CODE = `
  mutation CheckoutRemovePromoCode($id: ID!, $promoCode: String!) {
    checkoutRemovePromoCode(id: $id, promoCode: $promoCode) {
      checkout {
        id
        lines {
          id
          quantity
          variant {
            id
            name
            pricing {
              price { gross { amount currency } }
            }
            product {
              id
              name
              slug
              thumbnail { url alt }
            }
          }
          totalPrice { gross { amount currency } }
        }
        totalPrice { gross { amount currency } }
        ${CHECKOUT_DISCOUNT_FIELDS}
      }
      errors { field message code }
    }
  }
`;
